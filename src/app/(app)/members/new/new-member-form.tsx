"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { createMember } from "@/app/actions/members";
import { ChoiceGroup } from "@/components/choice-group";
import { FormField } from "@/components/form-field";
import { PhotoPicker } from "@/components/photo-picker";
import { SuccessIcon } from "@/components/success-icon";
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
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

function Step({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4.5 rounded-2xl border bg-card p-6">
      <h2 className="flex items-center gap-2.5 text-[22px] font-bold">
        <span className="inline-flex size-8.5 items-center justify-center rounded-full bg-primary text-[17px] text-white">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function NewMemberForm({ autoApproved, withNominee }: { autoApproved: boolean; withNominee: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [created, setCreated] = useState<{ id: number; code: string; status: string } | null>(null);
  const [pending, start] = useTransition();

  const askConfirm = () => {
    if (form.current?.reportValidity()) setConfirming(true);
  };

  const save = () => {
    if (!form.current) return;
    const data = new FormData(form.current);
    start(async () => {
      const res = await createMember(data);
      setConfirming(false);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setCreated(res.data);
      form.current?.reset();
    });
  };

  return (
    <>
      <form ref={form} className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); askConfirm(); }}>
        <Step n="১" title="সদস্যের তথ্য">
          <div className="flex flex-wrap gap-6">
            <PhotoPicker name="photo" label="সদস্যের ছবি" />
            <div className="grid flex-[1_1_420px] gap-x-5 gap-y-4 sm:grid-cols-2">
              <FormField label="নাম" name="name" required placeholder="সদস্যের পুরো নাম" autoComplete="off" />
              <FormField label="মোবাইল নম্বর" name="phone" type="tel" inputMode="numeric" required placeholder="০১XXXXXXXXX" />
              <FormField label="বাবার নাম" name="fatherName" required placeholder="বাবার নাম" />
              <FormField label="মায়ের নাম" name="motherName" required placeholder="মায়ের নাম" />
              <FormField label="এনআইডি নম্বর" name="nid" inputMode="numeric" required placeholder="জাতীয় পরিচয়পত্রের নম্বর" />
              <FormField label="ঠিকানা" name="address" placeholder="গ্রাম / পাড়া" />
            </div>
          </div>
        </Step>

        {withNominee ? (
          <Step n="২" title="নমিনির তথ্য">
            <div className="flex flex-wrap gap-6">
              <PhotoPicker name="nomineePhoto" label="নমিনির ছবি" />
              <div className="grid flex-[1_1_420px] content-start gap-x-5 gap-y-4 sm:grid-cols-2">
                <FormField label="নমিনির নাম" name="nomineeName" required placeholder="নমিনির পুরো নাম" />
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="nomineeRelation" className="text-base font-semibold">সম্পর্ক *</Label>
                  <NativeSelect id="nomineeRelation" name="nomineeRelation" required className="h-13 bg-white text-[17px]">
                    {["স্বামী", "স্ত্রী", "ছেলে", "মেয়ে", "বাবা", "মা", "ভাই", "বোন", "অন্যান্য"].map((r) => (
                      <NativeSelectOption key={r} value={r}>{r}</NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
                <FormField label="নমিনির এনআইডি" name="nomineeNid" inputMode="numeric" required placeholder="জাতীয় পরিচয়পত্রের নম্বর" />
                <FormField label="নমিনির মোবাইল" name="nomineePhone" type="tel" inputMode="numeric" placeholder="০১XXXXXXXXX" />
              </div>
            </div>
          </Step>
        ) : null}

        <Step n={withNominee ? "৩" : "২"} title="কীভাবে টাকা জমা রাখবেন?">
          <ChoiceGroup
            name="savingsPlan"
            legend="জমার নিয়ম"
            defaultValue="daily"
            options={[
              { value: "daily", label: "প্রতিদিন" },
              { value: "weekly", label: "প্রতি সপ্তাহে" },
              { value: "monthly", label: "প্রতি মাসে" },
            ]}
          />
          <FormField
            label="প্রতিবার কত টাকা জমা দেবেন?"
            name="savingsAmount"
            inputMode="numeric"
            required
            placeholder="যেমন: ৫০"
            wrapperClassName="max-w-sm"
          />
        </Step>

        <div className="flex justify-end gap-3 pb-2">
          <Button asChild variant="outline" className="h-14 px-6 text-[17px]">
            <Link href="/members">বাতিল</Link>
          </Button>
          <Button type="submit" className="h-14 px-8 text-lg font-bold">সদস্য সংরক্ষণ করুন</Button>
        </div>
      </form>

      <AlertDialog open={confirming} onOpenChange={(o) => !pending && setConfirming(o)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl">নতুন সদস্য যোগ করবেন?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex flex-col gap-2 text-[17px] text-foreground">
                <p>সংরক্ষণ করার আগে আরেকবার মিলিয়ে নিন:</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>নাম, মোবাইল আর এনআইডি নম্বর ঠিক আছে</li>
                  <li>{withNominee ? "সদস্য ও নমিনির ছবি দেওয়া হয়েছে" : "সদস্যের ছবি দেওয়া হয়েছে"}</li>
                  <li>জমার নিয়ম আর টাকার পরিমাণ ঠিক আছে</li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="grid grid-cols-2 gap-2.5">
            <AlertDialogCancel disabled={pending} className="h-13 text-[17px]">ফিরে যান</AlertDialogCancel>
            <Button onClick={save} disabled={pending} className="h-13 text-[17px] font-bold">
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              হ্যাঁ, সংরক্ষণ করুন
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={Boolean(created)} onOpenChange={(o) => !o && setCreated(null)}>
        <DialogContent className="max-w-md gap-4.5">
          <SuccessIcon />
          <DialogTitle className="text-center text-2xl">সদস্য যোগ হয়েছে</DialogTitle>
          <div className="mx-auto flex items-center gap-2.5 rounded-[10px] border-[1.5px] border-primary bg-savings-soft px-4 py-2">
            <span className="text-[15px] text-savings-ink">নতুন সদস্য আইডি</span>
            <strong className="text-2xl tracking-wide text-brand-deep">{created?.code}</strong>
          </div>
          <DialogDescription className="text-center text-base">
            এই আইডি দিয়ে যেকোনো জায়গা থেকে সদস্যকে খোঁজা যাবে।
            {autoApproved ? "" : " ম্যানেজার যাচাই করলে সদস্য সক্রিয় হবে।"}
          </DialogDescription>
          {created ? (
            <>
              <Button asChild className="h-14 text-lg font-bold">
                <Link href={`/members/${created.id}/card`}>
                  <Printer aria-hidden="true" />
                  সদস্য কার্ড প্রিন্ট করুন
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-12 text-[17px]">
                <Link href={`/members/${created.id}`}>সদস্যের প্রোফাইল দেখুন</Link>
              </Button>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
