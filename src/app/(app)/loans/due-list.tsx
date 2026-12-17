"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarCheck2, Loader2, Printer } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { toast } from "sonner";
import { collectInstallment } from "@/app/actions/loans";
import { SuccessIcon } from "@/components/success-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { LoanProgress } from "@/lib/queries";
import { bn, taka, toAsciiDigits } from "@/lib/format";
import { cn } from "@/lib/utils";

export function DueList({ loans, openLoanId }: { loans: LoanProgress[]; openLoanId: number | null }) {
  const router = useRouter();
  const [current, setCurrent] = useState<LoanProgress | null>(() => loans.find((l) => l.id === openLoanId) ?? null);
  const [amountText, setAmountText] = useState(() => String(loans.find((l) => l.id === openLoanId)?.nextAmount ?? ""));
  const [done, setDone] = useState<{ code: string; name: string; amount: number; remaining: number; closed: boolean } | null>(null);
  const [pending, start] = useTransition();

  const amount = Number(toAsciiDigits(amountText).replace(/[^\d]/g, "")) || 0;
  const tooMuch = current ? amount > current.remaining : false;

  const open = (l: LoanProgress) => {
    setCurrent(l);
    setAmountText(String(l.nextAmount));
  };

  const submit = () => {
    if (!current) return;
    start(async () => {
      const res = await collectInstallment({ loanId: current.id, amount });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setDone({ ...res.data, name: current.memberName, amount });
      setCurrent(null);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-6">
      <h2 className="text-[23px] font-bold">আজ যাদের কিস্তি</h2>
      {loans.length === 0 ? (
        <EmptyState
          compact
          tone="amber"
          icon={CalendarCheck2}
          title="আজ কারো কিস্তি বাকি নেই"
          description="সব কিস্তি সময়মতো আদায় হয়েছে। নতুন কিস্তির দিন এলে সদস্যরা এখানে দেখা যাবে।"
        />
      ) : null}
      {loans.map((l) => (
        <div key={l.id} className={cn("flex items-center gap-3 rounded-xl p-3.5", l.overdueCount > 1 ? "bg-out-soft" : "bg-muted")}>
          <div className="flex min-w-0 flex-1 flex-col leading-snug">
            <Link href={`/members/${l.memberId}`} className="text-[17px] font-bold hover:underline">{l.memberName}</Link>
            <span className={cn("text-[15px]", l.overdueCount > 1 ? "font-semibold text-out-ink" : "text-muted-foreground")}>
              {l.overdueCount > 1
                ? `${bn(l.overdueCount)}টি কিস্তি বাকি পড়েছে · বাকি ${taka(l.remaining)}`
                : `${bn(l.installmentCount)}টির মধ্যে ${bn(l.paidCount)}টি দেওয়া · বাকি ${taka(l.remaining)}`}
            </span>
          </div>
          <Button onClick={() => open(l)} className="h-11.5 bg-loan px-4 text-base hover:bg-loan/90">৳{bn(l.nextAmount)} নিন</Button>
        </div>
      ))}

      {/* Entry and confirmation in one modal: nothing is saved until "নিশ্চিত" is pressed. */}
      <Dialog open={Boolean(current)} onOpenChange={(o) => !pending && !o && setCurrent(null)}>
        <DialogContent className="max-w-md gap-4.5">
          <DialogTitle className="text-2xl">কিস্তি জমা নিন</DialogTitle>
          {current ? (
            <>
              <div className="flex flex-col rounded-xl bg-loan-soft p-3.5 text-loan-ink">
                <strong className="text-lg">{current.memberName}</strong>
                <span className="text-[15px]">{current.memberCode} · {bn(current.nextNo)} নং কিস্তি ({bn(current.installmentCount)}টির মধ্যে) · ঋণ {current.code}</span>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="kisti-amount" className="text-base font-semibold">কত টাকা পেলেন?</Label>
                <Input id="kisti-amount" inputMode="numeric" value={amountText} onChange={(e) => setAmountText(e.target.value)} className="h-16 bg-white text-[26px] font-bold md:text-[26px]" />
              </div>
              <div className="flex justify-between text-[17px]">
                <span className="text-muted-foreground">এই কিস্তির পর ঋণ বাকি</span>
                <strong>{taka(Math.max(0, current.remaining - amount))}</strong>
              </div>
              {tooMuch ? <p className="font-semibold text-out-ink">বাকি মাত্র {taka(current.remaining)}, এর বেশি নেওয়া যাবে না।</p> : null}
              <DialogDescription className="text-[15px]">টাকা হাতে পেয়ে তবেই নিশ্চিত করুন।</DialogDescription>
              <div className="grid grid-cols-2 gap-2.5">
                <Button variant="outline" disabled={pending} className="h-13 text-[17px]" onClick={() => setCurrent(null)}>বাতিল</Button>
                <Button disabled={pending || amount <= 0 || tooMuch} className="h-13 bg-loan text-[17px] font-bold hover:bg-loan/90" onClick={submit}>
                  {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                  নিশ্চিত, জমা করুন
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(done)} onOpenChange={(o) => !o && setDone(null)}>
        <DialogContent className="max-w-md gap-4">
          <SuccessIcon />
          <DialogTitle className="text-center text-2xl">{done?.closed ? "ঋণ পুরো শোধ হয়েছে" : "কিস্তি জমা হয়েছে"}</DialogTitle>
          <DialogDescription className="text-center text-[17px]">
            {done?.name} · {taka(done?.amount ?? 0)} · এখন বাকি {taka(done?.remaining ?? 0)}
            <span className="mt-1 block text-[15px]">লেনদেন আইডি: <strong className="text-brand-deep">{done?.code}</strong></span>
          </DialogDescription>
          {done ? (
            <Button asChild className="h-14 text-lg font-bold">
              <Link href={`/receipts/${done.code}`}><Printer aria-hidden="true" />রসিদ প্রিন্ট করুন</Link>
            </Button>
          ) : null}
          <Button variant="outline" className="h-12 text-[17px]" onClick={() => setDone(null)}>বন্ধ করুন</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
