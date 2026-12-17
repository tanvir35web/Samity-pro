"use client";

import { useRef, useState, useTransition } from "react";
import { Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { updateOwnerAccount, updateSamitySettings } from "@/app/actions/account";
import { FormField } from "@/components/form-field";
import { PhotoPicker } from "@/components/photo-picker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { bnDigits, toAsciiDigits } from "@/lib/format";

/** Passwords: any letters, digits or symbols, at least 8 characters. */
const PIN_PROPS = {
  type: "password",
  minLength: 8,
  maxLength: 64,
} as const;

export function EditButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button variant="outline" className="h-10 gap-1.5 border-primary bg-field text-primary dark:border-brand-ink/40 dark:bg-field dark:text-brand-ink dark:hover:bg-muted" onClick={onClick} aria-label={label}>
      <Pencil className="size-4" aria-hidden="true" />
      সম্পাদনা
    </Button>
  );
}

function DialogButtons({ pending, onCancel }: { pending: boolean; onCancel: () => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 pt-1">
      <Button type="button" variant="outline" disabled={pending} className="h-13 text-[17px]" onClick={onCancel}>বাতিল</Button>
      <Button type="submit" disabled={pending} className="h-13 text-[17px] font-bold">
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        সংরক্ষণ করুন
      </Button>
    </div>
  );
}

