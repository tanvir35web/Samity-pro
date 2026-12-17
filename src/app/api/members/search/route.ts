import { NextResponse } from "next/server";
import { findMembers } from "@/lib/queries";
import { getCurrentStaff } from "@/lib/session";

/** Member lookup for the pickers on the savings and loan screens. */
export async function GET(req: Request) {
  const me = await getCurrentStaff();
  if (!me || !(me.can("savings") || me.can("giveLoan") || me.can("installments"))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const rows = await findMembers(q);
  return NextResponse.json(rows, { headers: { "Cache-Control": "no-store" } });
}
