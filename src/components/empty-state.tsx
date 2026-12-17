import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "green" | "amber" | "blue" | "red";

const TONES: Record<Tone, { soft: string; ring: string; badge: string; bar: string; ink: string }> = {
  green: { soft: "bg-savings-soft", ring: "border-primary/25", badge: "bg-primary", bar: "bg-[#cfe3d6]", ink: "text-savings-ink" },
  amber: { soft: "bg-loan-soft", ring: "border-loan/25", badge: "bg-loan", bar: "bg-[#f3dcae]", ink: "text-loan-ink" },
  blue: { soft: "bg-info-soft", ring: "border-[#2d5da8]/25", badge: "bg-[#2d5da8]", bar: "bg-[#cfddf3]", ink: "text-info-ink" },
  red: { soft: "bg-out-soft", ring: "border-destructive/25", badge: "bg-destructive", bar: "bg-[#f6cfcb]", ink: "text-out-ink" },
};

/** Two tilted "paper" cards with placeholder lines, a coloured badge and a few sparkles. */
function Illustration({ icon: Icon, tone, compact }: { icon: LucideIcon; tone: Tone; compact: boolean }) {
  const t = TONES[tone];
  return (
    <div className={cn("relative shrink-0", compact ? "h-22 w-30" : "h-30 w-42")} aria-hidden="true">
      {/* Backdrop */}
      <div className={cn("absolute inset-x-4 inset-y-1 rounded-full", t.soft)} />
      <div className={cn("absolute inset-x-1 -inset-y-1 rounded-full border-2 border-dashed", t.ring)} />

      {/* Sparkles */}
      <span className="absolute top-2 left-3 size-2.5 rounded-full bg-brand-gold" />
      <span className="absolute top-6 right-2 size-2 rounded-full bg-brand-gold/70" />
      <span className={cn("absolute bottom-3 left-1 size-3 rounded-full opacity-40", t.badge)} />
      <span className="absolute right-6 bottom-1 text-lg leading-none font-bold text-brand-gold">+</span>

      <div className="absolute inset-0 motion-safe:animate-empty-float">
        {/* Back card */}
        <div
          className={cn(
            "absolute top-1/2 left-1/2 flex -translate-x-[62%] -translate-y-[55%] -rotate-8 flex-col rounded-lg border bg-white shadow-sm",
            compact ? "w-16 gap-1 p-1.5" : "w-22 gap-1.5 p-2",
          )}
        >
          <span className={cn("h-1.5 w-3/4 rounded-full", t.bar)} />
          <span className="h-1.5 w-full rounded-full bg-muted" />
          <span className="h-1.5 w-2/3 rounded-full bg-muted" />
        </div>
        {/* Front card */}
        <div
          className={cn(
            "absolute top-1/2 left-1/2 flex -translate-x-[38%] -translate-y-[40%] rotate-6 flex-col rounded-lg border bg-white shadow-md",
            compact ? "w-18 gap-1 p-1.5" : "w-25 gap-1.5 p-2",
          )}
        >
          <div className="flex items-center gap-2">
            <span className={cn("shrink-0 rounded-full", t.bar, compact ? "size-3.5" : "size-5")} />
            <span className="flex flex-1 flex-col gap-1">
              <span className="h-1.5 w-full rounded-full bg-muted" />
              <span className="h-1.5 w-1/2 rounded-full bg-muted" />
            </span>
          </div>
          <span className="h-1.5 w-full rounded-full bg-muted" />
          <span className="h-1.5 w-4/5 rounded-full bg-muted" />
        </div>
        {/* Badge */}
        <span
          className={cn(
            "absolute right-[14%] bottom-[6%] inline-flex items-center justify-center rounded-full text-white shadow-lg ring-white",
            t.badge,
            compact ? "size-8 ring-2" : "size-11 ring-[3px]",
          )}
        >
          <Icon className={compact ? "size-4" : "size-5"} strokeWidth={2.2} />
        </span>
      </div>
    </div>
  );
}

/**
 * Shown wherever a list has nothing in it yet.
 * `compact` is for small side panels; the default is for full tables and pages.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  tone = "green",
  compact = false,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  tone?: Tone;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "gap-4 px-3 py-5" : "gap-6 px-4 py-10",
        className,
      )}
    >
      <Illustration icon={icon} tone={tone} compact={compact} />
      <div className={cn("flex max-w-md flex-col", compact ? "gap-0.5" : "gap-1")}>
        <h3 className={cn("font-bold", TONES[tone].ink, compact ? "text-lg" : "text-[22px]")}>{title}</h3>
        {description ? (
          <p className={cn("text-muted-foreground", compact ? "text-[15px]" : "text-base")}>{description}</p>
        ) : null}
      </div>
      {action ? <div className="mt-1 flex flex-wrap justify-center gap-2.5">{action}</div> : null}
    </div>
  );
}
