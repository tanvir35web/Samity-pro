import Link from "next/link";
import { redirect } from "next/navigation";
import { HandCoins, ReceiptText, UserPlus, Users, Wallet } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PersonPhoto } from "@/components/person-photo";
import { MEMBER_STATUS, TX_LABELS } from "@/components/labels";
import { Button } from "@/components/ui/button";
import { getDashboard } from "@/lib/queries";
import { homePathFor, requireStaff } from "@/lib/session";
import { bn, bnDate, bnTime, bnWeekdayDate, taka } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "ড্যাশবোর্ড" };

export default async function DashboardPage() {
  const me = await requireStaff();
  if (!me.can("dashboard")) redirect(homePathFor(me));
  const d = await getDashboard();

  const cards = [
    {
      label: "মোট সদস্য",
      value: `${bn(d.totalMembers)} জন`,
      note: `এই মাসে নতুন ${bn(d.newThisMonth)} জন`,
      icon: Users,
      box: "bg-info-soft text-info-ink",
      dot: "bg-[#2d5da8]",
    },
    {
      label: "আজকের জমা",
      value: taka(d.todayDeposits + d.todayInstallments),
      note: `সঞ্চয় ${taka(d.todayDeposits)} · কিস্তি ${taka(d.todayInstallments)}`,
      icon: Wallet,
      box: "bg-savings-soft text-savings-ink",
      dot: "bg-primary",
    },
    {
      label: "ঋণ বাকি আছে",
      value: taka(d.outstanding),
      note: `${bn(d.activeLoanCount)} জন সদস্যের কাছে${d.overdueMembers ? ` · ${bn(d.overdueMembers)} জনের কিস্তি বাকি পড়েছে` : ""}`,
      icon: HandCoins,
      box: "bg-loan-soft text-loan-ink",
      dot: "bg-loan",
    },
  ];

  return (
    <>
      <PageHeader
        title="ড্যাশবোর্ড"
        subtitle={`আজ: ${bnWeekdayDate(new Date())}`}
        actions={
          <>
            {me.can("savings") ? (
              <Button asChild variant="outline" className="h-12 border-primary px-5 text-base text-primary dark:border-brand-ink/40 dark:text-brand-ink">
                <Link href="/savings">+ জমা নিন</Link>
              </Button>
            ) : null}
            {me.can("newMember") ? (
              <Button asChild className="h-12 px-5 text-base">
                <Link href="/members/new">+ নতুন সদস্য</Link>
              </Button>
            ) : null}
          </>
        }
      />

      <section className="grid gap-4.5 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className={cn("flex flex-col gap-2.5 rounded-2xl p-5.5", c.box)}>
            <div className="flex items-center gap-3">
              <span className={cn("inline-flex size-12 items-center justify-center rounded-full text-white", c.dot)}>
                <c.icon className="size-6" aria-hidden="true" />
              </span>
              <span className="text-[19px] font-semibold">{c.label}</span>
            </div>
            <strong className="text-4xl leading-tight md:text-[40px]">{c.value}</strong>
            <span className="text-[15px]">{c.note}</span>
          </div>
        ))}
      </section>

      {d.pendingMembers > 0 && me.can("approvals") ? (
        <Link href="/members?filter=pending" className="rounded-xl bg-loan-soft px-5 py-3.5 font-semibold text-loan-ink hover:underline">
          {bn(d.pendingMembers)} জন নতুন সদস্য অনুমোদনের অপেক্ষায় আছেন →
        </Link>
      ) : null}

      <section className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-3 rounded-2xl border bg-card p-5.5">
          <div>
            <h2 className="text-[23px] font-bold">নতুন সদস্য</h2>
            <p className="text-[15px] text-muted-foreground">সর্বশেষ যুক্ত হওয়া সদস্য</p>
          </div>
          {d.recentMembers.length === 0 ? (
            <EmptyState
              icon={UserPlus}
              tone="blue"
              title="এখনো কোনো সদস্য নেই"
              description="প্রথম সদস্য যোগ করলে সর্বশেষ যুক্ত হওয়া সদস্যরা এখানে দেখা যাবে।"
              action={
                me.can("newMember") ? (
                  <Button asChild className="h-11 px-5 text-base">
                    <Link href="/members/new">+ নতুন সদস্য যোগ করুন</Link>
                  </Button>
                ) : null
              }
            />
          ) : null}
          <ul className="flex flex-col">
            {d.recentMembers.map((m) => (
              <li key={m.id} className="border-b last:border-none">
                <Link href={`/members/${m.id}`} className="flex items-center gap-3 py-3 hover:bg-muted/50">
                  <PersonPhoto photoId={m.photoId} name={m.name} />
                  <span className="flex min-w-0 flex-1 flex-col leading-snug">
                    <strong className="font-semibold">{m.name}</strong>
                    <span className="text-sm text-muted-foreground">{m.code} · {bnDate(m.joinedAt)}</span>
                  </span>
                  <span className={cn("rounded-md px-3 py-1 text-sm font-semibold", MEMBER_STATUS[m.status].className)}>
                    {MEMBER_STATUS[m.status].label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {me.can("members") && d.recentMembers.length > 0 ? (
            <Link href="/members" className="self-end font-semibold text-primary hover:underline">
              সকল সদস্য দেখুন →
            </Link>
          ) : null}
        </div>

        <div className="flex flex-[1_1_320px] flex-col gap-3 rounded-2xl border bg-card p-5.5">
          <h2 className="text-[23px] font-bold">সাম্প্রতিক লেনদেন</h2>
          {d.recentTx.length === 0 ? (
            <EmptyState
              compact
              icon={ReceiptText}
              title="কোনো লেনদেন হয়নি"
              description="জমা, কিস্তি বা উত্তোলন হলে সর্বশেষগুলো এখানে দেখা যাবে।"
              action={
                me.can("savings") ? (
                  <Button asChild variant="outline" className="h-11 border-primary px-5 text-base text-primary dark:border-brand-ink/40 dark:text-brand-ink">
                    <Link href="/savings">+ জমা নিন</Link>
                  </Button>
                ) : null
              }
            />
          ) : null}
          {d.recentTx.map((t) => {
            const meta = TX_LABELS[t.type];
            const out = t.type === "withdrawal";
            return (
              <Link key={t.code} href={`/receipts/${t.code}`} className={cn("flex items-center gap-3.5 rounded-xl p-3.5 hover:opacity-90", meta.className)}>
                <span
                  className={cn(
                    "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-2xl font-bold text-white",
                    out ? "bg-destructive" : t.type === "installment" ? "bg-loan" : t.type === "deposit" ? "bg-primary" : "bg-[#2d5da8]",
                  )}
                  aria-hidden="true"
                >
                  {out ? "−" : "+"}
                </span>
                <span className="flex flex-col leading-snug">
                  <span>{meta.label} · {t.memberName}</span>
                  <strong className="text-lg">{meta.sign}{taka(t.amount)}{t.status === "pending" ? " (অপেক্ষায়)" : ""}</strong>
                  <span className="text-sm text-muted-foreground">{bnDate(t.createdAt, false)}, {bnTime(t.createdAt)}</span>
                </span>
              </Link>
            );
          })}
          {me.can("transactions") && d.recentTx.length > 0 ? (
            <Link href="/transactions" className="self-end font-semibold text-primary hover:underline">
              সব লেনদেন →
            </Link>
          ) : null}
        </div>
      </section>
    </>
  );
}
