import Link from "next/link";
import { notFound } from "next/navigation";
import { SamityLogo } from "@/components/brand";
import { getSamitySettings } from "@/lib/samity-settings";
import { PageHeader } from "@/components/page-header";
import { PersonPhoto } from "@/components/person-photo";
import { PrintButton } from "@/components/print-button";
import { PLAN_LABELS } from "@/components/labels";
import { getMember } from "@/lib/queries";
import { requireStaff } from "@/lib/session";
import { bn, bnDate, bnDigits } from "@/lib/format";
import { nomineeEnabled } from "@/lib/features";
import { cn } from "@/lib/utils";

export const metadata = { title: "সদস্য কার্ড" };

export default async function MemberCardPage({ params }: PageProps<"/members/[id]/card">) {
  await requireStaff("members");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const m = await getMember(id);
  const samity = await getSamitySettings();
  const showNominee = nomineeEnabled() && Boolean(m?.nomineeName);
  if (!m) notFound();

  return (
    <>
      <div className="no-print flex flex-col gap-5">
        <Link href={`/members/${m.id}`} className="font-semibold text-primary hover:underline">← সদস্যের প্রোফাইলে ফিরুন</Link>
        <PageHeader title="সদস্য কার্ড" subtitle="কার্ডের দুই পাশ প্রিন্ট করে সদস্যকে দিন" actions={<PrintButton />} />
      </div>

      <section className="print-area flex flex-wrap justify-center gap-8 rounded-2xl bg-desk px-6 py-9 print:bg-transparent print:p-0">
        {/* Front: 85.6 × 54 mm, shown at 500 × 316 px on screen */}
        <div className="flex flex-col items-center gap-2">
          <span className="no-print text-[15px] font-semibold text-muted-foreground">সামনের দিক</span>
          <article className="paper flex h-[316px] w-[500px] flex-col overflow-hidden rounded-[18px] bg-white shadow-md print:h-[54mm] print:w-[85.6mm] print:rounded-[3mm] print:border print:text-[7pt] print:shadow-none">
            <header className="flex items-center gap-3 bg-brand-deep px-5 py-3.5 text-white print:px-[3mm] print:py-[2mm]">
              <SamityLogo logoId={samity.logoId} name={samity.name} tone="light" className="size-10 print:size-[7mm]" />
              <div className="flex flex-1 flex-col leading-tight">
                <strong className="text-[19px] print:text-[9pt]">{samity.name}</strong>
                <span className="text-[13px] text-[#cfe3d6] print:text-[6pt]">{samity.address}</span>
              </div>
              <span className="rounded-full bg-brand-gold px-3 py-1 text-sm font-bold text-brand-ink print:text-[6.5pt]">সদস্য কার্ড</span>
            </header>
            <div className="flex flex-1 gap-5 px-5 py-4.5 print:gap-[3mm] print:p-[3mm]">
              <PersonPhoto photoId={m.photoId} name={m.name} className="h-[136px] w-28 rounded-[10px] text-4xl print:h-[24mm] print:w-[19mm]" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <strong className="text-2xl leading-tight print:text-[11pt]">{m.name}</strong>
                <div className="flex w-fit items-center gap-2 rounded-lg border-[1.5px] border-primary bg-savings-soft px-3 py-1">
                  <span className="text-[13px] text-savings-ink print:text-[6pt]">সদস্য আইডি</span>
                  <strong className="text-xl tracking-wide text-brand-ink print:text-[10pt]">{m.code}</strong>
                </div>
                <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm print:text-[6.5pt]">
                  <dt className="text-muted-foreground">বাবার নাম</dt><dd className="font-semibold">{m.fatherName}</dd>
                  <dt className="text-muted-foreground">মোবাইল</dt><dd className="font-semibold">{bnDigits(m.phone)}</dd>
                  <dt className="text-muted-foreground">ঠিকানা</dt><dd className="font-semibold">{m.address || "—"}</dd>
                  <dt className="text-muted-foreground">যোগদান</dt><dd className="font-semibold">{bnDate(m.joinedAt)}</dd>
                </dl>
              </div>
            </div>
          </article>
        </div>

        <div className="flex flex-col items-center gap-2">
          <span className="no-print text-[15px] font-semibold text-muted-foreground">পেছনের দিক</span>
          <article className="paper flex h-[316px] w-[500px] flex-col overflow-hidden rounded-[18px] bg-white shadow-md print:h-[54mm] print:w-[85.6mm] print:rounded-[3mm] print:border print:text-[6.5pt] print:shadow-none">
            <div className="h-2.5 bg-brand-deep" />
            <div className="flex flex-1 flex-col gap-3 px-5.5 py-4.5 print:gap-[1.5mm] print:p-[3mm]">
              <div className={cn("grid gap-3 print:gap-[2mm]", showNominee ? "grid-cols-2" : "grid-cols-1")}>
                {showNominee ? (
                  <div className="flex flex-col gap-0.5 rounded-[10px] bg-muted px-3 py-2.5 print:p-[1.5mm]">
                    <span className="text-[13px] text-muted-foreground print:text-[6pt]">নমিনি</span>
                    <strong>{m.nomineeName}</strong>
                    {m.nomineeRelation ? <span className="text-[13px] print:text-[6pt]">সম্পর্ক: {m.nomineeRelation}</span> : null}
                  </div>
                ) : null}
                <div className="flex flex-col gap-0.5 rounded-[10px] bg-muted px-3 py-2.5 print:p-[1.5mm]">
                  <span className="text-[13px] text-muted-foreground print:text-[6pt]">সঞ্চয়ের নিয়ম</span>
                  <strong>{PLAN_LABELS[m.savingsPlan]} ৳{bn(m.savingsAmount)}</strong>
                  <span className="text-[13px] print:text-[6pt]">মাঠকর্মী: {m.fieldWorkerName || "—"}</span>
                </div>
              </div>
              <ul className="list-disc space-y-0.5 pl-5 text-sm text-ink-soft print:text-[6pt]">
                <li>প্রতিবার টাকা জমা বা কিস্তি দেওয়ার সময় কার্ডটি সাথে আনুন।</li>
                <li>প্রতিটি লেনদেনের রসিদ বুঝে নিন ও যত্ন করে রাখুন।</li>
                <li>কার্ড হারালে সাথে সাথে অফিসে জানান।</li>
              </ul>
              <div className="mt-auto flex items-end justify-between gap-4">
                <div className="flex flex-col text-[13px] text-muted-foreground print:text-[5.5pt]">
                  <span>অফিসের ফোন: {samity.phone}</span>
                  <span>কার্ড ইস্যু: {bnDate(new Date())}</span>
                </div>
                <div className="flex w-40 flex-col items-center gap-1 print:w-[25mm]">
                  <div className="h-px w-full bg-foreground" />
                  <span className="text-[13px] text-ink-soft print:text-[5.5pt]">ম্যানেজারের স্বাক্ষর</span>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>
      <p className="no-print text-[15px] text-muted-foreground">
        কার্ডের মাপ সাধারণ আইডি কার্ডের মতো (৮৫.৬ × ৫৪ মিমি)। PDF রাখতে প্রিন্টের জায়গায় “Save as PDF” বেছে নিন।
      </p>
    </>
  );
}
