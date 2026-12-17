"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { THEME_COOKIE, type Theme } from "@/lib/theme";

/** Switch between light and dark mode. Anyone signed in can use it; the choice is remembered on this device. */
export function ThemeToggle({ initial }: { initial: Theme }) {
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>(initial);
  const dark = theme === "dark";

  const toggle = () => {
    const next: Theme = dark ? "light" : "dark";
    setTheme(next);
    const root = document.documentElement;
    root.classList.toggle("dark", next === "dark");
    root.style.colorScheme = next;
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    // Re-render server parts (such as toast colours) with the new choice.
    router.refresh();
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={toggle}
      className="flex min-h-12 w-full items-center gap-3.5 rounded-[10px] px-4 text-[17px] text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-white"
    >
      {dark ? <Sun className="size-[22px]" aria-hidden="true" /> : <Moon className="size-[22px]" aria-hidden="true" />}
      <span className="flex-1 text-left">ডার্ক মোড</span>
      <span
        aria-hidden="true"
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${dark ? "bg-brand-gold" : "bg-white/25"}`}
      >
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${dark ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
