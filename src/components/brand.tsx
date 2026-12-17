import { cn } from "@/lib/utils";

/** Paddy-stalk mark used in the header, login, card and receipts. */
export function BrandMark({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full",
        tone === "dark" ? "bg-brand-deep text-brand-gold" : "bg-white text-brand-deep",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" className="size-[58%]" aria-hidden="true">
        <path d="M12 21V9" />
        <path d="M12 13c-3 0-5-2-5-5 3 0 5 2 5 5zM12 11c0-3 2-5 5-5 0 3-2 5-5 5zM12 17c-3 0-5-2-5-4 3 0 5 1.5 5 4zM12 15c0-2.5 2-4 5-4 0 2-2 4-5 4z" />
      </svg>
    </span>
  );
}

/** Default name until the owner saves the samity's own name on the profile page. */
export const APP_NAME = "গ্রাম বাংলা সমিতি প্রো";

/** The samity's uploaded logo, or the default paddy-stalk mark when none is set. */
export function SamityLogo({
  logoId,
  name,
  className,
  tone = "dark",
}: {
  logoId: string | null;
  name: string;
  className?: string;
  tone?: "dark" | "light";
}) {
  if (!logoId) return <BrandMark className={className} tone={tone} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- served from our own route
    <img src={`/api/logo/${logoId}`} alt={`${name} লোগো`} className={cn("shrink-0 rounded-full bg-white object-cover", className)} />
  );
}
