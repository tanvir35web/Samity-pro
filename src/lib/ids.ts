import "server-only";
import { sql } from "drizzle-orm";
import { counters } from "@/db/schema";
import type { Tx } from "@/db";
import { dhakaDateString } from "./dates";

/** Atomically increments a named counter inside the caller's transaction. */
async function next(tx: Tx, key: string, start: number): Promise<number> {
  const [row] = await tx
    .insert(counters)
    .values({ key, value: start })
    .onConflictDoUpdate({ target: counters.key, set: { value: sql`${counters.value} + 1` } })
    .returning({ value: counters.value });
  return row.value;
}

const pad = (n: number) => String(n).padStart(4, "0");

/** GB-1001, GB-1002 … */
export async function nextMemberCode(tx: Tx): Promise<string> {
  return `GB-${pad(await next(tx, "member", 1001))}`;
}

/** LN-2026-0001 … restarts each year. */
export async function nextLoanCode(tx: Tx): Promise<string> {
  const year = dhakaDateString().slice(0, 4);
  return `LN-${year}-${pad(await next(tx, `loan:${year}`, 1))}`;
}

/** TX-20261214-0001 … restarts each day (Dhaka time). */
export async function nextTxCode(tx: Tx): Promise<string> {
  const day = dhakaDateString().replaceAll("-", "");
  return `TX-${day}-${pad(await next(tx, `tx:${day}`, 1))}`;
}
