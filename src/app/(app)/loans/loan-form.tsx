"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { HandCoins, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { giveLoan } from "@/app/actions/loans";
import { ChoiceGroup } from "@/components/choice-group";
import { MemberPicker, type PickedMember } from "@/components/member-picker";
import { PersonPhoto } from "@/components/person-photo";
import { SuccessIcon } from "@/components/success-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { computeLoan, LOAN_MONTH_OPTIONS, type Frequency } from "@/lib/loan-calc";
import { bn, bnDate, taka, toAsciiDigits } from "@/lib/format";

export function LoanForm({ serviceChargePct }: { serviceChargePct: number }) {
  const router = useRouter();
  const [member, setMember] = useState<PickedMember | null>(null);
  const [principalText, setPrincipalText] = useState("20000");
  const [months, setMonths] = useState<number>(12);
  const [frequency, setFrequency] = useState<Frequency>("weekly");
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<{ loanCode: string; name: string; text: string } | null>(null);
  const [pending, start] = useTransition();

  const principal = Number(toAsciiDigits(principalText).replace(/[^\d]/g, "")) || 0;
  const calc = computeLoan(principal, serviceChargePct, months, frequency);
  const freqLabel = frequency === "weekly" ? "প্রতি সপ্তাহে" : "প্রতি মাসে";
  // Instalments are rounded up, so the last one takes only what is left.
  const lastAmount = calc.totalPayable - calc.installmentAmount * (calc.installmentCount - 1);
  const today = new Date();
  const firstDue = new Date(today);
  if (frequency === "weekly") firstDue.setDate(firstDue.getDate() + 7);
  else firstDue.setMonth(firstDue.getMonth() + 1);
  const problem = !member ? "সদস্য বেছে নিন" : member.status !== "active" ? "সদস্য এখনো অনুমোদিত হননি" : principal <= 0 ? "ঋণের টাকা লিখুন" : null;

  const submit = () => {
    if (!member) return;
    start(async () => {
      const res = await giveLoan({ memberId: member.id, principal, months, frequency });
      setConfirming(false);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setDone({ loanCode: res.data.loanCode, name: member.name, text: `${taka(principal)} · ${freqLabel} ৳${bn(res.data.installmentAmount)}` });
      setMember(null);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-4.5 rounded-2xl border bg-card p-6">
      <h2 className="text-[23px] font-bold">নতুন ঋণ দিন</h2>
      <MemberPicker label="সদস্য" value={member} onChange={setMember} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="principal" className="text-base font-semibold">কত টাকা ঋণ?</Label>
        <Input id="principal" inputMode="numeric" value={principalText} onChange={(e) => setPrincipalText(e.target.value)} className="h-14 bg-field text-[22px] font-bold md:text-[22px]" />
      </div>
      <ChoiceGroup<number>
        name="months"
        legend="কত মাসে শোধ করবেন?"
        value={months}
        onChange={setMonths}
        options={LOAN_MONTH_OPTIONS.map((m) => ({ value: m, label: `${bn(m)} মাস` }))}
      />
      <ChoiceGroup<Frequency>
        name="frequency"
        legend="কিস্তি কীভাবে দেবেন?"
        columns={2}
        value={frequency}
        onChange={setFrequency}
        options={[
          { value: "weekly", label: "প্রতি সপ্তাহে" },
          { value: "monthly", label: "প্রতি মাসে" },
        ]}
      />
      <div className="flex flex-col gap-1.5 rounded-[14px] bg-loan-soft p-5 text-loan-ink">
        <span className="text-[17px]">{freqLabel} কিস্তি দিতে হবে</span>
        <strong className="text-[40px] leading-tight">{taka(calc.installmentAmount)}</strong>
        <span>মোট {bn(calc.installmentCount)}টি কিস্তি · মোট ফেরত {taka(calc.totalPayable)} (সার্ভিস চার্জ {bn(serviceChargePct)}%)</span>
      </div>
      {problem && member ? <p className="font-semibold text-out-ink">{problem}</p> : null}
      <Button disabled={Boolean(problem)} onClick={() => setConfirming(true)} className="h-15 text-xl font-bold">ঋণ দিন</Button>

      <AlertDialog open={confirming} onOpenChange={(o) => !pending && setConfirming(o)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl">ঋণ দেওয়া নিশ্চিত করুন</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex w-full flex-col gap-3.5 text-[17px] text-foreground">
                <div className="flex items-center gap-3 rounded-xl bg-loan-soft p-3.5 text-loan-ink">
                  <PersonPhoto photoId={member?.photoId} name={member?.name ?? ""} className="size-11" tint="bg-card text-loan-ink" />
                  <div className="flex min-w-0 flex-col leading-snug">
                    <strong className="truncate text-lg">{member?.name}</strong>
                    <span className="text-[15px] opacity-80">{member?.code} · মোট জমা {taka(member?.savings ?? 0)}</span>
                  </div>
                </div>

                <div className="flex items-baseline justify-between gap-3 px-1">
                  <span className="text-muted-foreground">ঋণের টাকা</span>
                  <strong className="text-[30px] leading-tight">{taka(principal)}</strong>
                </div>

                <dl className="divide-y rounded-xl border">
                  <Row label="মেয়াদ" value={`${bn(months)} মাস · ${freqLabel}`} />
                  <Row
                    label="কিস্তি"
                    value={
                      lastAmount !== calc.installmentAmount ? (
                        <>
                          ৳{bn(calc.installmentAmount)} × {bn(calc.installmentCount - 1)}টি
                          <span className="block text-sm font-normal text-muted-foreground">শেষ কিস্তি ৳{bn(lastAmount)}</span>
                        </>
                      ) : (
                        `৳${bn(calc.installmentAmount)} × ${bn(calc.installmentCount)}টি`
                      )
                    }
                  />
                  <Row label={`সার্ভিস চার্জ (${bn(serviceChargePct)}%)`} value={taka(calc.totalPayable - principal)} />
                  <Row label="মোট ফেরত" value={<span className="text-[19px] font-bold">{taka(calc.totalPayable)}</span>} />
                  <Row label="প্রথম কিস্তি" value={bnDate(firstDue)} />
                </dl>

                <p className="flex items-start gap-2 rounded-lg border border-loan-line px-3 py-2.5 text-[15px] text-loan-ink">
                  <HandCoins className="mt-0.5 size-4.5 shrink-0" aria-hidden="true" />
                  নিশ্চিত করার আগে সদস্যকে টাকা বুঝিয়ে দিন।
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="grid grid-cols-2 gap-2.5">
            <AlertDialogCancel disabled={pending} className="h-13 text-[17px]">বাতিল</AlertDialogCancel>
            <Button onClick={submit} disabled={pending} className="h-13 text-[17px] font-bold">
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              হ্যাঁ, ঋণ দিন
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={Boolean(done)} onOpenChange={(o) => !o && setDone(null)}>
        <DialogContent className="max-w-md gap-4">
          <SuccessIcon />
          <DialogTitle className="text-center text-2xl">ঋণ দেওয়া হয়েছে</DialogTitle>
          <DialogDescription className="text-center text-[17px]">
            {done?.name} · {done?.text}
            <span className="mt-1 block text-[15px]">ঋণ আইডি: <strong className="text-brand-ink">{done?.loanCode}</strong></span>
          </DialogDescription>
          <Button className="h-12 text-[17px]" onClick={() => setDone(null)}>ঠিক আছে</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-3.5 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}
