import { cn } from "@/lib/utils";

/** Big tappable radio buttons, e.g. daily / weekly / monthly. Works without JavaScript. */
export function ChoiceGroup<T extends string | number>({
  name,
  legend,
  options,
  value,
  defaultValue,
  onChange,
  columns = 3,
  tone = "green",
}: {
  name: string;
  legend: string;
  options: { value: T; label: string }[];
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
  columns?: 2 | 3;
  tone?: "green" | "red";
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-base font-semibold">{legend}</legend>
      <div className={cn("grid gap-2.5", columns === 3 ? "grid-cols-3" : "grid-cols-2")}>
        {options.map((o) => (
          <label
            key={String(o.value)}
            className={cn(
              "flex min-h-14 cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-input bg-white px-3 text-center text-[17px] font-semibold transition-colors",
              tone === "green"
                ? "has-checked:border-2 has-checked:border-primary has-checked:bg-savings-soft has-checked:text-savings-ink"
                : "has-checked:border-2 has-checked:border-destructive has-checked:bg-out-soft has-checked:text-out-ink",
              "has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              className="size-5 accent-primary"
              {...(value !== undefined ? { checked: value === o.value } : { defaultChecked: defaultValue === o.value })}
              onChange={() => onChange?.(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
