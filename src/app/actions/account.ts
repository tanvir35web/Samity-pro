"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { appSettings, staff } from "@/db/schema";
import { SAMITY_KEYS, getSavedSamitySettings } from "@/lib/samity-settings";
import { ActionError, assertStaff, runAction, type CurrentStaff } from "@/lib/session";
import { savePhoto } from "@/lib/uploads";
import { firstError, nameSchema, phoneSchema, pinSchema } from "@/lib/validation";

/** Everything on the profile page that changes data is for the owner only. */
async function assertOwner(): Promise<CurrentStaff> {
  const me = await assertStaff();
  if (me.role !== "owner") throw new ActionError("শুধু মালিক এই তথ্য বদলাতে পারবেন।");
  return me;
}

const optionalPin = z.preprocess((v) => (typeof v === "string" && v.trim() !== "" ? v : undefined), pinSchema.optional());

/**
 * The owner changes their own name, photo, mobile number and PIN in one save.
 * Changing the mobile number (the login) or the PIN needs the current PIN.
 * Managers and field workers cannot; the owner resets theirs from the staff screen.
 */
export async function updateOwnerAccount(formData: FormData) {
  return runAction(async () => {
    const me = await assertOwner();
    const parsed = z
      .object({ name: nameSchema, phone: phoneSchema, newPin: optionalPin, confirmPin: optionalPin })
      .safeParse({
        name: formData.get("name"),
        phone: formData.get("phone"),
        newPin: formData.get("newPin") ?? "",
        confirmPin: formData.get("confirmPin") ?? "",
      });
    if (!parsed.success) throw new ActionError(firstError(parsed.error));
    const { name, phone, newPin, confirmPin } = parsed.data;

    const phoneChanged = phone !== me.phone;
    const pinChanged = Boolean(newPin || confirmPin);
    if (pinChanged && newPin !== confirmPin) throw new ActionError("নতুন পাসওয়ার্ড দুইবার একই রকম লিখুন।");

    if (phoneChanged || pinChanged) {
      const current = pinSchema.safeParse(formData.get("currentPin") ?? "");
      if (!current.success) throw new ActionError("মোবাইল নম্বর বা পাসওয়ার্ড বদলাতে আপনার বর্তমান পাসওয়ার্ড দিন।");
      const [row] = await db.select({ pinHash: staff.pinHash }).from(staff).where(eq(staff.id, me.id));
      if (!row || !(await bcrypt.compare(current.data, row.pinHash))) throw new ActionError("বর্তমান পাসওয়ার্ড ঠিক হয়নি।");
      if (pinChanged && newPin === current.data) throw new ActionError("নতুন পাসওয়ার্ড বর্তমান পাসওয়ার্ড থেকে আলাদা হতে হবে।");
    }
    if (phoneChanged) {
      const taken = await db
        .select({ id: staff.id })
        .from(staff)
        .where(and(eq(staff.phone, phone), ne(staff.id, me.id)))
        .limit(1);
      if (taken.length) throw new ActionError("এই মোবাইল নম্বরে আগেই আরেকজন কর্মী আছেন।");
    }

    await db.transaction(async (tx) => {
      const photoId = await savePhoto(tx, formData.get("photo"), "মালিকের ছবি");
      await tx
        .update(staff)
        .set({
          name,
          phone,
          ...(photoId ? { photoId } : {}),
          ...(pinChanged && newPin ? { pinHash: await bcrypt.hash(newPin, 12), failedLogins: 0, lockedUntil: null } : {}),
        })
        .where(and(eq(staff.id, me.id), eq(staff.role, "owner")));
    });
    // The name and photo appear in the app shell on every signed-in page.
    revalidatePath("/(app)", "layout");
    return { phoneChanged, pinChanged };
  });
}

const text = (max: number) =>
  z.preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string().max(max, "লেখা অনেক বড় হয়ে গেছে"));

/**
 * The owner sets the samity's name, logo, address and office phone.
 * The name and logo show across the site; all four are printed on cards and receipts.
 */
export async function updateSamitySettings(formData: FormData) {
  return runAction(async () => {
    const me = await assertOwner();
    const parsed = z
      .object({ name: text(80), address: text(160), phone: text(40) })
      .safeParse({ name: formData.get("name"), address: formData.get("address"), phone: formData.get("phone") });
    if (!parsed.success) throw new ActionError(firstError(parsed.error));
    const v = parsed.data;
    const current = await getSavedSamitySettings();

    await db.transaction(async (tx) => {
      const newLogo = await savePhoto(tx, formData.get("logo"), "লোগো");
      const logoId = newLogo ?? (formData.get("removeLogo") === "on" ? "" : (current.logoId ?? ""));
      const values: [string, string][] = [
        [SAMITY_KEYS.name, v.name],
        [SAMITY_KEYS.address, v.address],
        [SAMITY_KEYS.phone, v.phone],
        [SAMITY_KEYS.logoId, logoId],
      ];
      for (const [key, value] of values) {
        await tx
          .insert(appSettings)
          .values({ key, value, updatedById: me.id })
          .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedById: me.id, updatedAt: sql`now()` } });
      }
    });
    // The name and logo appear on every page, including the login page and the tab title.
    revalidatePath("/", "layout");
    return { ok: true };
  });
}
