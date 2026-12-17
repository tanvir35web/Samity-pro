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
