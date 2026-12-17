import { eq } from "drizzle-orm";
import { MapPin, Phone } from "lucide-react";
import { db } from "@/db";
import { staff } from "@/db/schema";
import { SamityLogo } from "@/components/brand";
import { PageHeader } from "@/components/page-header";
import { PersonPhoto } from "@/components/person-photo";
import { bnDate, bnDigits, maskNid } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/permissions";
import { getSamitySettings, getSavedSamitySettings, samityDefaults } from "@/lib/samity-settings";
import { requireStaff } from "@/lib/session";
import { OwnerEditDialog, SamityEditDialog } from "./profile-forms";

export const metadata = { title: "আমার প্রোফাইল" };

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 border-b border-dashed py-2.5 last:border-none">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}

export default async function ProfilePage() {
  const me = await requireStaff();
  const [row] = await db.select().from(staff).where(eq(staff.id, me.id)).limit(1);
  const isOwner = me.role === "owner";
  const address = [row.village, row.upazila, row.district].filter(Boolean).join(", ");
  const samity = await getSamitySettings();

  return (
    <>
      <PageHeader title="আমার প্রোফাইল" />

      <div className="grid max-w-5xl items-start gap-5 lg:grid-cols-2">
        {/* Own account */}
        <section className="overflow-hidden rounded-2xl border bg-card">
          <div className="relative h-20 bg-linear-to-r from-brand-deep to-primary">
            {isOwner ? (
              <div className="absolute top-3 right-3">
                <OwnerEditDialog key={`${row.name}:${row.phone}:${row.photoId}`} name={row.name} phone={row.phone} photoId={row.photoId} />
              </div>
            ) : null}
          </div>
          <div className="flex flex-col items-center gap-1 px-5.5 pb-5.5 text-center">
            <PersonPhoto
              photoId={row.photoId}
              name={row.name}
              className="relative z-10 -mt-12 size-24 border-4 border-card text-3xl shadow-md"
              tint={isOwner ? "bg-brand-gold text-brand-deep" : "bg-[#cfe3d6] text-brand-deep"}
            />
            <strong className="mt-1.5 text-2xl">{row.name}</strong>
            <span className={isOwner ? "rounded-md bg-[#fbefc9] px-3 py-0.5 text-sm font-semibold text-loan-ink" : "rounded-md bg-savings-soft px-3 py-0.5 text-sm font-semibold text-savings-ink"}>
              {ROLE_LABELS[row.role]}
            </span>
            <dl className="mt-3 w-full text-left text-[16px]">
              <Row label="মোবাইল নম্বর" value={bnDigits(row.phone)} />
              {row.fatherName ? <Row label="বাবার নাম" value={row.fatherName} /> : null}
              {row.nid ? <Row label="এনআইডি" value={maskNid(row.nid)} /> : null}
              {address ? <Row label="ঠিকানা" value={address} /> : null}
              <Row label="অ্যাকাউন্ট খোলা হয়েছে" value={bnDate(row.createdAt)} />
              <Row label="পাসওয়ার্ড" value="••••••••" />
            </dl>
            {!isOwner ? (
              <p className="mt-2 text-[15px] text-muted-foreground">নাম, মোবাইল নম্বর বা পাসওয়ার্ড বদলাতে হলে সমিতির মালিকের সাথে যোগাযোগ করুন।</p>
            ) : null}
          </div>
        </section>

        {/* Samity details */}
        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[22px] font-bold">সমিতির তথ্য</h2>
              <p className="text-[15px] text-muted-foreground">সব পেজ, সদস্য কার্ড আর রসিদে এগুলো দেখায়</p>
            </div>
            {isOwner ? (
              <SamityEditDialog saved={await getSavedSamitySettings()} defaults={samityDefaults()} />
            ) : null}
          </div>
          <div className="flex items-center gap-4 rounded-xl bg-muted p-4">
            <SamityLogo logoId={samity.logoId} name={samity.name} className="size-16" />
            <strong className="text-xl text-brand-deep">{samity.name}</strong>
          </div>
          <dl className="flex flex-col gap-3 text-[16px]">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <dt className="text-sm text-muted-foreground">ঠিকানা</dt>
                <dd className="font-semibold">{samity.address}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <dt className="text-sm text-muted-foreground">অফিসের ফোন</dt>
                <dd className="font-semibold">{bnDigits(samity.phone)}</dd>
              </div>
            </div>
          </dl>
        </section>
      </div>
    </>
  );
}
