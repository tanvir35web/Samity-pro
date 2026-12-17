import { Check } from "lucide-react";

export function SuccessIcon() {
  return (
    <span className="mx-auto inline-flex size-18 items-center justify-center rounded-full bg-savings-soft">
      <Check className="size-10 text-primary" strokeWidth={2.5} aria-hidden="true" />
    </span>
  );
}
