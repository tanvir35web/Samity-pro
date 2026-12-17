import Link from "next/link";
import { notFound } from "next/navigation";
import { History, IdCard } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PersonPhoto } from "@/components/person-photo";
import { MEMBER_STATUS, PLAN_LABELS, TX_LABELS } from "@/components/labels";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { getMember } from "@/lib/queries";
import { requireStaff } from "@/lib/session";
import { bn, bnDate, bnDigits, maskNid, taka } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApproveMemberButton } from "./approve-button";
import { nomineeEnabled } from "@/lib/features";

export const metadata = { title: "সদস্যের প্রোফাইল" };

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}

export default async function MemberPage({ params }: PageProps<"/members/[id]">) {
  const me = await requireStaff("members");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const m = await getMember(id);
  if (!m) notFound();
  const loan = m.loan;
  const active = m.status === "active";

  return (
    <>
      <Link href="/members" className="font-semibold text-primary hover:underline">← সদস্য তালিকায় ফিরুন</Link>

      <section className="flex flex-wrap items-center gap-5.5 rounded-2xl border bg-card p-5.5">
        <PersonPhoto photoId={m.photoId} name={m.name} className="size-28 text-4xl" />
        <div className="flex flex-[1_1_260px] flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold">{m.name}</h1>
            <span className={cn("rounded-md px-3 py-0.5 text-sm font-semibold", MEMBER_STATUS[m.status].className)}>
              {MEMBER_STATUS[m.status].label}
            </span>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-lg bg-savings-soft px-2.5 py-0.5 text-[15px] text-savings-ink">
            সদস্য আইডি <strong className="text-lg text-brand-ink">{m.code}</strong>
          </span>
          <span className="text-[17px] text-muted-foreground">মোবাইল: {bnDigits(m.phone)}</span>
          <span className="text-[15px] text-muted-foreground">সদস্য হয়েছেন: {bnDate(m.joinedAt)}</span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {!active && me.can("approvals") ? <ApproveMemberButton memberId={m.id} name={m.name} /> : null}
          {active && me.can("savings") ? (
            <Button asChild className="h-13 px-5.5 text-[17px]"><Link href={`/savings?member=${m.id}`}>জমা নিন</Link></Button>
          ) : null}
          {active && loan && me.can("installments") ? (
            <Button asChild className="h-13 bg-loan px-5.5 text-[17px] hover:bg-loan/90"><Link href={`/loans?collect=${loan.id}`}>কিস্তি নিন</Link></Button>
          ) : null}
          <Button asChild variant="outline" className="h-13 border-[1.5px] border-primary px-5 text-[17px] text-primary dark:border-brand-ink/40 dark:text-brand-ink">
            <Link href={`/members/${m.id}/card`}><IdCard aria-hidden="true" />সদস্য কার্ড</Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-4.5 md:grid-cols-2">
        <div className="flex flex-col gap-1.5 rounded-2xl bg-savings-soft p-5.5 text-savings-ink">
          <span className="text-lg font-semibold">মোট সঞ্চয় জমা</span>
          <strong className="text-[40px] leading-tight">{taka(m.savings)}</strong>
          <span>{PLAN_LABELS[m.savingsPlan]} ৳{bn(m.savingsAmount)} করে জমা রাখেন</span>
        </div>
        <div className="flex flex-col gap-1.5 rounded-2xl bg-loan-soft p-5.5 text-loan-ink">
          <span className="text-lg font-semibold">ঋণ বাকি আছে</span>
          {loan ? (
            <>
              <strong className="text-[40px] leading-tight">{taka(loan.remaining)}</strong>
              <span>
                {loan.frequency === "weekly" ? "প্রতি সপ্তাহে" : "প্রতি মাসে"} ৳{bn(loan.installmentAmount)} · {bn(loan.installmentCount)}টির মধ্যে {bn(loan.paidCount)}টি কিস্তি শোধ
              </span>
              <Progress value={(loan.paidAmount / loan.totalPayable) * 100} className="mt-1 h-2.5 bg-loan-line [&>div]:bg-loan" aria-label="ঋণ পরিশোধের অগ্রগতি" />
              {loan.overdueCount > 0 ? <span className="font-semibold text-out-ink">{bn(loan.overdueCount)}টি কিস্তি বাকি পড়েছে</span> : null}
            </>
          ) : (
            <>
              <strong className="text-[40px] leading-tight">৳ ০</strong>
              <span>এখন কোনো ঋণ চলছে না</span>
            </>
          )}
        </div>
      </section>

      <section className="flex flex-wrap gap-5">
        <div className="flex flex-[1_1_340px] flex-col gap-3.5 rounded-2xl border bg-card p-5.5">
          <h2 className="text-[22px] font-bold">সদস্যের তথ্য</h2>
          <dl className="text-[17px]">
            <Row label="বাবার নাম" value={m.fatherName} />
            <Row label="মায়ের নাম" value={m.motherName} />
            <Row label="এনআইডি" value={maskNid(m.nid)} />
            <Row label="ঠিকানা" value={m.address || "—"} />
            <Row label="মাঠকর্মী" value={m.fieldWorkerName || "—"} />
          </dl>
        </div>
        {nomineeEnabled() ? (
          <div className="flex flex-[1_1_340px] flex-col gap-3.5 rounded-2xl border bg-card p-5.5">
            <h2 className="text-[22px] font-bold">নমিনি</h2>
            {m.nomineeName ? (
              <div className="flex items-center gap-4">
                <PersonPhoto photoId={m.nomineePhotoId} name={m.nomineeName} className="size-21 text-2xl" tint="bg-info-soft text-info-ink" />
                <div className="flex flex-col gap-0.5 text-[17px]">
                  <strong>{m.nomineeName}</strong>
                  {m.nomineeRelation ? <span className="text-muted-foreground">সম্পর্ক: {m.nomineeRelation}</span> : null}
                  {m.nomineePhone ? <span className="text-muted-foreground">মোবাইল: {bnDigits(m.nomineePhone)}</span> : null}
                </div>
              </div>
            ) : (
              <p className="text-[17px] text-muted-foreground">নমিনির তথ্য দেওয়া হয়নি।</p>
            )}
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-2.5 rounded-2xl border bg-card p-5.5">
        <h2 className="mb-1 text-[22px] font-bold">সাম্প্রতিক লেনদেন</h2>
        {m.recent.length === 0 ? (
          <EmptyState
            compact
            icon={History}
            title="এখনো কোনো লেনদেন হয়নি"
            description="এই সদস্যের প্রথম জমা বা কিস্তি নেওয়া হলে লেনদেনগুলো এখানে দেখা যাবে।"
            action={
              active && me.can("savings") ? (
                <Button asChild className="h-11 px-5 text-base"><Link href={`/savings?member=${m.id}`}>প্রথম জমা নিন</Link></Button>
              ) : null
            }
          />
        ) : null}
        <ul>
          {m.recent.map((t) => {
            const meta = TX_LABELS[t.type];
            return (
              <li key={t.id} className="border-b last:border-none">
                <Link href={`/receipts/${t.code}`} className="flex items-center justify-between gap-3 py-3 text-[17px] hover:bg-muted/50">
                  <span>
                    {meta.label}
                    {t.installmentNo ? ` (${bn(t.installmentNo)} নং)` : ""} · {bnDate(t.createdAt, false)}
                    {t.status !== "completed" ? <span className="ml-2 text-sm text-loan-ink">({t.status === "pending" ? "অপেক্ষায়" : "বাতিল"})</span> : null}
                  </span>
                  <strong className={cn(meta.className, "bg-transparent")}>{meta.sign}{taka(t.amount)}</strong>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
