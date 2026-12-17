import { eq } from "drizzle-orm";
import { ImageResponse } from "next/og";
import { db } from "@/db";
import { files } from "@/db/schema";
import { getSavedSamitySettings } from "@/lib/samity-settings";

/**
 * The picture shown when a link to the site is shared (Open Graph / Twitter card).
 * Served without a login, because link-preview bots are never signed in.
 * It shows only the samity logo, with no text: the image renderer cannot shape
 * Bengali script correctly, so the name and description go in the meta tags instead.
 */
export const dynamic = "force-dynamic";

const SIZE = { width: 1200, height: 630 };
const DEEP = "#123d28";
const PRIMARY = "#1f6b45";
const GOLD = "#e9b949";

/** The uploaded logo as a data URL, if it is a format the renderer can draw (PNG or JPEG). */
async function logoDataUrl(): Promise<string | null> {
  const { logoId } = await getSavedSamitySettings();
  if (!logoId) return null;
  const [file] = await db.select().from(files).where(eq(files.id, logoId)).limit(1);
  if (!file || !["image/png", "image/jpeg"].includes(file.mimeType)) return null;
  return `data:${file.mimeType};base64,${Buffer.from(file.data).toString("base64")}`;
}

export async function GET() {
  const logo = await logoDataUrl();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: `linear-gradient(135deg, ${DEEP} 0%, ${PRIMARY} 100%)`,
        }}
      >
        <div
          style={{
            width: 380,
            height: 380,
            borderRadius: 9999,
            background: "#ffffff",
            border: `12px solid ${GOLD}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- rendered by ImageResponse, not the browser
            <img src={logo} alt="" width={356} height={356} style={{ objectFit: "cover" }} />
          ) : (
            // Default paddy-stalk mark, same as the BrandMark component.
            <svg width="220" height="220" viewBox="0 0 24 24" fill="none" stroke={DEEP} strokeWidth={1.8} strokeLinecap="round">
              <path d="M12 21V9" />
              <path d="M12 13c-3 0-5-2-5-5 3 0 5 2 5 5zM12 11c0-3 2-5 5-5 0 3-2 5-5 5zM12 17c-3 0-5-2-5-4 3 0 5 1.5 5 4zM12 15c0-2.5 2-4 5-4 0 2-2 4-5 4z" />
            </svg>
          )}
        </div>
      </div>
    ),
    {
      ...SIZE,
      headers: { "Cache-Control": "public, max-age=3600" },
    },
  );
}
