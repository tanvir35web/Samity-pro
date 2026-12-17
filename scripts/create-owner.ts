/**
 * Creates the single owner (super admin) account from environment variables:
 *   OWNER_NAME, OWNER_PHONE, OWNER_PIN (the login password: at least 8 characters, any letters, digits or symbols)
 * Run once after migrating: npm run db:owner
 */
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { normalisePassword, passwordTooLong } from "../src/lib/validation";
import { db, pool, schema } from "./db";

async function main() {
  const name = process.env.OWNER_NAME?.trim();
  const phone = process.env.OWNER_PHONE?.replace(/\D/g, "");
  const raw = process.env.OWNER_PIN;
  const pin = raw ? normalisePassword(raw) : undefined;
  if (!name || !phone || !pin) throw new Error("Set OWNER_NAME, OWNER_PHONE and OWNER_PIN first.");
  if (!/^01\d{9}$/.test(phone)) throw new Error("OWNER_PHONE must be an 11-digit Bangladeshi mobile number.");
  if (pin.length < 8) throw new Error("OWNER_PIN must be at least 8 characters.");
  if (pin !== pin.trim()) throw new Error("OWNER_PIN must not start or end with a space.");
  if (passwordTooLong(pin)) throw new Error("OWNER_PIN is too long (at most 72 bytes).");

  const existing = await db.select().from(schema.staff).where(eq(schema.staff.role, "owner"));
  if (existing.length > 0) {
    console.log(`An owner already exists (${existing[0].name}). Nothing changed.`);
    return;
  }
  await db.insert(schema.staff).values({
    name,
    phone,
    pinHash: await bcrypt.hash(pin, 12),
    role: "owner",
    permissions: [],
  });
  console.log(`Owner account created for ${name} (${phone}). Remove OWNER_PIN from your environment now.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
