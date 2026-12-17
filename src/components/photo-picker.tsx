"use client";

import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Round photo slot with a "take photo" button. Opens the camera on phones. */
export function PhotoPicker({
  name,
  label,
  initialUrl,
  className,
  camera = true,
  buttonLabel = "ছবি তুলুন",
}: {
  name: string;
  label: string;
  initialUrl?: string | null;
  className?: string;
  /** Open the camera on phones. Turn off to pick a saved file instead, as for a logo. */
  camera?: boolean;
  buttonLabel?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(initialUrl ?? null);

  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  return (
    <div className={cn("flex flex-col items-center gap-2.5", className)}>
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="flex size-36 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-line-strong bg-muted text-sm text-muted-foreground"
        aria-label={`${label} বেছে নিন`}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file
          <img src={preview} alt="" className="size-full object-cover" />
        ) : (
          label
        )}
      </button>
      <Button type="button" variant="outline" className="h-11 border-primary text-primary dark:border-brand-ink/40 dark:text-brand-ink" onClick={() => input.current?.click()}>
        <Camera aria-hidden="true" />
        {buttonLabel}
      </Button>
      <input
        ref={input}
        type="file"
        name={name}
        accept="image/jpeg,image/png,image/webp"
        capture={camera ? "environment" : undefined}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          setPreview(file ? URL.createObjectURL(file) : (initialUrl ?? null));
        }}
      />
    </div>
  );
}
