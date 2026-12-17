"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { loans, members, transactions } from "@/db/schema";
import { nextLoanCode, nextTxCode } from "@/lib/ids";
import { addDays, addMonths, dhakaDateString } from "@/lib/dates";
import { computeLoan, installmentsCovered, LOAN_MONTH_OPTIONS } from "@/lib/loan-calc";
import { serviceChargePct } from "@/lib/settings";
import { ActionError, assertStaff, runAction } from "@/lib/session";
import { amountSchema, firstError } from "@/lib/validation";

const loanSchema = z.object({
  memberId: z.coerce.number().int().positive("সদস্য বেছে নিন"),
  principal: amountSchema,
  months: z.coerce.number().refine((m) => (LOAN_MONTH_OPTIONS as readonly number[]).includes(m), "মেয়াদ বেছে নিন"),
  frequency: z.enum(["weekly", "monthly"]),
});

export async function giveLoan(input: { memberId: number; principal: number | string; months: number; frequency: "weekly" | "monthly" }) {
  return runAction(async () => {
    const me = await assertStaff("giveLoan");
    const parsed = loanSchema.safeParse(input);
    if (!parsed.success) throw new ActionError(firstError(parsed.error));
    const v = parsed.data;
    const pct = serviceChargePct();
    const calc = computeLoan(v.principal, pct, v.months, v.frequency);
    const today = dhakaDateString();
    const firstDueDate = v.frequency === "weekly" ? addDays(today, 7) : addMonths(today, 1);

    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`select id from ${members} where id = ${v.memberId} for update`);
      const [member] = await tx.select().from(members).where(eq(members.id, v.memberId));
      if (!member) throw new ActionError("সদস্য পাওয়া যায়নি।");
      if (member.status !== "active") throw new ActionError("সদস্য এখনো অনুমোদিত হননি।");
      const running = await tx
        .select({ code: loans.code })
        .from(loans)
        .where(and(eq(loans.memberId, v.memberId), eq(loans.status, "active")));
      if (running.length) throw new ActionError(`এই সদস্যের একটি ঋণ চলছে (${running[0].code})। আগেরটি শোধ হলে নতুন ঋণ দেওয়া যাবে।`);

      const loanCode = await nextLoanCode(tx);
      const [loan] = await tx
        .insert(loans)
        .values({
          code: loanCode,
          memberId: v.memberId,
          principal: v.principal,
          serviceChargePct: pct,
          ...calc,
          months: v.months,
          frequency: v.frequency,
          firstDueDate,
          disbursedById: me.id,
        })
        .returning();
      const code = await nextTxCode(tx);
      await tx.insert(transactions).values({
        code,
        memberId: v.memberId,
        type: "loan_disbursement",
        amount: v.principal,
        loanId: loan.id,
        collectedById: me.id,
        approvedById: me.id,
      });
      return { loanCode, txCode: code, firstDueDate, ...calc };
    });
    revalidatePath("/loans");
    revalidatePath("/");
    return result;
  });
}

const installmentSchema = z.object({
  loanId: z.coerce.number().int().positive(),
  amount: amountSchema,
});

export async function collectInstallment(input: { loanId: number; amount: number | string }) {
  return runAction(async () => {
    const me = await assertStaff("installments");
    const parsed = installmentSchema.safeParse(input);
    if (!parsed.success) throw new ActionError(firstError(parsed.error));
    const { loanId, amount } = parsed.data;

    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`select id from ${loans} where id = ${loanId} for update`);
      const [loan] = await tx.select().from(loans).where(eq(loans.id, loanId));
      if (!loan || loan.status !== "active") throw new ActionError("ঋণটি চালু নেই।");
      const [{ paid }] = await tx
        .select({ paid: sql<number>`coalesce(sum(${transactions.amount}), 0)::int` })
        .from(transactions)
        .where(and(eq(transactions.loanId, loanId), eq(transactions.type, "installment"), eq(transactions.status, "completed")));
      const remaining = loan.totalPayable - paid;
      if (amount > remaining) throw new ActionError(`এই ঋণে বাকি মাত্র ৳${remaining}। এর বেশি নেওয়া যাবে না।`);

      const code = await nextTxCode(tx);
      await tx.insert(transactions).values({
        code,
        memberId: loan.memberId,
        type: "installment",
        amount,
        loanId,
        // The instalment this payment starts on, from the amount paid so far, not the
        // number of earlier payments (a partial payment does not finish an instalment).
        installmentNo: installmentsCovered(loan, paid) + 1,
        collectedById: me.id,
      });
      const closed = amount === remaining;
      if (closed) await tx.update(loans).set({ status: "closed" }).where(eq(loans.id, loanId));
      return { code, remaining: remaining - amount, closed };
    });
    revalidatePath("/loans");
    revalidatePath("/");
    return result;
  });
}
