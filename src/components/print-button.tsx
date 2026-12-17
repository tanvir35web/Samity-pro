"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Opens the browser's print dialog. Choose "Save as PDF" there to download. */
export function PrintButton({ label = "প্রিন্ট বা PDF" }: { label?: string }) {
  return (
    <Button type="button" onClick={() => window.print()} className="h-13 px-5.5 text-[17px] font-bold">
      <Printer aria-hidden="true" />
      {label}
    </Button>
  );
}
