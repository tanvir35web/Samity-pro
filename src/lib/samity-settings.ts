import "server-only";
import { cache } from "react";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { appSettings } from "@/db/schema";
import { APP_NAME } from "@/components/brand";

/**
 * The samity's own details, set by the owner on the profile page.
 * The name and logo appear across the site and on cards and receipts;
 * the address and office phone are printed on cards and receipts.
 */
export const SAMITY_KEYS = {
  name: "samity.name",
  address: "samity.address",
  phone: "samity.phone",
  logoId: "samity.logoId",
} as const;

export type SamitySettings = { name: string; address: string; phone: string; logoId: string | null };

/** Saved values only, for the edit form. Empty strings when not set yet. */
export const getSavedSamitySettings = cache(async () => {
  const rows = await db.select().from(appSettings).where(inArray(appSettings.key, Object.values(SAMITY_KEYS)));
  const get = (k: string) => rows.find((r) => r.key === k)?.value ?? "";
  return {
    name: get(SAMITY_KEYS.name),
    address: get(SAMITY_KEYS.address),
    phone: get(SAMITY_KEYS.phone),
    logoId: get(SAMITY_KEYS.logoId) || null,
  };
});

/** Fallbacks shown when a value has not been saved yet. */
export function samityDefaults() {
  return {
    name: APP_NAME,
    address: process.env.SAMITY_ADDRESS || "[সমিতির ঠিকানা]",
    phone: process.env.SAMITY_PHONE || "[অফিসের নম্বর]",
  };
}

/** Values to show and print: saved settings, else the old environment variables, else a placeholder. */
export const getSamitySettings = cache(async (): Promise<SamitySettings> => {
  const saved = await getSavedSamitySettings();
  const d = samityDefaults();
  return {
    name: saved.name || d.name,
    address: saved.address || d.address,
    phone: saved.phone || d.phone,
    logoId: saved.logoId,
  };
});
