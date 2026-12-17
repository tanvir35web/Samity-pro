import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Props = React.ComponentProps<typeof Input> & { label: string; hint?: string; wrapperClassName?: string };

/** Large labelled input used across the forms. A * marks required fields. */
export function FormField({ label, hint, id, name, required, wrapperClassName, className, ...rest }: Props) {
  const fieldId = id ?? name;
  return (
    <div className={cn("flex flex-col gap-1.5", wrapperClassName)}>
      <Label htmlFor={fieldId} className="text-base font-semibold">
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </Label>
      <Input id={fieldId} name={name} required={required} className={cn("h-13 bg-field text-[17px] md:text-[17px]", className)} {...rest} />
      {hint ? <span className="text-sm text-muted-foreground">{hint}</span> : null}
    </div>
  );
}
