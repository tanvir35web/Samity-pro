import { z } from "zod";
import { toAsciiDigits } from "./format";

const digits = (v: unknown) => (typeof v === "string" ? toAsciiDigits(v).replace(/[\s-]/g, "") : v);
const trimmed = (v: unknown) => (typeof v === "string" ? v.trim() : v);
const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : trimmed(v));

export const phoneSchema = z.preprocess(
  digits,
  z.string().regex(/^01[3-9]\d{8}$/, "সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন"),
);
export const optionalPhoneSchema = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : digits(v)),
  z.string().regex(/^01[3-9]\d{8}$/, "সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন").optional(),
);
export const nidSchema = z.preprocess(
  digits,
  z.string().regex(/^(\d{10}|\d{13}|\d{17})$/, "এনআইডি নম্বর ১০, ১৩ বা ১৭ সংখ্যার হয়"),
);
/** Login passwords: any letters, digits or symbols. bcrypt only reads the first 72 bytes. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX_BYTES = 72;
/** Bengali digits are stored as ASCII digits, so a password typed either way matches. */
export const normalisePassword = (v: string) => toAsciiDigits(v);
export const passwordTooLong = (v: string) => new TextEncoder().encode(v).length > PASSWORD_MAX_BYTES;

export const pinSchema = z.preprocess(
  (v) => (typeof v === "string" ? normalisePassword(v) : v),
  z
    .string()
    .min(PASSWORD_MIN, "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে")
    .refine((v) => v === v.trim(), "পাসওয়ার্ডের শুরু বা শেষে ফাঁকা জায়গা রাখবেন না")
    .refine((v) => !passwordTooLong(v), "পাসওয়ার্ড অনেক বড় হয়ে গেছে"),
);
export const nameSchema = z.preprocess(trimmed, z.string().min(2, "নাম লিখুন").max(80));
export const optionalText = z.preprocess(emptyToUndefined, z.string().max(120).optional());
export const amountSchema = z.preprocess(
  digits,
  z.coerce.number().int("পূর্ণ টাকায় লিখুন").positive("টাকার পরিমাণ লিখুন").max(10_000_000, "পরিমাণ অনেক বেশি"),
);

/** First error message from a failed parse, for showing above the form. */
export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "তথ্য ঠিকমতো দেওয়া হয়নি";
}
