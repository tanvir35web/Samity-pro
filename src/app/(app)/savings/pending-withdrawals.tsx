"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { decideWithdrawal } from "@/app/actions/savings";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { bnDate, taka } from "@/lib/format";

type Row = { id: number; code: string; amount: number; createdAt: Date; memberName: string; memberCode: string; collectorName: string; savings: number };

export function PendingWithdrawals({ rows }: { rows: Row[] }) {
  const [decision, setDecision] = useState<{ row: Row; approve: boolean } | null>(null);
  const [pending, start] = useTransition();

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-loan-line bg-loan-soft/60 p-5.5">
      <h2 className="text-[21px] font-bold text-loan-ink">উত্তোলন অনুমোদনের অপেক্ষায়</h2>
      {rows.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-field p-3.5">
          <div className="flex flex-[1_1_240px] flex-col leading-snug">
            <strong className="text-[17px]">{r.memberName} · {taka(r.amount)}</strong>
            <span className="text-sm text-muted-foreground">
              {r.memberCode} · মোট জমা {taka(r.savings)} · অনুরোধ: {r.collectorName}, {bnDate(r.createdAt, false)}
            </span>
          </div>
          <Button variant="outline" className="h-11" onClick={() => setDecision({ row: r, approve: false })}>বাতিল করুন</Button>
          <Button className="h-11" onClick={() => setDecision({ row: r, approve: true })}>অনুমোদন দিন</Button>
        </div>
      ))}

      <AlertDialog open={Boolean(decision)} onOpenChange={(o) => !pending && !o && setDecision(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl">{decision?.approve ? "উত্তোলন অনুমোদন করবেন?" : "অনুরোধ বাতিল করবেন?"}</AlertDialogTitle>
            <AlertDialogDescription className="text-[17px]">
              {decision?.row.memberName} · {taka(decision?.row.amount ?? 0)}
              {decision?.approve ? " — অনুমোদনের পর সদস্যকে টাকা বুঝিয়ে দিন।" : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="grid grid-cols-2 gap-2.5">
            <AlertDialogCancel disabled={pending} className="h-13 text-[17px]">ফিরে যান</AlertDialogCancel>
            <Button
              disabled={pending}
              className="h-13 text-[17px] font-bold"
              variant={decision?.approve ? "default" : "destructive"}
              onClick={() =>
                decision &&
                start(async () => {
                  const res = await decideWithdrawal(decision.row.id, decision.approve);
                  setDecision(null);
                  if (res.ok) toast.success(decision.approve ? "উত্তোলন অনুমোদিত হয়েছে" : "অনুরোধ বাতিল হয়েছে");
                  else toast.error(res.error);
                })
              }
            >
              হ্যাঁ, নিশ্চিত
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
