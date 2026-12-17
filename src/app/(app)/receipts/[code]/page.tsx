import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SamityLogo } from "@/components/brand";
import { getSamitySettings } from "@/lib/samity-settings";
import { PageHeader } from "@/components/page-header";
import { PrintButton } from "@/components/print-button";
import { getReceipt } from "@/lib/queries";
import { ROLE_LABELS } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { bn, bnDate, bnDigits, bnTime, taka, takaInWords } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "রসিদ" };

const KIND = {
  deposit: { title: "সঞ্চয় জমার রসিদ", label: "সঞ্চয় জমা", chip: "bg-savings-soft text-savings-ink", border: "border-primary", ink: "text-savings-ink" },
  withdrawal: { title: "সঞ্চয় উত্তোলনের রসিদ", label: "সঞ্চয় উত্তোলন", chip: "bg-out-soft text-out-ink", border: "border-destructive", ink: "text-out-ink" },
  installment: { title: "ঋণের কিস্তি জমার রসিদ", label: "ঋণের কিস্তি", chip: "bg-loan-soft text-loan-ink", border: "border-loan", ink: "text-loan-ink" },
  loan_disbursement: { title: "ঋণ প্রদানের রসিদ", label: "ঋণ প্রদান", chip: "bg-info-soft text-info-ink", border: "border-[#2d5da8]", ink: "text-info-ink" },
} as const;

function Line({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("text-right font-semibold", className)}>{value}</dd>
    </>
  );
}

