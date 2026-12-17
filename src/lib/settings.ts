import "server-only";

/** Service charge on new loans, as a whole percentage. Set LOAN_SERVICE_CHARGE_PCT to change it. */
export function serviceChargePct(): number {
  const value = Number(process.env.LOAN_SERVICE_CHARGE_PCT ?? 25);
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : 25;
}
