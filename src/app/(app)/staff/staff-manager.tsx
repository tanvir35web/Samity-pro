"use client";

import { useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createStaff, updateStaff } from "@/app/actions/staff";
import { FormField } from "@/components/form-field";
import { PersonPhoto } from "@/components/person-photo";
import { PhotoPicker } from "@/components/photo-picker";
import { SuccessIcon } from "@/components/success-icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PERMISSIONS, ROLE_DEFAULTS, ROLE_LABELS, type Role } from "@/lib/permissions";
import { bn, bnDigits } from "@/lib/format";
import { cn } from "@/lib/utils";
import Link from "next/link";

type Person = {
  id: string;
  name: string;
  phone: string;
  role: Role;
  permissions: string[];
  active: boolean;
  fatherName: string | null;
  nid: string | null;
  district: string | null;
  upazila: string | null;
  village: string | null;
  photoId: string | null;
};

const ROLE_STYLE: Record<Role, { chip: string; tint: string }> = {
  owner: { chip: "bg-loan-soft text-loan-ink", tint: "bg-brand-gold text-brand-deep" },
  manager: { chip: "bg-info-soft text-info-ink", tint: "bg-tint-blue text-brand-ink" },
  field: { chip: "bg-savings-soft text-savings-ink", tint: "bg-tint-green text-brand-ink" },
};

type Step = "form" | "confirm" | "done";

