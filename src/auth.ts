import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { staff } from "@/db/schema";
import { authConfig } from "./auth.config";
import { toAsciiDigits } from "@/lib/format";
import { normalisePassword, passwordTooLong } from "@/lib/validation";

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
// Compared against for unknown numbers so they take as long as real ones.
const DUMMY_HASH = bcrypt.hashSync("00000000", 12);

const credentialsSchema = z.object({
  phone: z.string().trim().min(1),
  // Passwords are not trimmed: spaces inside them count.
  pin: z.string().min(1),
});

class LockedError extends CredentialsSignin {
  code = "locked";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { phone: {}, pin: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const phone = toAsciiDigits(parsed.data.phone).replace(/\D/g, "");
        const pin = normalisePassword(parsed.data.pin);
        if (passwordTooLong(pin)) return null;

        const [user] = await db.select().from(staff).where(eq(staff.phone, phone)).limit(1);
        if (!user || !user.active) {
          await bcrypt.compare(pin, DUMMY_HASH);
          return null;
        }
        if (user.lockedUntil && user.lockedUntil > new Date()) throw new LockedError();

        const ok = await bcrypt.compare(pin, user.pinHash);
        if (!ok) {
          const attempts = user.failedLogins + 1;
          await db
            .update(staff)
            .set({
              failedLogins: attempts >= MAX_ATTEMPTS ? 0 : attempts,
              lockedUntil:
                attempts >= MAX_ATTEMPTS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
            })
            .where(eq(staff.id, user.id));
          return null;
        }
        if (user.failedLogins || user.lockedUntil) {
          await db.update(staff).set({ failedLogins: 0, lockedUntil: null }).where(eq(staff.id, user.id));
        }
        return { id: user.id, name: user.name };
      },
    }),
  ],
});
