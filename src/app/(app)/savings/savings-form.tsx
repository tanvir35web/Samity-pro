"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { recordSavings } from "@/app/actions/savings";
import { ChoiceGroup } from "@/components/choice-group";
import { MemberPicker, type PickedMember } from "@/components/member-picker";
import { SuccessIcon } from "@/components/success-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { bn, taka, toAsciiDigits } from "@/lib/format";

type Kind = "deposit" | "withdrawal";

export function SavingsForm({ initialMember, canApprove }: { initialMember: PickedMember | null; canApprove: boolean }) {
  const router = useRouter();
  const [member, setMember] = useState<PickedMember | null>(initialMember);
  const [kind, setKind] = useState<Kind>("deposit");
  const [amountText, setAmountText] = useState(initialMember ? String(initialMember.savingsAmount) : "");
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<{ code: string; pending: boolean; amount: number; name: string; kind: Kind } | null>(null);
  const [pending, start] = useTransition();

  const amount = Number(toAsciiDigits(amountText).replace(/[^\d]/g, "")) || 0;
  const out = kind === "withdrawal";
  const after = member ? member.savings + (out ? -amount : amount) : 0;
  const problem = !member
    ? "আগে সদস্য বেছে নিন"
    : member.status !== "active"
      ? "সদস্য এখনো অনুমোদিত হননি"
      : amount <= 0
        ? "টাকার পরিমাণ লিখুন"
        : out && amount > member.savings
          ? `মোট জমা ${taka(member.savings)}, এর বেশি তোলা যাবে না`
          : null;

  const submit = () => {
    if (!member) return;
    start(async () => {
      const res = await recordSavings({ memberId: member.id, kind, amount });
      setConfirming(false);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setDone({ ...res.data, amount, name: member.name, kind });
      setMember({ ...member, savings: res.data.pending ? member.savings : after });
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-4.5 rounded-2xl border bg-card p-6">
      <MemberPicker
        label="১. সদস্য খুঁজুন"
        value={member}
        onChange={(m) => {
          setMember(m);
          if (m) setAmountText(String(m.savingsAmount));
        }}
      />
      <ChoiceGroup<Kind>
        name="kind"
        legend="২. কী করবেন?"
        columns={2}
        tone={out ? "red" : "green"}
        value={kind}
        onChange={setKind}
        options={[
          { value: "deposit", label: "টাকা জমা" },
          { value: "withdrawal", label: "টাকা উত্তোলন" },
        ]}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="amount" className="text-base font-semibold">৩. কত টাকা?</Label>
        <Input
          id="amount"
          inputMode="numeric"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          placeholder="০"
          className="h-16 bg-field text-[26px] font-bold md:text-[26px]"
        />
      </div>
      {problem && member ? <p className="text-[15px] font-semibold text-out-ink">{problem}</p> : null}
      <Button
        disabled={Boolean(problem)}
        onClick={() => setConfirming(true)}
        className={out ? "h-15 bg-destructive text-xl font-bold hover:bg-destructive/90" : "h-15 text-xl font-bold"}
      >
        ৳{bn(amount)} {out ? "উত্তোলন করুন" : "জমা করুন"}
      </Button>
      {out && !canApprove ? <span className="text-[15px] text-muted-foreground">উত্তোলনের জন্য ম্যানেজারের অনুমতি লাগবে।</span> : null}

      <AlertDialog open={confirming} onOpenChange={(o) => !pending && setConfirming(o)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl">{out ? "উত্তোলন নিশ্চিত করুন" : "জমা নিশ্চিত করুন"}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex w-full flex-col gap-3 text-[17px] text-foreground">
                <div className="rounded-xl bg-savings-soft p-3.5">
                  <strong className="block text-lg">{member?.name}</strong>
                  <span className="text-[15px] text-muted-foreground">{member?.code} · এখন মোট জমা {taka(member?.savings ?? 0)}</span>
                </div>
                <dl className="flex flex-col gap-2">
                  <div className="flex justify-between"><dt className="text-muted-foreground">{out ? "উত্তোলন" : "জমা"}</dt><dd className="text-[22px] font-bold">{taka(amount)}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted-foreground">এরপর মোট জমা থাকবে</dt><dd className="font-semibold">{taka(after)}</dd></div>
                </dl>
                {out && !canApprove ? (
                  <p className="rounded-lg bg-loan-soft p-3 text-[15px] text-loan-ink">উত্তোলনের অনুরোধ ম্যানেজারের কাছে যাবে। অনুমোদন পেলে টাকা দিন।</p>
                ) : null}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="grid grid-cols-2 gap-2.5">
            <AlertDialogCancel disabled={pending} className="h-13 text-[17px]">বাতিল</AlertDialogCancel>
            <Button onClick={submit} disabled={pending} className={out ? "h-13 bg-destructive text-[17px] font-bold hover:bg-destructive/90" : "h-13 text-[17px] font-bold"}>
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              হ্যাঁ, নিশ্চিত
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={Boolean(done)} onOpenChange={(o) => !o && setDone(null)}>
        <DialogContent className="max-w-md gap-4">
          <SuccessIcon />
          <DialogTitle className="text-center text-2xl">
            {done?.pending ? "উত্তোলনের অনুরোধ পাঠানো হয়েছে" : done?.kind === "withdrawal" ? "উত্তোলন সফল হয়েছে" : "জমা সফল হয়েছে"}
          </DialogTitle>
          <DialogDescription className="text-center text-[17px]">
            {done?.name} · {taka(done?.amount ?? 0)}
            <span className="mt-1 block text-[15px]">লেনদেন আইডি: <strong className="text-brand-ink">{done?.code}</strong></span>
          </DialogDescription>
          {done && !done.pending ? (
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
