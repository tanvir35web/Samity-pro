import "server-only";

/**
 * Optional features, switched on in .env.local.
 * NOMINEE_REQUIRED=true asks for a nominee when adding a member and shows the
 * nominee on the member's page and card. Anything else turns the nominee off.
 */
export function nomineeEnabled(): boolean {
  return process.env.NOMINEE_REQUIRED?.trim().toLowerCase() === "true";
}
