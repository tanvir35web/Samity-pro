"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { staff } from "@/db/schema";
import { sanitisePermissions } from "@/lib/permissions";
import { ActionError, assertStaff, runAction } from "@/lib/session";
import { savePhoto } from "@/lib/uploads";
import { firstError, nameSchema, nidSchema, optionalText, phoneSchema, pinSchema } from "@/lib/validation";

const base = z.object({
  name: nameSchema,
  phone: phoneSchema,
  fatherName: nameSchema,
  nid: nidSchema,
  district: optionalText,
  upazila: optionalText,
  village: optionalText,
  role: z.enum(["manager", "field"], { error: "পদ বেছে নিন" }),
});

function readPermissions(formData: FormData) {
  return sanitisePermissions(formData.getAll("permissions").map(String));
}

export async function createStaff(formData: FormData) {
  return runAction(async () => {
    await assertStaff("staff");
    const parsed = base.extend({ pin: pinSchema }).safeParse(Object.fromEntries(formData));
    if (!parsed.success) throw new ActionError(firstError(parsed.error));
    const { pin, ...v } = parsed.data;

    const taken = await db.select({ id: staff.id }).from(staff).where(eq(staff.phone, v.phone)).limit(1);
    if (taken.length) throw new ActionError("এই মোবাইল নম্বরে আগেই একজন কর্মী আছেন।");

    await db.transaction(async (tx) => {
      const photoId = await savePhoto(tx, formData.get("photo"), "কর্মীর ছবি");
      await tx.insert(staff).values({
        ...v,
        photoId,
        pinHash: await bcrypt.hash(pin, 12),
        permissions: readPermissions(formData),
      });
    });
    revalidatePath("/staff");
    return { name: v.name };
  });
}

export async function updateStaff(staffId: string, formData: FormData) {
  return runAction(async () => {
    const me = await assertStaff("staff");
    const parsed = base
      .extend({ pin: z.preprocess((v) => (v === "" ? undefined : v), pinSchema.optional()) })
      .safeParse(Object.fromEntries(formData));
    if (!parsed.success) throw new ActionError(firstError(parsed.error));
    const { pin, ...v } = parsed.data;

    const [target] = await db.select().from(staff).where(eq(staff.id, staffId));
    if (!target || target.role === "owner" || target.id === me.id) throw new ActionError("এই কর্মীর তথ্য এখান থেকে বদলানো যাবে না।");
    const taken = await db
      .select({ id: staff.id })
      .from(staff)
      .where(and(eq(staff.phone, v.phone), ne(staff.id, staffId)))
      .limit(1);
    if (taken.length) throw new ActionError("এই মোবাইল নম্বরে আগেই আরেকজন কর্মী আছেন।");

    const active = formData.get("active") === "on";
    await db.transaction(async (tx) => {
      const photoId = await savePhoto(tx, formData.get("photo"), "কর্মীর ছবি");
      await tx
        .update(staff)
        .set({
          ...v,
          ...(photoId ? { photoId } : {}),
          ...(pin ? { pinHash: await bcrypt.hash(pin, 12), failedLogins: 0, lockedUntil: null } : {}),
          permissions: readPermissions(formData),
          active,
        })
        .where(eq(staff.id, staffId));
    });
    revalidatePath("/staff");
    return { name: v.name, active };
  });
}
