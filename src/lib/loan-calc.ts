/** Loan arithmetic shared by the form (live preview) and the server (source of truth). */

export type Frequency = "weekly" | "monthly";

export const LOAN_MONTH_OPTIONS = [6, 12, 18] as const;

/** Weekly loans use 50 instalments a year, as most samitis do. */
export function installmentCountFor(months: number, frequency: Frequency): number {
  return frequency === "weekly" ? Math.round((months * 50) / 12) : months;
}

export function computeLoan(
  principal: number,
  serviceChargePct: number,
  months: number,
  frequency: Frequency,
) {
  const totalPayable = Math.round(principal * (1 + serviceChargePct / 100));
  const installmentCount = installmentCountFor(months, frequency);
  const installmentAmount = installmentCount > 0 ? Math.ceil(totalPayable / installmentCount) : 0;
  return { totalPayable, installmentCount, installmentAmount };
}

type LoanTerms = { totalPayable: number; installmentCount: number; installmentAmount: number };

/**
 * How many instalments the money paid so far fully covers. Counted by amount, not by
 * the number of payments: a partial payment covers nothing until the rest arrives, and
 * one large payment can cover several instalments. Every instalment is
 * `installmentAmount` except the last, which is whatever is left of `totalPayable`.
 */
export function installmentsCovered(loan: LoanTerms, paid: number): number {
  if (paid >= loan.totalPayable) return loan.installmentCount;
  if (loan.installmentAmount <= 0) return 0;
  return Math.min(loan.installmentCount - 1, Math.floor(paid / loan.installmentAmount));
}

/**
 * The instalment now being paid (1-based) and what is still owed on it, after `paid`.
 * After a partial payment this is the rest of the same instalment.
 */
export function nextInstallment(loan: LoanTerms, paid: number): { no: number; amount: number } | null {
  if (paid >= loan.totalPayable) return null;
  const no = installmentsCovered(loan, paid) + 1;
  const owedThrough = Math.min(loan.totalPayable, no * loan.installmentAmount);
  return { no, amount: owedThrough - paid };
}
