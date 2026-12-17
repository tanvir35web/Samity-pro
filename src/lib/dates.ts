import { TIME_ZONE } from "./format";

/** Today's calendar date in Dhaka as YYYY-MM-DD. */
export function dhakaDateString(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** The instant a Dhaka calendar day (YYYY-MM-DD) starts. Dhaka has no daylight saving. */
export function dhakaStart(day: string): Date {
  return new Date(`${day}T00:00:00+06:00`);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function addMonths(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  const targetDay = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(targetDay, lastDay));
  return d.toISOString().slice(0, 10);
}

/** Weeks in Bangladesh start on Saturday. */
export function weekStart(day: string): string {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 Sun … 6 Sat
  return addDays(day, -((dow + 1) % 7));
}

export function monthStart(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

export type Period = "today" | "week" | "lastweek" | "month" | "all";

/** Returns [from, to) instants for a period or a YYYY-MM month. */
export function periodRange(period: string, month?: string): { from?: Date; to?: Date } {
  const today = dhakaDateString();
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const from = `${month}-01`;
    return { from: dhakaStart(from), to: dhakaStart(addMonths(from, 1)) };
  }
  switch (period) {
    case "today":
      return { from: dhakaStart(today), to: dhakaStart(addDays(today, 1)) };
    case "week":
      return { from: dhakaStart(weekStart(today)), to: dhakaStart(addDays(today, 1)) };
    case "lastweek": {
      const ws = weekStart(today);
      return { from: dhakaStart(addDays(ws, -7)), to: dhakaStart(ws) };
    }
    case "month":
      return { from: dhakaStart(monthStart(today)), to: dhakaStart(addMonths(monthStart(today), 1)) };
    default:
      return {};
  }
}

/** Due date of instalment number n (1-based). */
export function installmentDueDate(
  firstDue: string,
  frequency: "weekly" | "monthly",
  n: number,
): string {
  return frequency === "weekly" ? addDays(firstDue, 7 * (n - 1)) : addMonths(firstDue, n - 1);
}
