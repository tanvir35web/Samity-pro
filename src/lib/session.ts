import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { staff } from "@/db/schema";
import { hasCapability, type Capability, type Role } from "./permissions";

export type CurrentStaff = {
  id: string;
  name: string;
  phone: string;
  role: Role;
  permissions: string[];
  photoId: string | null;
  can: (cap: Capability) => boolean;
};

/**
 * Loads the signed-in staff member fresh from the database on every request,
 * so permission changes and deactivation take effect immediately.
 */
export const getCurrentStaff = cache(async (): Promise<CurrentStaff | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  const [row] = await db.select().from(staff).where(eq(staff.id, id)).limit(1);
  if (!row || !row.active) return null;
  const user = { role: row.role, permissions: row.permissions };
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    role: row.role,
    permissions: row.permissions,
    photoId: row.photoId,
    can: (cap) => hasCapability(user, cap),
  };
});

/** For pages: redirects when signed out or missing the capability. */
export async function requireStaff(cap?: Capability): Promise<CurrentStaff> {
  const me = await getCurrentStaff();
  if (!me) redirect("/login");
  if (cap && !me.can(cap)) redirect("/no-access");
  return me;
}

/** For server actions: throws instead of redirecting. */
export async function assertStaff(cap?: Capability): Promise<CurrentStaff> {
  const me = await getCurrentStaff();
  if (!me) throw new ActionError("আপনার লগইনের মেয়াদ শেষ। আবার লগইন করুন।");
  if (cap && !me.can(cap)) throw new ActionError("এই কাজের অনুমতি আপনার নেই।");
  return me;
}

/** Where to send someone after login, based on what they may see. */
export function homePathFor(me: CurrentStaff): string {
  if (me.can("dashboard")) return "/";
  if (me.can("savings")) return "/savings";
  if (me.can("installments")) return "/loans";
  if (me.can("members")) return "/members";
  return "/no-access";
}

/** An error whose message is safe to show to the user. */
export class ActionError extends Error {}

/** Runs an action body and turns errors into a result the form can show. */
export async function runAction<T>(fn: () => Promise<T>): Promise<
  { ok: true; data: T } | { ok: false; error: string }
> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।" };
  }
}
