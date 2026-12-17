"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Tx } from "@/db";
import { members, transactions } from "@/db/schema";
import { nextTxCode } from "@/lib/ids";
import { ActionError, assertStaff, runAction } from "@/lib/session";
import { amountSchema, firstError } from "@/lib/validation";

const schema = z.object({
  memberId: z.coerce.number().int().positive(),
  kind: z.enum(["deposit", "withdrawal"]),
  amount: amountSchema,
});

async function balance(tx: Tx, memberId: number): Promise<number> {
  // Lock the member row so two withdrawals cannot overdraw at the same time.
  await tx.execute(sql`select id from ${members} where id = ${memberId} for update`);
  const [{ value }] = await tx
    .select({
      value: sql<number>`coalesce(sum(case when ${transactions.type} = 'deposit' then ${transactions.amount}
        when ${transactions.type} = 'withdrawal' then -${transactions.amount} else 0 end), 0)::int`,
    })
    .from(transactions)
    .where(and(eq(transactions.memberId, memberId), eq(transactions.status, "completed")));
  return value;
}

export async function recordSavings(input: { memberId: number; kind: "deposit" | "withdrawal"; amount: number | string }) {
  return runAction(async () => {
    const me = await assertStaff("savings");
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw new ActionError(firstError(parsed.error));
    const { memberId, kind, amount } = parsed.data;

    const result = await db.transaction(async (tx) => {
      const [member] = await tx.select().from(members).where(eq(members.id, memberId));
      if (!member) throw new ActionError("সদস্য পাওয়া যায়নি।");
      if (member.status !== "active") throw new ActionError("সদস্য এখনো অনুমোদিত হননি, তাই লেনদেন করা যাবে না।");

      // Withdrawals by staff who cannot approve wait for a manager.
      const needsApproval = kind === "withdrawal" && !me.can("approvals");
      if (kind === "withdrawal") {
        const current = await balance(tx, memberId);
        if (amount > current) throw new ActionError(`সদস্যের মোট জমা ৳${current}, এর বেশি তোলা যাবে না।`);
      }
      const code = await nextTxCode(tx);
      await tx.insert(transactions).values({
        code,
        memberId,
        type: kind,
        amount,
        status: needsApproval ? "pending" : "completed",
        collectedById: me.id,
        approvedById: kind === "withdrawal" && !needsApproval ? me.id : null,
      });
      return { code, pending: needsApproval };
    });
    revalidatePath("/savings");
    revalidatePath("/");
    return result;
  });
}

export async function decideWithdrawal(txId: number, approve: boolean) {
  return runAction(async () => {
    const me = await assertStaff("approvals");
    const result = await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(transactions)
        .where(and(eq(transactions.id, txId), eq(transactions.type, "withdrawal"), eq(transactions.status, "pending")));
      if (!row) throw new ActionError("অনুরোধটি পাওয়া যায়নি বা আগেই সিদ্ধান্ত হয়েছে।");
      if (approve) {
        const current = await balance(tx, row.memberId);
        if (row.amount > current) throw new ActionError(`সদস্যের মোট জমা এখন ৳${current}, তাই এই উত্তোলন অনুমোদন করা যাবে না।`);
      }
      await tx
        .update(transactions)
        .set({ status: approve ? "completed" : "rejected", approvedById: me.id })
        .where(eq(transactions.id, txId));
      return { code: row.code };
    });
    revalidatePath("/savings");
    revalidatePath("/");
    return result;
  });
}
