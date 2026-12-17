import { eq } from "drizzle-orm";
import { db } from "@/db";
import { files } from "@/db/schema";
import { getCurrentStaff } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Serves member and staff photos to signed-in staff only. */
export async function GET(_req: Request, ctx: RouteContext<"/api/files/[id]">) {
  const me = await getCurrentStaff();
  if (!me) return new Response("Unauthorised", { status: 401 });
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const [file] = await db.select().from(files).where(eq(files.id, id)).limit(1);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Cache-Control": "private, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
