/** Round spinner shown while the next page loads. */
export function PageSpinner() {
  return (
    <div className="flex min-h-[60svh] flex-1 flex-col items-center justify-center gap-3.5" role="status" aria-live="polite">
      <span className="relative size-12" aria-hidden="true">
        <span className="absolute inset-0 rounded-full border-4 border-primary/15" />
        <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-primary" />
      </span>
      <span className="text-[15px] text-muted-foreground">লোড হচ্ছে…</span>
    </div>
  );
}
