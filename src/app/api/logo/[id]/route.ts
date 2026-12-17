import { eq } from "drizzle-orm";
import { db } from "@/db";
import { files } from "@/db/schema";
import { getSavedSamitySettings } from "@/lib/samity-settings";

/**
 * Serves the samity logo without a login, because the login page shows it.
 * Only the file currently saved as the logo is served, never member or staff photos.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/logo/[id]">) {
  const { id } = await ctx.params;
  const { logoId } = await getSavedSamitySettings();
  if (!logoId || id !== logoId) return new Response("Not found", { status: 404 });
  const [file] = await db.select().from(files).where(eq(files.id, logoId)).limit(1);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      // A new logo gets a new id, so this URL never changes content.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
