/**
 * Fills an EMPTY database (apart from the owner) with sample staff, members,
 * loans and transactions so you can try the app. Never run this on live data.
 *   npm run db:demo
 * Sample staff PINs are random and printed once at the end.
 */
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { db, pool, schema } from "./db";
import { computeLoan } from "../src/lib/loan-calc";
import { addDays, addMonths, dhakaDateString } from "../src/lib/dates";

const { staff, members, loans, transactions, counters } = schema;

async function nextCounter(key: string, start: number) {
  const [row] = await db
    .insert(counters)
    .values({ key, value: start })
    .onConflictDoUpdate({ target: counters.key, set: { value: sql`${counters.value} + 1` } })
    .returning({ value: counters.value });
  return row.value;
}
const pad = (n: number) => String(n).padStart(4, "0");

/** A timestamp on the given Dhaka day at a working-hours time. */
function at(day: string, hour: number, minute: number) {
  return new Date(`${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+06:00`);
}

async function main() {
  const [owner] = await db.select().from(staff).where(eq(staff.role, "owner"));
  if (!owner) throw new Error("Create the owner first: npm run db:owner");
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(members);
  if (count > 0) throw new Error("The database already has members. Demo data is only for an empty database.");

  const pins: string[] = [];
  const makeStaff = async (
    name: string,
    phone: string,
    role: "manager" | "field",
    village: string,
    permissions: string[],
  ) => {
    const pin = String(randomInt(10_000_000, 100_000_000));
    pins.push(`${name.padEnd(18)} ${phone}  PIN ${pin}`);
    const [row] = await db
      .insert(staff)
      .values({
        name,
        phone,
        role,
        permissions,
        pinHash: await bcrypt.hash(pin, 12),
        fatherName: "মো. আব্দুল মালেক",
        nid: String(randomInt(1_000_000_000, 9_999_999_999)),
        district: "বগুড়া",
        upazila: "শিবগঞ্জ",
        village,
      })
      .returning();
    return row;
  };

  const MGR = ["dashboard", "members", "newMember", "savings", "installments", "giveLoan", "approvals", "transactions"];
  const FLD = ["members", "newMember", "savings", "installments"];
  const nasrin = await makeStaff("নাসরিন আক্তার", "01812000001", "manager", "কিচক", MGR);
  await makeStaff("জাহিদ হোসেন", "01913000002", "manager", "আটমূল", MGR.filter((k) => k !== "giveLoan"));
  const sumon = await makeStaff("সুমন মিয়া", "01724000003", "field", "দক্ষিণপাড়া", FLD);
  const rakib = await makeStaff("রাকিব হাসান", "01625000004", "field", "উত্তরপাড়া", FLD);
  await makeStaff("মিতু আক্তার", "01526000005", "field", "মধ্যপাড়া", FLD);
  const workers = [sumon, rakib];

  const today = dhakaDateString();
  const sample = [
    ["রহিমা বেগম", "মো. আব্দুল হক", "জোবেদা খাতুন", "daily", 50, "দক্ষিণপাড়া"],
    ["মো. জালাল উদ্দিন", "মো. ফজলুল করিম", "আমেনা বেগম", "weekly", 300, "মধ্যপাড়া"],
    ["শাহানা আক্তার", "মো. সিরাজুল ইসলাম", "রাবেয়া খাতুন", "monthly", 1000, "পূর্বপাড়া"],
    ["আবুল কাশেম", "মো. ইউনুস আলী", "সালেহা বেগম", "daily", 200, "উত্তরপাড়া"],
    ["কামরুল হাসান", "মো. নজরুল ইসলাম", "হালিমা খাতুন", "weekly", 200, "বাজারপাড়া"],
    ["ফাতেমা খাতুন", "মো. রমজান আলী", "মরিয়ম বেগম", "monthly", 500, "দক্ষিণপাড়া"],
    ["মো. হাবিবুর রহমান", "মো. আজিজুর রহমান", "খাদিজা বেগম", "weekly", 100, "মধ্যপাড়া"],
    ["আমেনা খাতুন", "মো. সোলায়মান", "জাহানারা বেগম", "daily", 100, "দক্ষিণপাড়া"],
    ["সুফিয়া বেগম", "মো. আলাউদ্দিন", "রহিমা খাতুন", "daily", 50, "উত্তরপাড়া"],
    ["মো. রফিকুল ইসলাম", "মো. আব্দুর রশিদ", "নূরজাহান বেগম", "weekly", 200, "পূর্বপাড়া"],
  ] as const;

  const created: (typeof members.$inferSelect)[] = [];
  for (const [i, [name, father, mother, plan, amount, village]] of sample.entries()) {
    const worker = workers[i % 2];
    const [m] = await db
      .insert(members)
      .values({
        code: `GB-${pad(await nextCounter("member", 1001))}`,
        name,
        fatherName: father,
        motherName: mother,
        nid: String(randomInt(1_000_000_000, 9_999_999_999)),
        phone: `017${String(randomInt(10_000_000, 99_999_999))}`,
        address: village,
        nomineeName: "মো. সাইফুল ইসলাম",
        nomineeRelation: "স্বামী",
        nomineeNid: String(randomInt(1_000_000_000, 9_999_999_999)),
        savingsPlan: plan,
        savingsAmount: amount,
        status: i === 9 ? "pending" : "active",
        fieldWorkerId: worker.id,
        createdById: worker.id,
        approvedById: i === 9 ? null : nasrin.id,
        joinedAt: at(addDays(today, -120 + i), 10, 0),
      })
      .returning();
    created.push(m);
  }

  const addTx = async (
    memberId: number,
    type: "deposit" | "withdrawal" | "installment" | "loan_disbursement",
    amount: number,
    when: Date,
    by: string,
    extra: Partial<typeof transactions.$inferInsert> = {},
  ) => {
    const day = dhakaDateString(when).replaceAll("-", "");
    await db.insert(transactions).values({
      code: `TX-${day}-${pad(await nextCounter(`tx:${day}`, 1))}`,
      memberId,
      type,
      amount,
      createdAt: when,
      collectedById: by,
      ...extra,
    });
  };

  // Savings deposits over the last 60 days, oldest first so IDs run in order.
  for (let d = 60; d >= 0; d--) {
    const day = addDays(today, -d);
    for (const [i, m] of created.entries()) {
      if (m.status !== "active") continue;
      const due =
        m.savingsPlan === "daily" ||
        (m.savingsPlan === "weekly" && d % 7 === 0) ||
        (m.savingsPlan === "monthly" && day.endsWith("-05"));
      if (due && (d > 0 || i % 3 !== 0)) {
        await addTx(m.id, "deposit", m.savingsAmount, at(day, 9 + (i % 4), 5 + i * 4), m.fieldWorkerId!);
      }
    }
  }
  await addTx(created[5].id, "withdrawal", 1000, at(addDays(today, -3), 11, 20), nasrin.id, { approvedById: nasrin.id });

  // Three running loans with instalments paid so far.
  const loanPlans = [
    { m: created[0], principal: 20000, months: 12, freq: "weekly" as const, startDaysAgo: 140 },
    { m: created[1], principal: 30000, months: 12, freq: "monthly" as const, startDaysAgo: 130 },
    { m: created[4], principal: 20000, months: 12, freq: "weekly" as const, startDaysAgo: 140, skip: 2 },
  ];
  const year = today.slice(0, 4);
  for (const p of loanPlans) {
    const calc = computeLoan(p.principal, 25, p.months, p.freq);
    const startDay = addDays(today, -p.startDaysAgo);
    const firstDue = p.freq === "weekly" ? addDays(startDay, 7) : addMonths(startDay, 1);
    const [loan] = await db
      .insert(loans)
      .values({
        code: `LN-${year}-${pad(await nextCounter(`loan:${year}`, 1))}`,
        memberId: p.m.id,
        principal: p.principal,
        serviceChargePct: 25,
        totalPayable: calc.totalPayable,
        months: p.months,
        frequency: p.freq,
        installmentCount: calc.installmentCount,
        installmentAmount: calc.installmentAmount,
        firstDueDate: firstDue,
        disbursedById: nasrin.id,
        createdAt: at(startDay, 12, 0),
      })
      .returning();
    await addTx(p.m.id, "loan_disbursement", p.principal, at(startDay, 12, 0), nasrin.id, { loanId: loan.id });
    let n = 1;
    for (let due = firstDue; due < today; due = p.freq === "weekly" ? addDays(due, 7) : addMonths(due, 1)) {
      if (p.skip && addDays(today, -7 * p.skip) <= due) break;
      await addTx(p.m.id, "installment", calc.installmentAmount, at(due, 11, 10), p.m.fieldWorkerId!, {
        loanId: loan.id,
        installmentNo: n++,
      });
    }
  }

  console.log("Demo data added. Sample staff logins (shown once):");
  for (const line of pins) console.log("  " + line);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
