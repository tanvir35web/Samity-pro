import { eq } from "drizzle-orm";
import { ImageResponse } from "next/og";
import { db } from "@/db";
import { files } from "@/db/schema";
import { getSavedSamitySettings } from "@/lib/samity-settings";

/**
 * The browser tab icon (favicon) and home-screen icon: the samity logo cropped
 * into a circle, or the default paddy-stalk mark when no logo is set.
 * Served without a login, because the login page uses it too.
 *   /api/icon?size=64   (default)   /api/icon?size=180   (Apple home screen)
 */
export const dynamic = "force-dynamic";

const DEEP = "#123d28";
const GOLD = "#e9b949";
const SIZES = [32, 64, 180, 192, 512];

async function logoDataUrl(): Promise<string | null> {
  const { logoId } = await getSavedSamitySettings();
  if (!logoId) return null;
  const [file] = await db.select().from(files).where(eq(files.id, logoId)).limit(1);
  // The renderer draws PNG and JPEG; a WebP logo falls back to the default mark.
  if (!file || !["image/png", "image/jpeg"].includes(file.mimeType)) return null;
  return `data:${file.mimeType};base64,${Buffer.from(file.data).toString("base64")}`;
}

export async function GET(req: Request) {
  const asked = Number(new URL(req.url).searchParams.get("size"));
  const size = SIZES.includes(asked) ? asked : 64;
  // Apple home-screen icons look best square; browser tabs get a circle.
  const round = size !== 180;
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
          overflow: "hidden",
          borderRadius: round ? 9999 : 0,
          background: logo ? "#ffffff" : DEEP,
        }}
      >
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- rendered by ImageResponse, not the browser
          <img src={logo} alt="" width={size} height={size} style={{ objectFit: "cover" }} />
        ) : (
          <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none" stroke={GOLD} strokeWidth={1.8} strokeLinecap="round">
            <path d="M12 21V9" />
            <path d="M12 13c-3 0-5-2-5-5 3 0 5 2 5 5zM12 11c0-3 2-5 5-5 0 3-2 5-5 5zM12 17c-3 0-5-2-5-4 3 0 5 1.5 5 4zM12 15c0-2.5 2-4 5-4 0 2-2 4-5 4z" />
          </svg>
        )}
      </div>
    ),
    {
      width: size,
      height: size,
      // The logo id is in the URL the pages use, so a new logo gets a fresh icon.
      headers: { "Cache-Control": "public, max-age=3600" },
    },
  );
}
