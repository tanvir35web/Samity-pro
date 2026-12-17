import type { Metadata } from "next";
import "@fontsource/baloo-da-2/400.css";
import "@fontsource/baloo-da-2/500.css";
import "@fontsource/baloo-da-2/600.css";
import "@fontsource/baloo-da-2/700.css";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { getSamitySettings } from "@/lib/samity-settings";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

/** The site's public address, for link previews. Set APP_URL in .env.local when the site goes live. */
async function siteUrl(): Promise<string> {
  const fromEnv = process.env.APP_URL?.trim();
  if (fromEnv) return fromEnv;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function generateMetadata(): Promise<Metadata> {
  // The samity name and logo come from the database, so read them per request, never at build time.
  await connection();
  const { name, logoId } = await getSamitySettings();
  const description = `${name}: সদস্য, সঞ্চয়, ঋণ ও কিস্তির হিসাব রাখার সমিতি ব্যবস্থাপনা সফটওয়্যার।`;
  // The logo id in the URL makes link-preview sites fetch the picture again after the logo changes.
  const v = logoId ?? "default";
  const image = { url: `/api/og?v=${v}`, width: 1200, height: 630, alt: `${name} লোগো` };
  return {
    metadataBase: new URL(await siteUrl()),
    applicationName: name,
    title: { default: name, template: `%s · ${name}` },
    description,
    // Shared links show the samity's name, description and logo.
    openGraph: {
      type: "website",
      locale: "bn_BD",
      siteName: name,
      title: name,
      description,
      url: "/",
      images: [image],
    },
    twitter: { card: "summary_large_image", title: name, description, images: [image] },
    // Tab and home-screen icons: the samity logo, or the default mark until one is uploaded.
    icons: {
      icon: [
        { url: `/api/icon?size=32&v=${v}`, sizes: "32x32", type: "image/png" },
        { url: `/api/icon?size=64&v=${v}`, sizes: "64x64", type: "image/png" },
        { url: `/api/icon?size=192&v=${v}`, sizes: "192x192", type: "image/png" },
      ],
      shortcut: `/api/icon?size=64&v=${v}`,
      apple: { url: `/api/icon?size=180&v=${v}`, sizes: "180x180", type: "image/png" },
    },
    // A private office tool: keep it out of search results. Link previews still work.
    robots: { index: false, follow: false },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Light or dark, from the cookie the side-menu toggle sets.
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang="bn" className={theme === "dark" ? "dark" : undefined} style={{ colorScheme: theme }}>
      <body>
        {children}
        <Toaster position="top-center" richColors theme={theme} />
      </body>
    </html>
  );
}
