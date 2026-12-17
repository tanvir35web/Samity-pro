import { cn } from "@/lib/utils";

/** A member or staff photo, falling back to the first letter of the name. */
export function PersonPhoto({
  photoId,
  name,
  className,
  tint = "bg-savings-soft text-savings-ink",
}: {
  photoId?: string | null;
  name: string;
  className?: string;
  tint?: string;
}) {
  const initial = name.replace(/^মো\.\s*/, "").charAt(0);
  if (photoId) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- served from our own authenticated route
      <img src={`/api/files/${photoId}`} alt={name} className={cn("size-11 shrink-0 rounded-full object-cover", className)} />
    );
  }
  return (
    <span className={cn("inline-flex size-11 shrink-0 items-center justify-center rounded-full font-bold", tint, className)} aria-hidden="true">
      {initial}
    </span>
  );
}
