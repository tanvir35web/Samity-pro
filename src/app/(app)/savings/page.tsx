import { eq, sql } from "drizzle-orm";
import { Wallet } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { TX_LABELS } from "@/components/labels";
import { db } from "@/db";
import { members } from "@/db/schema";
import { getMyToday, getPendingWithdrawals } from "@/lib/queries";
import { requireStaff } from "@/lib/session";
import { bn, bnTime, bnWeekdayDate, taka } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SavingsForm } from "./savings-form";
import { PendingWithdrawals } from "./pending-withdrawals";
import type { PickedMember } from "@/components/member-picker";

export const metadata = { title: "জমা ও উত্তোলন" };

async function loadMember(id: number): Promise<PickedMember | null> {
  const [row] = await db
    .select({
      id: members.id,
      code: members.code,
      name: members.name,
      phone: members.phone,
      status: members.status,
      savingsPlan: members.savingsPlan,
      savingsAmount: members.savingsAmount,
      photoId: members.photoId,
      savings: sql<number>`(select coalesce(sum(case when t.type = 'deposit' then t.amount when t.type = 'withdrawal' then -t.amount else 0 end), 0)::int
        from transactions t where t.member_id = "members"."id" and t.status = 'completed')`,
    })
    .from(members)
    .where(eq(members.id, id));
  return row ?? null;
}

export default async function SavingsPage({ searchParams }: PageProps<"/savings">) {
  const me = await requireStaff("savings");
  const sp = await searchParams;
  const memberId = Number(sp.member);
  const initial = Number.isInteger(memberId) && memberId > 0 ? await loadMember(memberId) : null;
  const [today, pending] = await Promise.all([
    getMyToday(me.id),
    me.can("approvals") ? getPendingWithdrawals() : Promise.resolve([]),
  ]);
  const collected = today.totals.deposit + today.totals.installment;
  const people = new Set(today.rows.map((r) => r.memberId)).size;

  return (
    <>
      <PageHeader title="জমা ও উত্তোলন" subtitle={`আজ: ${bnWeekdayDate(new Date())}`} />

      {pending.length > 0 ? <PendingWithdrawals rows={pending} /> : null}

      <section className="flex flex-wrap items-start gap-5">
        <div className="flex-[1_1_400px]">
          <SavingsForm initialMember={initial} canApprove={me.can("approvals")} />
        </div>

        <div className="flex flex-[1_1_360px] flex-col gap-4">
          <div className="flex flex-col gap-1 rounded-2xl bg-primary p-5.5 text-white">
            <span className="text-lg text-[#d5eadc]">আজ আমি আদায় করেছি</span>
            <strong className="text-[40px] leading-tight">{taka(collected)}</strong>
            <span className="text-[#d5eadc]">{bn(people)} জন সদস্যের কাছ থেকে</span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl border bg-card p-5.5">
            <h2 className="mb-1.5 text-[21px] font-bold">আজকের এন্ট্রি</h2>
            {today.rows.length === 0 ? (
              <EmptyState
                compact
                icon={Wallet}
                title="আজ এখনো কোনো এন্ট্রি নেই"
                description="বাঁ পাশের ফর্ম থেকে জমা বা উত্তোলন নিলে আজকের এন্ট্রি এখানে দেখা যাবে।"
              />
            ) : null}
            {today.rows.map((r) => {
              const meta = TX_LABELS[r.type];
              return (
                <a key={r.id} href={`/receipts/${r.code}`} className="flex justify-between gap-3 border-b py-2.5 text-[17px] last:border-none hover:bg-muted/50">
                  <span>
                    {r.memberName} · {meta.label}
                    <span className="block text-sm text-muted-foreground">{bnTime(r.createdAt)}{r.status === "pending" ? " · অনুমোদনের অপেক্ষায়" : ""}</span>
                  </span>
                  <strong className={cn(r.type === "withdrawal" ? "text-out-ink" : r.type === "installment" ? "text-loan-ink" : "text-savings-ink")}>
                    {meta.sign}{taka(r.amount)}
                  </strong>
                </a>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