export default async function ReceiptPage({ params }: PageProps<"/receipts/[code]">) {
  const me = await requireStaff();
  if (!(me.can("transactions") || me.can("savings") || me.can("installments") || me.can("giveLoan"))) redirect("/no-access");
  const code = decodeURIComponent((await params).code);
  if (!/^TX-\d{8}-\d{4,}$/i.test(code)) notFound();
  const r = await getReceipt(code);
  const samity = await getSamitySettings();
  if (!r) notFound();
  const { tx, member, loan } = r;
  const k = KIND[tx.type];
  const isSavings = tx.type === "deposit" || tx.type === "withdrawal";
  const back = isSavings ? { href: "/savings", label: "জমা ও উত্তোলনে ফিরুন" } : { href: "/loans", label: "ঋণ ও কিস্তিতে ফিরুন" };

  return (
    <>
      <div className="no-print flex flex-col gap-5">
        <Link href={back.href} className="font-semibold text-primary hover:underline">← {back.label}</Link>
        <PageHeader title="রসিদ" subtitle="প্রিন্ট বা ডাউনলোড করে সদস্যকে দিন" actions={<PrintButton />} />
      </div>

      <section className="flex flex-wrap items-start gap-6">
        <div className="flex flex-[0_1_460px] justify-center rounded-2xl bg-desk p-7 print:bg-transparent print:p-0">
          <article className="paper print-area flex w-[400px] flex-col gap-3.5 rounded-md bg-white px-6.5 pt-6.5 pb-5.5 shadow-md print:w-[80mm] print:px-0 print:shadow-none">
            <header className="flex flex-col items-center gap-1 text-center">
              <SamityLogo logoId={samity.logoId} name={samity.name} className="size-11" />
              <strong className="text-xl text-brand-ink">{samity.name}</strong>
              <span className="text-[13px] text-muted-foreground">{samity.address} · {samity.phone}</span>
              <span className={cn("mt-1.5 rounded-full px-3.5 py-1 text-[15px] font-bold", k.chip)}>{k.title}</span>
            </header>
            <div className="border-t-[1.5px] border-dashed border-line-strong" />
            <div className="flex flex-col items-center gap-0.5 rounded-lg bg-muted p-2">
              <span className="text-[13px] text-muted-foreground">লেনদেন আইডি</span>
              <strong className="text-[22px] tracking-wide text-brand-ink">{tx.code}</strong>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[15px]">
              <Line label="তারিখ ও সময়" value={`${bnDate(tx.createdAt)}, ${bnTime(tx.createdAt)}`} />
              <Line label="সদস্যের নাম" value={member.name} />
              <Line label="সদস্য আইডি" value={member.code} />
              <Line label="মোবাইল" value={bnDigits(member.phone)} />
              {loan ? <Line label="ঋণ আইডি" value={loan.code} /> : null}
              {tx.installmentNo && loan ? (
                <Line
                  label="কিস্তি নম্বর"
                  value={
                    loan.coveredAfter > tx.installmentNo
                      ? `${bn(tx.installmentNo)}–${bn(loan.coveredAfter)} নং (${bn(loan.installmentCount)}টির মধ্যে)`
                      : loan.coveredAfter === tx.installmentNo
                        ? `${bn(tx.installmentNo)} নং (${bn(loan.installmentCount)}টির মধ্যে)`
                        : `${bn(tx.installmentNo)} নং, আংশিক (${bn(loan.installmentCount)}টির মধ্যে)`
                  }
                />
              ) : null}
              {!loan ? <Line label="লেনদেনের ধরন" value={k.label} /> : null}
            </dl>
            <div className={cn("flex flex-col items-center gap-0.5 rounded-lg border-[1.5px] p-3", k.border)}>
              <span className="text-sm text-muted-foreground">টাকার পরিমাণ</span>
              <strong className={cn("text-[32px] leading-tight", k.ink)}>{taka(tx.amount)}</strong>
              <span className="text-sm text-ink-soft">কথায়: {takaInWords(tx.amount)}</span>
            </div>
            {tx.status !== "completed" ? (
              <p className="rounded-md bg-loan-soft p-2 text-center font-semibold text-loan-ink">
                {tx.status === "pending" ? "এই উত্তোলন এখনো অনুমোদনের অপেক্ষায়" : "এই লেনদেন বাতিল করা হয়েছে"}
              </p>
            ) : null}
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[15px]">
              {isSavings ? <Line label="এরপর মোট সঞ্চয়" value={taka(r.savingsAfter)} /> : null}
              {loan && tx.type === "installment" ? (
                <>
                  <Line label="ঋণের মোট ফেরত" value={taka(loan.totalPayable)} />
                  <Line label="এ পর্যন্ত পরিশোধ" value={taka(loan.paidAfter)} />
                  <Line label="ঋণ বাকি" value={taka(loan.remainingAfter)} className="text-out-ink" />
                  {loan.nextDueDate ? <Line label="পরের কিস্তি" value={`${bnDate(loan.nextDueDate)} · ৳${bn(loan.nextAmount)}`} /> : <Line label="ঋণের অবস্থা" value="পুরো শোধ হয়েছে" />}
                </>
              ) : null}
              {loan && tx.type === "loan_disbursement" ? <Line label="মোট ফেরত দিতে হবে" value={taka(loan.totalPayable)} /> : null}
              <Line label={tx.type === "withdrawal" || tx.type === "loan_disbursement" ? "টাকা দিয়েছেন" : "টাকা নিয়েছেন"} value={`${r.collectorName} (${ROLE_LABELS[r.collectorRole]})`} />
            </dl>
            <div className="flex justify-between gap-5 pt-6.5">
              {["সদস্যের স্বাক্ষর", "কর্মীর স্বাক্ষর"].map((s) => (
                <div key={s} className="flex flex-1 flex-col items-center gap-1">
                  <div className="h-px w-full bg-foreground" />
                  <span className="text-[13px] text-ink-soft">{s}</span>
                </div>
              ))}
            </div>
            <div className="border-t-[1.5px] border-dashed border-line-strong" />
            <p className="text-center text-[13px] text-muted-foreground">রসিদটি যত্ন করে রাখুন। যেকোনো প্রশ্নে লেনদেন আইডি দিয়ে অফিসে যাচাই করা যাবে।</p>
          </article>
        </div>

        <div className="no-print flex flex-[1_1_300px] flex-col gap-3.5">
          <div className="flex flex-col gap-2.5 rounded-2xl border bg-card p-5">
            <h2 className="text-xl font-bold">রসিদ যাচাই করবেন যেভাবে</h2>
            <ol className="list-decimal space-y-1.5 pl-5.5 text-ink-soft">
              <li>উপরের খোঁজার ঘরে রসিদের লেনদেন আইডি লিখুন।</li>
              <li>লেনদেনটি খুলে তারিখ, সদস্য আর টাকা রসিদের সাথে মিলিয়ে নিন।</li>
              <li>মিলে গেলে রসিদ সঠিক।</li>
            </ol>
          </div>
          <p className="rounded-2xl bg-loan-soft px-5 py-4.5 text-loan-ink">
            রসিদ আলাদা করে সংরক্ষণ হয় না। লেনদেনটি সংরক্ষিত থাকে, তাই দরকার হলে লেনদেন আইডি দিয়ে খুঁজে আবার রসিদ প্রিন্ট করা যাবে। PDF রাখতে প্রিন্টের জায়গায় “Save as PDF” বেছে নিন।
          </p>
        </div>
      </section>
    </>
  );
}
