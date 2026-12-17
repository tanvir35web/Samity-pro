"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { members } from "@/db/schema";
import { nomineeEnabled } from "@/lib/features";
import { nextMemberCode } from "@/lib/ids";
import { assertStaff, runAction, ActionError } from "@/lib/session";
import { savePhoto } from "@/lib/uploads";
import { amountSchema, firstError, nameSchema, nidSchema, optionalPhoneSchema, optionalText, phoneSchema } from "@/lib/validation";

const memberSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
  fatherName: nameSchema,
  motherName: nameSchema,
  nid: nidSchema,
  address: optionalText,
  savingsPlan: z.enum(["daily", "weekly", "monthly"], { error: "জমার নিয়ম বেছে নিন" }),
  savingsAmount: amountSchema,
});

/** Only asked for when NOMINEE_REQUIRED=true. */
const nomineeSchema = z.object({
  nomineeName: nameSchema,
  nomineeRelation: z.string().trim().min(1, "সম্পর্ক বেছে নিন").max(30),
  nomineeNid: nidSchema,
  nomineePhone: optionalPhoneSchema,
});

export async function createMember(formData: FormData) {
  return runAction(async () => {
    const me = await assertStaff("newMember");
    const withNominee = nomineeEnabled();
    const input = Object.fromEntries(formData);
    const parsed = memberSchema.safeParse(input);
    if (!parsed.success) throw new ActionError(firstError(parsed.error));
    const v = parsed.data;
    let nominee: z.infer<typeof nomineeSchema> | null = null;
    if (withNominee) {
      const n = nomineeSchema.safeParse(input);
      if (!n.success) throw new ActionError(firstError(n.error));
      nominee = n.data;
    }

    const duplicate = await db.select({ code: members.code }).from(members).where(eq(members.nid, v.nid)).limit(1);
    if (duplicate.length) throw new ActionError(`এই এনআইডি দিয়ে আগেই সদস্য আছে (${duplicate[0].code})।`);

    const created = await db.transaction(async (tx) => {
      const photoId = await savePhoto(tx, formData.get("photo"), "সদস্যের ছবি");
      const nomineePhotoId = withNominee ? await savePhoto(tx, formData.get("nomineePhoto"), "নমিনির ছবি") : null;
      const code = await nextMemberCode(tx);
      // Owner and managers who can approve add members as active straight away.
      const approved = me.can("approvals");
      const [row] = await tx
        .insert(members)
        .values({
          ...v,
          ...(nominee ?? {}),
          code,
          photoId,
          nomineePhotoId,
          status: approved ? "active" : "pending",
          fieldWorkerId: me.role === "field" ? me.id : null,
          createdById: me.id,
          approvedById: approved ? me.id : null,
        })
        .returning({ id: members.id, code: members.code, status: members.status });
      return row;
    });
    revalidatePath("/members");
    revalidatePath("/");
    return created;
  });
}

export async function approveMember(memberId: number) {
  return runAction(async () => {
    const me = await assertStaff("approvals");
    const updated = await db
      .update(members)
      .set({ status: "active", approvedById: me.id })
      .where(and(eq(members.id, memberId), eq(members.status, "pending")))
      .returning({ id: members.id });
    if (!updated.length) throw new ActionError("সদস্যটি আগেই অনুমোদিত বা পাওয়া যায়নি।");
    revalidatePath(`/members/${memberId}`);
    revalidatePath("/members");
    revalidatePath("/");
    return null;
  });
}