export function StaffManager({ meId, people, header }: { meId: string; people: Person[]; header: React.ReactNode }) {
  const form = useRef<HTMLFormElement>(null);
  const [editing, setEditing] = useState<Person | null>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("form");
  const [role, setRole] = useState<"manager" | "field">("field");
  const [perms, setPerms] = useState<string[]>(ROLE_DEFAULTS.field);
  const [active, setActive] = useState(true);
  const [summary, setSummary] = useState<Record<string, string>>({});
  const [doneText, setDoneText] = useState("");
  const [pending, start] = useTransition();
  // FormData is captured at the confirm step, because the form is hidden afterwards.
  const captured = useRef<FormData | null>(null);

  const openNew = () => {
    setEditing(null);
    setRole("field");
    setPerms([...ROLE_DEFAULTS.field]);
    setActive(true);
    setStep("form");
    setOpen(true);
  };
  const openEdit = (p: Person) => {
    setEditing(p);
    setRole(p.role === "manager" ? "manager" : "field");
    setPerms(p.permissions);
    setActive(p.active);
    setStep("form");
    setOpen(true);
  };

  const toConfirm = () => {
    if (!form.current?.reportValidity()) return;
    const data = new FormData(form.current);
    captured.current = data;
    const get = (k: string) => String(data.get(k) ?? "").trim();
    setSummary({
      নাম: get("name"),
      মোবাইল: bnDigits(get("phone")),
      "বাবার নাম": get("fatherName"),
      এনআইডি: bnDigits(get("nid")),
      ঠিকানা: [get("village"), get("upazila"), get("district")].filter(Boolean).join(", ") || "[দেওয়া হয়নি]",
      পদ: ROLE_LABELS[role],
      ...(editing ? { অ্যাকাউন্ট: active ? "চালু" : "বন্ধ" } : {}),
    });
    setStep("confirm");
  };

  const save = () => {
    const data = captured.current;
    if (!data) return;
    start(async () => {
      const res = editing ? await updateStaff(editing.id, data) : await createStaff(data);
      if (!res.ok) {
        toast.error(res.error);
        setStep("form");
        return;
      }
      setDoneText(
        editing
          ? active
            ? "নতুন অনুমতি এখনই কাজ করবে"
            : `${res.data.name} আর লগইন করতে পারবেন না`
          : `${res.data.name} এখন মোবাইল নম্বর আর পাসওয়ার্ড দিয়ে লগইন করতে পারবেন`,
      );
      setStep("done");
    });
  };

  const permLabels = PERMISSIONS.filter((p) => perms.includes(p.key)).map((p) => p.label);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        {header}
        <Button className="h-12 px-5 text-base" onClick={openNew}>+ নতুন কর্মী</Button>
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-card px-5 py-2.5">
        <table className="w-full min-w-[760px] text-left text-base">
          <thead>
            <tr className="border-b text-[15px] text-muted-foreground">
              <th scope="col" className="w-[34%] px-1.5 py-3.5 font-semibold">কর্মী</th>
              <th scope="col" className="w-[14%] px-1.5 py-3.5 font-semibold">পদ</th>
              <th scope="col" className="w-[22%] px-1.5 py-3.5 font-semibold">অনুমতি</th>
              <th scope="col" className="w-[12%] px-1.5 py-3.5 font-semibold">অবস্থা</th>
              <th scope="col" className="w-[18%] px-1.5 py-3.5"><span className="sr-only">বদলান</span></th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id} className="border-b last:border-none">
                <td className="px-1.5 py-3.5">
                  <div className="flex items-center gap-3">
                    <PersonPhoto photoId={p.photoId} name={p.name} className="size-11.5" tint={ROLE_STYLE[p.role].tint} />
                    <div className="flex flex-col leading-snug">
                      <strong className="text-[17px] font-semibold">{p.name}</strong>
                      <span className="text-sm text-muted-foreground">{bnDigits(p.phone)}{p.village ? ` · ${p.village}` : ""}</span>
                    </div>
                  </div>
                </td>
                <td className="px-1.5 py-3.5"><span className={cn("rounded-md px-3 py-1 text-sm font-semibold", ROLE_STYLE[p.role].chip)}>{ROLE_LABELS[p.role]}</span></td>
                <td className="px-1.5 py-3.5 text-ink-soft">{p.role === "owner" ? "সব কিছু" : `${bn(p.permissions.length)}টি পেজ ও কাজ`}</td>
                <td className={cn("px-1.5 py-3.5 font-semibold", p.active ? "text-primary" : "text-out-ink")}>{p.active ? "সক্রিয়" : "বন্ধ"}</td>
                <td className="px-1.5 py-3.5 text-right">
                  {p.role !== "owner" && p.id !== meId ? (
                    <Button variant="outline" className="h-10.5 border-primary text-primary dark:border-brand-ink/40 dark:text-brand-ink" onClick={() => openEdit(p)}>অনুমতি বদলান</Button>
                  ) : p.role === "owner" && p.id === meId ? (
                    <Button asChild variant="outline" className="h-10.5 border-primary text-primary dark:border-brand-ink/40 dark:text-brand-ink">
                      <Link href="/profile">নিজের তথ্য বদলান</Link>
                    </Button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent className="flex max-h-[92svh] max-w-[680px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[680px]">
          {/* The form stays mounted (hidden) during confirm so its values survive going back. */}
          <form ref={form} className={cn("flex min-h-0 flex-1 flex-col", step !== "form" && "hidden")} onSubmit={(e) => { e.preventDefault(); toConfirm(); }}>
            <div className="shrink-0 border-b px-6 pt-6 pr-12 pb-4">
              <DialogTitle className="text-2xl">{editing ? "অনুমতি বদলান" : "নতুন কর্মী খুলুন"}</DialogTitle>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto overscroll-contain px-6 py-5">
            <div key={editing?.id ?? "new"} className="flex flex-col gap-4.5">
              <div className="flex flex-wrap items-start gap-5">
                <PhotoPicker name="photo" label="কর্মীর ছবি" initialUrl={editing?.photoId ? `/api/files/${editing.photoId}` : null} />
                <div className="grid flex-[1_1_340px] gap-3.5 sm:grid-cols-2">
                  <FormField label="নাম" name="name" required defaultValue={editing?.name} placeholder="কর্মীর পুরো নাম" />
                  <FormField label="মোবাইল নম্বর" name="phone" type="tel" inputMode="numeric" required defaultValue={editing?.phone} placeholder="০১XXXXXXXXX" />
                  <FormField label="বাবার নাম" name="fatherName" required defaultValue={editing?.fatherName ?? ""} placeholder="বাবার পুরো নাম" />
                  <FormField label="এনআইডি নম্বর" name="nid" inputMode="numeric" required defaultValue={editing?.nid ?? ""} placeholder="জাতীয় পরিচয়পত্রের নম্বর" />
                </div>
              </div>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-base font-semibold">ঠিকানা</legend>
                <div className="grid gap-3.5 sm:grid-cols-3">
                  <FormField label="জেলা" name="district" defaultValue={editing?.district ?? ""} placeholder="যেমন: বগুড়া" />
                  <FormField label="উপজেলা" name="upazila" defaultValue={editing?.upazila ?? ""} placeholder="উপজেলার নাম" />
                  <FormField label="গ্রাম / পাড়া" name="village" defaultValue={editing?.village ?? ""} placeholder="গ্রামের নাম" />
                </div>
              </fieldset>
              <FormField
                label={editing ? "নতুন পাসওয়ার্ড (বদলাতে চাইলে)" : "লগইনের পাসওয়ার্ড"}
                name="pin"
                type="password"
                minLength={8}
                maxLength={64}
                required={!editing}
                autoComplete="new-password"
                placeholder="কমপক্ষে ৮ অক্ষর"
                hint="অক্ষর, সংখ্যা, চিহ্ন সবই দেওয়া যাবে। কর্মীকে পাসওয়ার্ডটা জানিয়ে দিন।"
                wrapperClassName="max-w-xs"
              />
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-base font-semibold">পদ</legend>
              <input type="hidden" name="role" value={role} />
              <div className="grid grid-cols-2 gap-2.5">
                {(["manager", "field"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={role === r}
                    onClick={() => { setRole(r); setPerms([...ROLE_DEFAULTS[r]]); }}
                    className={cn(
                      "h-13 rounded-xl border text-[17px] font-semibold",
                      role === r ? "border-2 border-primary bg-savings-soft text-savings-ink" : "border-input bg-field",
                    )}
                  >
                    {ROLE_LABELS[r]}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-2 text-base font-semibold">কী কী দেখতে ও করতে পারবেন</legend>
              <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                {PERMISSIONS.map((p) => (
                  <label key={p.key} className="flex min-h-11 items-center gap-2.5 text-base">
                    <input
                      type="checkbox"
                      name="permissions"
                      value={p.key}
                      checked={perms.includes(p.key)}
                      onChange={(e) => setPerms(e.target.checked ? [...perms, p.key] : perms.filter((k) => k !== p.key))}
                      className="size-5.5 accent-primary"
                    />
                    {p.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {editing ? (
              <label className="flex items-center gap-2.5 rounded-[10px] bg-muted px-3.5 py-3 font-semibold">
                <input type="checkbox" name="active" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-5.5 accent-primary" />
                অ্যাকাউন্ট চালু রাখুন (টিক তুলে দিলে আর লগইন করতে পারবেন না)
              </label>
            ) : (
              <input type="hidden" name="active" value="on" />
            )}
            </div>

            <div className="grid shrink-0 grid-cols-2 gap-2.5 border-t px-6 py-4">
              <Button type="button" variant="outline" className="h-13 text-[17px]" onClick={() => setOpen(false)}>বাতিল</Button>
              <Button type="submit" className="h-13 text-[17px] font-bold">পরের ধাপ</Button>
            </div>
          </form>

          {step === "confirm" ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="shrink-0 border-b px-6 pt-6 pr-12 pb-4">
                <DialogTitle className="text-2xl">{editing ? "অনুমতি বদলানো নিশ্চিত করুন" : "নতুন কর্মী খোলা নিশ্চিত করুন"}</DialogTitle>
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto overscroll-contain px-6 py-5">
              <dl className="flex flex-col gap-2 text-[17px]">
                {Object.entries(summary).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>
                ))}
              </dl>
              <div className="flex flex-col gap-1.5 rounded-xl bg-savings-soft p-3.5">
                <strong>দেখতে ও করতে পারবেন:</strong>
                <span className="text-ink-soft">{permLabels.length ? permLabels.join(", ") : "কিছুই না"}</span>
              </div>
              </div>
              <div className="grid shrink-0 grid-cols-2 gap-2.5 border-t px-6 py-4">
                <Button variant="outline" disabled={pending} className="h-13 text-[17px]" onClick={() => setStep("form")}>ফিরে যান</Button>
                <Button disabled={pending} className="h-13 text-[17px] font-bold" onClick={save}>
                  {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                  হ্যাঁ, সংরক্ষণ করুন
                </Button>
              </div>
            </div>
          ) : null}

          {step === "done" ? (
            <div className="flex flex-col gap-4 overflow-y-auto p-6 text-center">
              <SuccessIcon />
              <DialogTitle className="text-2xl">{editing ? "অনুমতি বদলানো হয়েছে" : "নতুন কর্মী খোলা হয়েছে"}</DialogTitle>
              <DialogDescription className="text-[17px]">{doneText}</DialogDescription>
              <Button className="h-13 text-[17px] font-bold" onClick={() => setOpen(false)}>ঠিক আছে</Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
