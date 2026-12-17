import "server-only";
import { and, asc, desc, eq, gte, ilike, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { loans, members, staff, transactions } from "@/db/schema";
import { dhakaDateString, dhakaStart, addDays, monthStart, installmentDueDate } from "./dates";
import { toAsciiDigits } from "./format";
import { installmentsCovered, nextInstallment } from "./loan-calc";

/* ---------- Shared SQL fragments ---------- */

/** Completed deposits minus completed withdrawals. */
const savingsDelta = sql<number>`coalesce(sum(case
  when ${transactions.type} = 'deposit' and ${transactions.status} = 'completed' then ${transactions.amount}
  when ${transactions.type} = 'withdrawal' and ${transactions.status} = 'completed' then -${transactions.amount}
  else 0 end), 0)::int`;

// Correlated subqueries are written in plain SQL with "members"."id" spelled out:
// Drizzle leaves columns unqualified in single-table selects, which would make
// "id" resolve to the inner table instead of the member row.
const savingsBalance = sql<number>`(select coalesce(sum(case
  when t.type = 'deposit' and t.status = 'completed' then t.amount
  when t.type = 'withdrawal' and t.status = 'completed' then -t.amount
  else 0 end), 0)::int from transactions t where t.member_id = "members"."id")`;

/** Amount still owed on a member's active loan, or 0. */
const loanRemaining = sql<number>`coalesce((select sum(l.total_payable - coalesce((select sum(t.amount) from transactions t
    where t.loan_id = l.id and t.type = 'installment' and t.status = 'completed'), 0))
    from loans l where l.member_id = "members"."id" and l.status = 'active'), 0)::int`;

export function normaliseQuery(q: string | undefined | null): string {
  return toAsciiDigits((q ?? "").trim()).slice(0, 60);
}

/* ---------- Loans ---------- */

export type LoanProgress = {
  id: number;
  code: string;
  memberId: number;
  memberName: string;
  memberCode: string;
  principal: number;
  totalPayable: number;
  installmentCount: number;
  installmentAmount: number;
  frequency: "weekly" | "monthly";
  firstDueDate: string;
  createdAt: Date;
  paidAmount: number;
  /** Instalments fully covered by the amount paid (not the number of payments). */
  paidCount: number;
  remaining: number;
  /** The instalment now being paid; after a partial payment, the same one again. */
  nextNo: number;
  nextDueDate: string | null;
  /** Still owed on the next instalment: the rest of it after a partial payment; the last one may be smaller. */
  nextAmount: number;
  /** Instalments that were due before today and are unpaid. */
  overdueCount: number;
};

export async function getActiveLoans(memberId?: number): Promise<LoanProgress[]> {
  const paid = db
    .select({
      loanId: transactions.loanId,
      amount: sql<number>`sum(${transactions.amount})::int`.as("amount"),
    })
    .from(transactions)
    .where(and(eq(transactions.type, "installment"), eq(transactions.status, "completed")))
    .groupBy(transactions.loanId)
    .as("paid");

  const rows = await db
    .select({
      loan: loans,
      memberName: members.name,
      memberCode: members.code,
      paidAmount: sql<number>`coalesce(${paid.amount}, 0)::int`,
    })
    .from(loans)
    .innerJoin(members, eq(members.id, loans.memberId))
    .leftJoin(paid, eq(paid.loanId, loans.id))
    .where(and(eq(loans.status, "active"), memberId ? eq(loans.memberId, memberId) : undefined))
    .orderBy(asc(loans.firstDueDate));

  const today = dhakaDateString();
  return rows.map(({ loan, memberName, memberCode, paidAmount }) => {
    const remaining = Math.max(0, loan.totalPayable - paidAmount);
    const paidCount = installmentsCovered(loan, paidAmount);
    const next = nextInstallment(loan, paidAmount);
    const nextNo = next?.no ?? loan.installmentCount;
    const nextDueDate = next ? installmentDueDate(loan.firstDueDate, loan.frequency, next.no) : null;
    // A partly paid instalment still counts as unpaid until it is covered in full.
    let overdueCount = 0;
    for (let n = paidCount + 1; n <= loan.installmentCount; n++) {
      if (installmentDueDate(loan.firstDueDate, loan.frequency, n) < today) overdueCount++;
      else break;
    }
    return {
      id: loan.id,
      code: loan.code,
      memberId: loan.memberId,
      memberName,
      memberCode,
      principal: loan.principal,
      totalPayable: loan.totalPayable,
      installmentCount: loan.installmentCount,
      installmentAmount: loan.installmentAmount,
      frequency: loan.frequency,
      firstDueDate: loan.firstDueDate,
      createdAt: loan.createdAt,
      paidAmount,
      paidCount,
      remaining,
      nextNo,
      nextDueDate,
      nextAmount: next?.amount ?? 0,
      overdueCount,
    };
  });
}

/** Loans with an instalment due today or earlier, most overdue first. */
export async function getDueLoans(): Promise<LoanProgress[]> {
  const today = dhakaDateString();
  const active = await getActiveLoans();
  return active
    .filter((l) => l.nextDueDate && l.nextDueDate <= today)
    .sort((a, b) => b.overdueCount - a.overdueCount || a.memberName.localeCompare(b.memberName));
}

/* ---------- Dashboard ---------- */

export async function getDashboard() {
  const today = dhakaDateString();
  const todayFrom = dhakaStart(today);
  const monthFrom = dhakaStart(monthStart(today));

  const [counts] = await db
    .select({
      total: sql<number>`count(*) filter (where ${members.status} <> 'inactive')::int`,
      newThisMonth: sql<number>`count(*) filter (where ${members.joinedAt} >= ${monthFrom})::int`,
      pending: sql<number>`count(*) filter (where ${members.status} = 'pending')::int`,
    })
    .from(members);

  const [money] = await db
    .select({
      todayDeposits: sql<number>`coalesce(sum(${transactions.amount}) filter (where ${transactions.type} = 'deposit' and ${transactions.createdAt} >= ${todayFrom}), 0)::int`,
      todayInstallments: sql<number>`coalesce(sum(${transactions.amount}) filter (where ${transactions.type} = 'installment' and ${transactions.createdAt} >= ${todayFrom}), 0)::int`,
      totalSavings: savingsDelta,
    })
    .from(transactions)
    .where(eq(transactions.status, "completed"));

  const active = await getActiveLoans();
  const outstanding = active.reduce((s, l) => s + l.remaining, 0);
  const overdueMembers = active.filter((l) => l.overdueCount > 0).length;

  const recentMembers = await db
    .select({ id: members.id, code: members.code, name: members.name, phone: members.phone, status: members.status, joinedAt: members.joinedAt, photoId: members.photoId })
    .from(members)
    .orderBy(desc(members.joinedAt))
    .limit(4);

  const recentTx = await db
    .select({ code: transactions.code, type: transactions.type, amount: transactions.amount, status: transactions.status, createdAt: transactions.createdAt, memberName: members.name })
    .from(transactions)
    .innerJoin(members, eq(members.id, transactions.memberId))
    .orderBy(desc(transactions.createdAt), desc(transactions.id))
    .limit(4);

  return {
    totalMembers: counts.total,
    newThisMonth: counts.newThisMonth,
    pendingMembers: counts.pending,
    todayDeposits: money.todayDeposits,
    todayInstallments: money.todayInstallments,
    totalSavings: money.totalSavings,
    outstanding,
    activeLoanCount: active.length,
    overdueMembers,
    recentMembers,
    recentTx,
  };
}

/* ---------- Members ---------- */

export type MemberFilter = "all" | "loan" | "overdue" | "pending";

export async function listMembers(q: string, filter: MemberFilter, page = 1) {
  const query = normaliseQuery(q);
  const conditions: (SQL | undefined)[] = [];
  if (query) {
    conditions.push(
      or(
        ilike(members.name, `%${query}%`),
        ilike(members.code, `%${query}%`),
        ilike(members.phone, `%${query.replace(/\D/g, "") || query}%`),
      ),
    );
  }
  if (filter === "pending") conditions.push(eq(members.status, "pending"));

  let idFilter: number[] | null = null;
  if (filter === "loan" || filter === "overdue") {
    const active = await getActiveLoans();
    idFilter = active.filter((l) => filter === "loan" || l.overdueCount > 0).map((l) => l.memberId);
    if (idFilter.length === 0) return { rows: [], total: 0, pageSize: 25, overdueIds: new Map<number, number>() };
    conditions.push(inArray(members.id, idFilter));
  }

  const where = and(...conditions);
  const pageSize = 25;
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(members).where(where);
  const rows = await db
    .select({
      id: members.id,
      code: members.code,
      name: members.name,
      phone: members.phone,
      status: members.status,
      savingsPlan: members.savingsPlan,
      savingsAmount: members.savingsAmount,
      photoId: members.photoId,
      savings: savingsBalance,
      loanRemaining: loanRemaining,
    })
    .from(members)
    .where(where)
    .orderBy(desc(members.joinedAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  const overdue = (await getActiveLoans()).filter((l) => l.overdueCount > 0);
  const overdueIds = new Map(overdue.map((l) => [l.memberId, l.overdueCount]));
  return { rows, total, pageSize, overdueIds };
}

/** Small result set for pickers on the savings and loan screens. */
export async function findMembers(q: string, limit = 8) {
  const query = normaliseQuery(q);
  if (!query) return [];
  const digits = query.replace(/\D/g, "");
  return db
    .select({
      id: members.id,
      code: members.code,
      name: members.name,
      phone: members.phone,
      status: members.status,
      savingsPlan: members.savingsPlan,
      savingsAmount: members.savingsAmount,
      photoId: members.photoId,
      savings: savingsBalance,
    })
    .from(members)
    .where(
      or(
        ilike(members.name, `%${query}%`),
        ilike(members.code, `%${query}%`),
        digits.length >= 3 ? ilike(members.phone, `%${digits}%`) : undefined,
      ),
    )
    .orderBy(asc(members.name))
    .limit(limit);
}

export async function getMember(id: number) {
  const fieldWorker = alias(staff, "field_worker");
  const [row] = await db
    .select({ member: members, fieldWorkerName: fieldWorker.name })
    .from(members)
    .leftJoin(fieldWorker, eq(fieldWorker.id, members.fieldWorkerId))
    .where(eq(members.id, id))
    .limit(1);
  if (!row) return null;
  const [{ savings }] = await db
    .select({ savings: savingsDelta })
    .from(transactions)
    .where(eq(transactions.memberId, id));
  const [loan] = await getActiveLoans(id);
  const recent = await db
    .select()
    .from(transactions)
    .where(eq(transactions.memberId, id))
    .orderBy(desc(transactions.createdAt), desc(transactions.id))
    .limit(8);
  return { ...row.member, fieldWorkerName: row.fieldWorkerName, savings, loan: loan ?? null, recent };
}

/* ---------- Transactions ---------- */

export async function listTransactions(opts: {
  memberQuery?: string;
  from?: Date;
  to?: Date;
  type?: string;
  collectedById?: string;
  limit?: number;
}) {
  const query = normaliseQuery(opts.memberQuery);
  const conds: (SQL | undefined)[] = [
    opts.from ? gte(transactions.createdAt, opts.from) : undefined,
    opts.to ? lt(transactions.createdAt, opts.to) : undefined,
    opts.collectedById ? eq(transactions.collectedById, opts.collectedById) : undefined,
    opts.type && ["deposit", "withdrawal", "installment", "loan_disbursement"].includes(opts.type)
      ? eq(transactions.type, opts.type as "deposit")
      : undefined,
    query
      ? or(
          ilike(members.name, `%${query}%`),
          ilike(members.code, `%${query}%`),
          ilike(transactions.code, `%${query}%`),
        )
      : undefined,
  ];
  const where = and(...conds);
  const collector = alias(staff, "collector");

  const rows = await db
    .select({
      id: transactions.id,
      code: transactions.code,
      type: transactions.type,
      amount: transactions.amount,
      status: transactions.status,
      createdAt: transactions.createdAt,
      installmentNo: transactions.installmentNo,
      memberId: members.id,
      memberName: members.name,
      memberCode: members.code,
      collectorName: collector.name,
    })
    .from(transactions)
    .innerJoin(members, eq(members.id, transactions.memberId))
    .innerJoin(collector, eq(collector.id, transactions.collectedById))
    .where(where)
    .orderBy(desc(transactions.createdAt), desc(transactions.id))
    .limit(opts.limit ?? 200);

  const [totals] = await db
    .select({
      deposit: sql<number>`coalesce(sum(${transactions.amount}) filter (where ${transactions.type} = 'deposit' and ${transactions.status} = 'completed'), 0)::int`,
      withdrawal: sql<number>`coalesce(sum(${transactions.amount}) filter (where ${transactions.type} = 'withdrawal' and ${transactions.status} = 'completed'), 0)::int`,
      installment: sql<number>`coalesce(sum(${transactions.amount}) filter (where ${transactions.type} = 'installment' and ${transactions.status} = 'completed'), 0)::int`,
      loan: sql<number>`coalesce(sum(${transactions.amount}) filter (where ${transactions.type} = 'loan_disbursement'), 0)::int`,
      count: sql<number>`count(*)::int`,
    })
    .from(transactions)
    .innerJoin(members, eq(members.id, transactions.memberId))
    .where(where);

  return { rows, totals };
}

/** Everything a printed receipt needs, as it stood when the transaction happened. */
export async function getReceipt(code: string) {
  const collector = alias(staff, "collector");
  const [row] = await db
    .select({ tx: transactions, member: members, collectorName: collector.name, collectorRole: collector.role })
    .from(transactions)
    .innerJoin(members, eq(members.id, transactions.memberId))
    .innerJoin(collector, eq(collector.id, transactions.collectedById))
    .where(eq(transactions.code, code.toUpperCase()))
    .limit(1);
  if (!row) return null;
  const { tx } = row;

  // Everything for this member up to and including this transaction, compared in SQL
  // so timestamps keep the database's full precision.
  const upTo = and(
    eq(transactions.memberId, tx.memberId),
    sql`(${transactions.createdAt}, ${transactions.id}) <= (select x.created_at, x.id from transactions x where x.id = ${tx.id})`,
  );
  const [{ savingsAfter }] = await db
    .select({ savingsAfter: savingsDelta })
    .from(transactions)
    .where(upTo);

  let loan: null | {
    code: string;
    totalPayable: number;
    installmentCount: number;
    paidAfter: number;
    remainingAfter: number;
    /** Instalments fully covered once this transaction was saved. */
    coveredAfter: number;
    nextDueDate: string | null;
    nextAmount: number;
  } = null;
  if (tx.loanId) {
    const [l] = await db.select().from(loans).where(eq(loans.id, tx.loanId));
    const [{ paid }] = await db
      .select({ paid: sql<number>`coalesce(sum(${transactions.amount}), 0)::int` })
      .from(transactions)
      .where(and(upTo, eq(transactions.loanId, l.id), eq(transactions.type, "installment"), eq(transactions.status, "completed")));
    const remainingAfter = Math.max(0, l.totalPayable - paid);
    const next = nextInstallment(l, paid);
    loan = {
      code: l.code,
      totalPayable: l.totalPayable,
      installmentCount: l.installmentCount,
      paidAfter: paid,
      remainingAfter,
      coveredAfter: installmentsCovered(l, paid),
      nextDueDate: next ? installmentDueDate(l.firstDueDate, l.frequency, next.no) : null,
      nextAmount: next?.amount ?? 0,
    };
  }
  return { ...row, savingsAfter, loan };
}

/* ---------- Today’s work for one staff member ---------- */

export async function getMyToday(staffId: string) {
  const today = dhakaDateString();
  const from = dhakaStart(today);
  const to = dhakaStart(addDays(today, 1));
  return listTransactions({ from, to, collectedById: staffId, limit: 30 });
}

export async function getPendingWithdrawals() {
  const collector = alias(staff, "collector");
  return db
    .select({
      id: transactions.id,
      code: transactions.code,
      amount: transactions.amount,
      createdAt: transactions.createdAt,
      memberId: members.id,
      memberName: members.name,
      memberCode: members.code,
      collectorName: collector.name,
      savings: savingsBalance,
    })
    .from(transactions)
    .innerJoin(members, eq(members.id, transactions.memberId))
    .innerJoin(collector, eq(collector.id, transactions.collectedById))
    .where(and(eq(transactions.type, "withdrawal"), eq(transactions.status, "pending")))
    .orderBy(asc(transactions.createdAt));
}

export async function getPendingMembers() {
  return db
    .select({ id: members.id, code: members.code, name: members.name, phone: members.phone, joinedAt: members.joinedAt })
    .from(members)
    .where(eq(members.status, "pending"))
    .orderBy(asc(members.joinedAt));
}

/* ---------- Staff ---------- */

export async function listStaff() {
  return db.select({
    id: staff.id,
    name: staff.name,
    phone: staff.phone,
    role: staff.role,
    permissions: staff.permissions,
    active: staff.active,
    fatherName: staff.fatherName,
    nid: staff.nid,
    district: staff.district,
    upazila: staff.upazila,
    village: staff.village,
    photoId: staff.photoId,
  }).from(staff).orderBy(sql`case ${staff.role} when 'owner' then 0 when 'manager' then 1 else 2 end`, asc(staff.name));
}

export async function listFieldWorkers() {
  return db
    .select({ id: staff.id, name: staff.name })
    .from(staff)
    .where(and(eq(staff.role, "field"), eq(staff.active, true)))
    .orderBy(asc(staff.name));
}
