/** Bengali number, money, date and wording helpers. */

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export const TIME_ZONE = "Asia/Dhaka";

/** Converts Bengali digits to ASCII so "০১৭১১" and "01711" match. */
export function toAsciiDigits(value: string): string {
  return value.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

export function bn(n: number | string): string {
  const value = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(value)) return String(n);
  return Math.round(value).toLocaleString("bn-BD");
}

export function bnDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

export function taka(n: number): string {
  return `৳ ${bn(n)}`;
}

export function bnDate(d: Date | string, withYear = true): string {
  const date = typeof d === "string" ? new Date(d.length === 10 ? `${d}T00:00:00+06:00` : d) : d;
  return date.toLocaleDateString("bn-BD", {
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: TIME_ZONE,
  });
}

export function bnTime(d: Date): string {
  return d.toLocaleTimeString("bn-BD", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIME_ZONE,
  });
}

export function bnWeekdayDate(d: Date): string {
  return d.toLocaleDateString("bn-BD", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TIME_ZONE,
  });
}

/** Shows only the last digits of an NID, as on cards and lists. */
export function maskNid(nid: string): string {
  const digits = toAsciiDigits(nid).replace(/\D/g, "");
  if (digits.length <= 4) return bnDigits(digits);
  return `${"x".repeat(digits.length - 4)} ${bnDigits(digits.slice(-4))}`;
}

const WORDS = [
  "শূন্য", "এক", "দুই", "তিন", "চার", "পাঁচ", "ছয়", "সাত", "আট", "নয়",
  "দশ", "এগারো", "বারো", "তেরো", "চৌদ্দ", "পনেরো", "ষোলো", "সতেরো", "আঠারো", "উনিশ",
  "বিশ", "একুশ", "বাইশ", "তেইশ", "চব্বিশ", "পঁচিশ", "ছাব্বিশ", "সাতাশ", "আটাশ", "ঊনত্রিশ",
  "ত্রিশ", "একত্রিশ", "বত্রিশ", "তেত্রিশ", "চৌত্রিশ", "পঁয়ত্রিশ", "ছত্রিশ", "সাঁইত্রিশ", "আটত্রিশ", "ঊনচল্লিশ",
  "চল্লিশ", "একচল্লিশ", "বিয়াল্লিশ", "তেতাল্লিশ", "চুয়াল্লিশ", "পঁয়তাল্লিশ", "ছেচল্লিশ", "সাতচল্লিশ", "আটচল্লিশ", "ঊনপঞ্চাশ",
  "পঞ্চাশ", "একান্ন", "বায়ান্ন", "তিপ্পান্ন", "চুয়ান্ন", "পঞ্চান্ন", "ছাপ্পান্ন", "সাতান্ন", "আটান্ন", "ঊনষাট",
  "ষাট", "একষট্টি", "বাষট্টি", "তেষট্টি", "চৌষট্টি", "পঁয়ষট্টি", "ছেষট্টি", "সাতষট্টি", "আটষট্টি", "ঊনসত্তর",
  "সত্তর", "একাত্তর", "বাহাত্তর", "তিয়াত্তর", "চুয়াত্তর", "পঁচাত্তর", "ছিয়াত্তর", "সাতাত্তর", "আটাত্তর", "ঊনআশি",
  "আশি", "একাশি", "বিরাশি", "তিরাশি", "চুরাশি", "পঁচাশি", "ছিয়াশি", "সাতাশি", "আটাশি", "ঊননব্বই",
  "নব্বই", "একানব্বই", "বিরানব্বই", "তিরানব্বই", "চুরানব্বই", "পঁচানব্বই", "ছিয়ানব্বই", "সাতানব্বই", "আটানব্বই", "নিরানব্বই",
];

function wordsBelowCrore(n: number): string {
  const parts: string[] = [];
  const lakh = Math.floor(n / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;
  if (lakh) parts.push(`${WORDS[lakh]} লক্ষ`);
  if (thousand) parts.push(`${WORDS[thousand]} হাজার`);
  if (hundred) parts.push(`${WORDS[hundred]}শত`);
  if (rest) parts.push(WORDS[rest]);
  return parts.join(" ");
}

/** 525 → "পাঁচশত পঁচিশ টাকা মাত্র" */
export function takaInWords(amount: number): string {
  const n = Math.floor(Math.abs(amount));
  if (n === 0) return "শূন্য টাকা মাত্র";
  const crore = Math.floor(n / 10000000);
  const below = n % 10000000;
  const parts: string[] = [];
  if (crore) parts.push(`${crore < 100 ? WORDS[crore] : wordsBelowCrore(crore)} কোটি`);
  if (below) parts.push(wordsBelowCrore(below));
  return `${parts.join(" ")} টাকা মাত্র`;
}
