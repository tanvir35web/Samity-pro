import Link from "next/link";
import { ReceiptText } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { TX_LABELS } from "@/components/labels";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { listTransactions } from "@/lib/queries";
import { requireStaff } from "@/lib/session";
import { addMonths, dhakaDateString, periodRange } from "@/lib/dates";
import { bn, bnDate, bnTime, taka } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "সব লেনদেন" };

const PERIODS = [
  { key: "today", label: "আজ" },
  { key: "week", label: "এই সপ্তাহ" },
  { key: "lastweek", label: "গত সপ্তাহ" },
  { key: "month", label: "এই মাস" },
  { key: "all", label: "সব সময়" },
] as const;

export default async function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  await requireStaff("transactions");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : "";
  const period = PERIODS.some((p) => p.key === sp.period) ? String(sp.period) : month ? "" : "month";
  const range = periodRange(period, month);
  const { rows, totals } = await listTransactions({ memberQuery: q, ...range, limit: 300 });

  const thisMonth = dhakaDateString().slice(0, 7);
  const months = Array.from({ length: 12 }, (_, i) => addMonths(`${thisMonth}-01`, -i).slice(0, 7));
  const link = (next: { period?: string; month?: string }) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (next.period) p.set("period", next.period);
    if (next.month) p.set("month", next.month);
    return `/transactions?${p.toString()}`;
  };

  const cards = [
    { label: "সঞ্চয় জমা", value: totals.deposit, cls: "bg-savings-soft text-savings-ink" },
    { label: "কিস্তি আদায়", value: totals.installment, cls: "bg-loan-soft text-loan-ink" },
    { label: "উত্তোলন", value: totals.withdrawal, cls: "bg-out-soft text-out-ink" },
    { label: "ঋণ দেওয়া", value: totals.loan, cls: "bg-info-soft text-info-ink" },
  ];

  return (
    <>
      <PageHeader title="সব লেনদেন" subtitle="সদস্য বা সময় বেছে নিন, অথবা রসিদের লেনদেন আইডি লিখে খুঁজুন" />

      <section className="flex flex-col gap-4 rounded-2xl border bg-card px-5.5 py-5">
        <form action="/transactions" className="flex flex-wrap items-end gap-4">
          <div className="flex flex-[1_1_260px] flex-col gap-1.5">
            <label htmlFor="tq" className="text-base font-semibold">সদস্য বা লেনদেন আইডি</label>
            <input id="tq" name="q" type="search" defaultValue={q} placeholder="নাম, সদস্য আইডি বা TX-…" className="h-13 rounded-[10px] border border-input bg-white px-3.5 text-[17px] outline-none focus:ring-[3px] focus:ring-ring/50" />
          </div>
          <div className="flex flex-[1_1_200px] flex-col gap-1.5">
            <label htmlFor="tm" className="text-base font-semibold">মাস</label>
            <NativeSelect id="tm" name="month" defaultValue={month} className="h-13 bg-white text-[17px]">
              <NativeSelectOption value="">মাস বেছে নিন</NativeSelectOption>
              {months.map((m) => (
                <NativeSelectOption key={m} value={m}>
                  {new Date(`${m}-15T00:00:00+06:00`).toLocaleDateString("bn-BD", { month: "long", year: "numeric" })}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          {!month && period ? <input type="hidden" name="period" value={period} /> : null}
          <Button type="submit" className="h-13 px-6 text-base">দেখুন</Button>
          <Button asChild variant="outline" className="h-13 px-5 text-base"><Link href="/transactions?period=all">সব মুছুন</Link></Button>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 font-semibold">সময়:</span>
          {PERIODS.map((p) => (
            <Link
              key={p.key}
              href={link({ period: p.key })}
              aria-current={!month && period === p.key ? "true" : undefined}
              className={cn(
                "inline-flex h-11.5 items-center rounded-full border px-4.5 font-semibold",
                !month && period === p.key ? "border-2 border-primary bg-savings-soft text-savings-ink" : "border-input bg-white",
              )}
            >
              {p.label}
            </Link>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className={cn("flex flex-col gap-0.5 rounded-[14px] px-4.5 py-4", c.cls)}>
            <span>{c.label}</span>
            <strong className="text-[26px]">{taka(c.value)}</strong>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-2 rounded-2xl border bg-card px-5.5 pt-2.5 pb-4">
        <div className="flex items-center justify-between pt-2.5">
          <h2 className="text-[22px] font-bold">লেনদেনের তালিকা</h2>
          <span className="text-muted-foreground">{bn(totals.count)}টি লেনদেন{totals.count > rows.length ? ` (প্রথম ${bn(rows.length)}টি দেখানো হচ্ছে)` : ""}</span>
        </div>
        {rows.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title={q ? "কোনো লেনদেন মেলেনি" : "এই সময়ে কোনো লেনদেন নেই"}
            description={q ? `“${q}” দিয়ে এই সময়ে কোনো লেনদেন পাওয়া যায়নি। অন্য সময় বা নাম দিয়ে চেষ্টা করুন।` : "জমা, কিস্তি, উত্তোলন বা ঋণ দেওয়া হলে এখানে তালিকা দেখা যাবে। উপর থেকে অন্য সময় বেছে নিয়ে দেখুন।"}
            action={
              period !== "all" || month || q ? (
                <Button asChild variant="outline" className="h-11 px-5 text-base">
                  <Link href="/transactions?period=all">সব সময়ের লেনদেন দেখুন</Link>
                </Button>
              ) : null
            }
          />
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-base">
            <thead>
              <tr className="border-b text-[15px] text-muted-foreground">
                <th scope="col" className="w-[24%] px-1.5 py-3 font-semibold">তারিখ ও লেনদেন আইডি</th>
                <th scope="col" className="w-[24%] px-1.5 py-3 font-semibold">সদস্য</th>
                <th scope="col" className="w-[17%] px-1.5 py-3 font-semibold">ধরন</th>
                <th scope="col" className="w-[17%] px-1.5 py-3 font-semibold">কে নিয়েছেন</th>
                <th scope="col" className="w-[18%] px-1.5 py-3 text-right font-semibold">টাকা</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const meta = TX_LABELS[r.type];
                return (
                  <tr key={r.id} className="border-b last:border-none">
                    <td className="px-1.5 py-3">
                      <span className="flex flex-col leading-snug">
                        <span>{bnDate(r.createdAt)}, {bnTime(r.createdAt)}</span>
                        <Link href={`/receipts/${r.code}`} className="text-[13px] tracking-wide text-muted-foreground hover:text-primary hover:underline">{r.code}</Link>
                      </span>
                    </td>
                    <td className="px-1.5 py-3"><Link href={`/members/${r.memberId}`} className="font-semibold hover:underline">{r.memberName}</Link><span className="block text-sm text-muted-foreground">{r.memberCode}</span></td>
                    <td className="px-1.5 py-3">
                      <span className={cn("rounded-md px-3 py-1 text-sm font-semibold", meta.className)}>
                        {meta.label}{r.installmentNo ? ` ${bn(r.installmentNo)}` : ""}
                      </span>
                      {r.status !== "completed" ? <span className="mt-1 block text-sm text-loan-ink">{r.status === "pending" ? "অপেক্ষায়" : "বাতিল"}</span> : null}
                    </td>
                    <td className="px-1.5 py-3 text-[#3b4a41]">{r.collectorName}</td>
                    <td className={cn("px-1.5 py-3 text-right font-bold", meta.className, "bg-transparent")}>{meta.sign}{taka(r.amount)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </section>
    </>
  );
}