/** Edit button and modal for the owner's own photo, name, mobile number and PIN. */
export function OwnerEditDialog({ name, phone, photoId }: { name: string; phone: string; photoId: string | null }) {
  const form = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [newPhone, setNewPhone] = useState(phone);
  const [newPin, setNewPin] = useState("");
  const [pending, start] = useTransition();
  const phoneChanged = toAsciiDigits(newPhone).replace(/[\s-]/g, "") !== phone;
  const needsCurrentPin = phoneChanged || newPin !== "";

  const openDialog = () => {
    setNewPhone(phone);
    setNewPin("");
    setOpen(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.current?.reportValidity()) return;
    const data = new FormData(form.current);
    start(async () => {
      const res = await updateOwnerAccount(data);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      const { phoneChanged: p, pinChanged: n } = res.data;
      toast.success(
        p && n
          ? "তথ্য বদলানো হয়েছে। এখন থেকে নতুন মোবাইল নম্বর আর নতুন পাসওয়ার্ড দিয়ে লগইন করবেন।"
          : p
            ? "তথ্য বদলানো হয়েছে। এখন থেকে নতুন মোবাইল নম্বর দিয়ে লগইন করবেন।"
            : n
              ? "তথ্য বদলানো হয়েছে। পরের বার নতুন পাসওয়ার্ড দিয়ে লগইন করবেন।"
              : "তথ্য বদলানো হয়েছে",
      );
      setOpen(false);
    });
  };

  return (
    <>
      <EditButton onClick={openDialog} label="নিজের তথ্য সম্পাদনা করুন" />
      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent className="max-h-[92svh] max-w-[560px] gap-4 overflow-y-auto sm:max-w-[560px]">
          <DialogTitle className="text-2xl">নিজের তথ্য বদলান</DialogTitle>
          <DialogDescription className="text-[15px]">যা বদলাতে চান শুধু সেটুকু বদলান। পাসওয়ার্ড না বদলাতে চাইলে পাসওয়ার্ডের ঘর খালি রাখুন।</DialogDescription>
          {/* Remount each time the dialog opens so the form starts from the saved values. */}
          {open ? (
            <form ref={form} className="flex flex-col gap-4" onSubmit={save}>
              <div className="flex flex-wrap items-start gap-5">
                <PhotoPicker name="photo" label="মালিকের ছবি" initialUrl={photoId ? `/api/files/${photoId}` : null} />
                <div className="flex flex-[1_1_240px] flex-col gap-3.5">
                  <FormField label="নাম" name="name" required minLength={2} maxLength={80} defaultValue={name} placeholder="আপনার পুরো নাম" />
                  <FormField
                    label="মোবাইল নম্বর (লগইনের জন্য)"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="০১XXXXXXXXX"
                  />
                </div>
              </div>

              <fieldset className="flex flex-col gap-3 rounded-xl bg-muted p-4">
                <legend className="sr-only">পাসওয়ার্ড বদলান</legend>
                <strong className="text-base">পাসওয়ার্ড বদলান (চাইলে)</strong>
                <span className="-mt-2 text-sm text-muted-foreground">কমপক্ষে ৮ অক্ষর। অক্ষর, সংখ্যা, চিহ্ন সবই দেওয়া যাবে।</span>
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="নতুন পাসওয়ার্ড" name="newPin" autoComplete="new-password" value={newPin} onChange={(e) => setNewPin(e.target.value)} {...PIN_PROPS} />
                  <FormField label="নতুন পাসওয়ার্ড আবার লিখুন" name="confirmPin" autoComplete="new-password" required={newPin !== ""} {...PIN_PROPS} />
                </div>
              </fieldset>

              {needsCurrentPin ? (
                <FormField
                  label="বর্তমান পাসওয়ার্ড"
                  name="currentPin"
                  autoComplete="current-password"
                  required
                  hint={
                    phoneChanged
                      ? `নম্বর বদলাতে বর্তমান পাসওয়ার্ড লাগবে। পরের বার থেকে ${bnDigits(phone)} নয়, নতুন নম্বর দিয়ে লগইন করবেন।`
                      : "পাসওয়ার্ড বদলাতে বর্তমান পাসওয়ার্ড লাগবে।"
                  }
                  wrapperClassName="sm:max-w-xs"
                  {...PIN_PROPS}
                />
              ) : null}

              <DialogButtons pending={pending} onCancel={() => setOpen(false)} />
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Edit button and modal for the samity's name, logo, address and office phone. */
export function SamityEditDialog({
  saved,
  defaults,
}: {
  saved: { name: string; address: string; phone: string; logoId: string | null };
  defaults: { name: string; address: string; phone: string };
}) {
  const form = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.current?.reportValidity()) return;
    const data = new FormData(form.current);
    start(async () => {
      const res = await updateSamitySettings(data);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("সমিতির তথ্য সংরক্ষণ হয়েছে। সব পেজ, কার্ড আর রসিদে এখন এগুলো দেখাবে।");
      setOpen(false);
    });
  };

  return (
    <>
      <EditButton onClick={() => setOpen(true)} label="সমিতির তথ্য সম্পাদনা করুন" />
      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent className="max-h-[92svh] max-w-[560px] gap-4 overflow-y-auto sm:max-w-[560px]">
          <DialogTitle className="text-2xl">সমিতির তথ্য বদলান</DialogTitle>
          <DialogDescription className="text-[15px]">নাম আর লোগো সব পেজের উপরে, লগইন পেজে, সদস্য কার্ড আর রসিদে দেখাবে। ঠিকানা আর অফিসের ফোন কার্ড ও রসিদে ছাপা হবে।</DialogDescription>
          {open ? (
            <form ref={form} className="flex flex-col gap-4" onSubmit={save}>
              <div className="flex flex-wrap items-start gap-5">
                <div className="flex flex-col items-center gap-2">
                  <PhotoPicker name="logo" label="লোগো" camera={false} buttonLabel="লোগো বেছে নিন" initialUrl={saved.logoId ? `/api/logo/${saved.logoId}` : null} />
                  {saved.logoId ? (
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="removeLogo" className="size-4.5 accent-primary" />
                      আগের লোগো সরিয়ে দিন
                    </label>
                  ) : null}
                </div>
                <div className="flex flex-[1_1_240px] flex-col gap-3.5">
                  <FormField label="সমিতির নাম" name="name" maxLength={80} defaultValue={saved.name} placeholder={defaults.name} />
                  <FormField label="অফিসের ফোন নম্বর" name="phone" maxLength={40} defaultValue={saved.phone} placeholder={defaults.phone} />
                </div>
              </div>
              <FormField label="সমিতির ঠিকানা" name="address" maxLength={160} defaultValue={saved.address} placeholder={defaults.address} />
              <p className="text-sm text-muted-foreground">কোনো ঘর খালি রাখলে ঘরের ভেতরের হালকা লেখাটা দেখাবে। লোগো JPG, PNG বা WebP, ২ মেগাবাইটের মধ্যে, বর্গাকার হলে সবচেয়ে ভালো দেখায়।</p>
              <DialogButtons pending={pending} onCancel={() => setOpen(false)} />
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
