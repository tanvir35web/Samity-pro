"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ChartColumn,
  HandCoins,
  ListOrdered,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { SamityLogo } from "@/components/brand";
import { PersonPhoto } from "@/components/person-photo";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { logout } from "@/app/actions/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import type { Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const NAV = {
  dashboard: { href: "/", label: "ড্যাশবোর্ড", icon: ChartColumn },
  members: { href: "/members", label: "সদস্য তালিকা", icon: Users },
  newMember: { href: "/members/new", label: "নতুন সদস্য", icon: UserPlus },
  savings: { href: "/savings", label: "জমা ও উত্তোলন", icon: Wallet },
  loans: { href: "/loans", label: "ঋণ ও কিস্তি", icon: HandCoins },
  transactions: { href: "/transactions", label: "সব লেনদেন", icon: ListOrdered },
  staff: { href: "/staff", label: "কর্মী ব্যবস্থাপনা", icon: ShieldCheck },
} as const;

export type NavKey = keyof typeof NAV;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/members") return pathname === "/members" || /^\/members\/\d/.test(pathname);
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({ items, onNavigate, theme }: { items: NavKey[]; onNavigate?: () => void; theme: Theme }) {
  const pathname = usePathname();
  return (
    <nav className="flex min-h-0 flex-1 flex-col" aria-label="প্রধান মেনু">
      {/* The links scroll on their own when they do not fit; logout stays at the bottom. */}
      <div className="sidebar-scroll flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto overscroll-contain">
        <span className="px-4 pb-1.5 text-sm text-[#9fc2ad]">মেনু</span>
        {items.map((key) => {
          const { href, label, icon: Icon } = NAV[key];
          const active = isActive(pathname, href);
          return (
            <Link
              key={key}
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-12 items-center gap-3.5 rounded-[10px] px-4 text-[17px] transition-colors",
                active
                  ? "bg-sidebar-primary font-bold text-sidebar-primary-foreground"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-white",
              )}
            >
              <Icon className="size-[22px]" aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </div>
      <div className="mx-3 mt-3 mb-1.5 h-px shrink-0 bg-sidebar-border" />
      <ThemeToggle initial={theme} />
      <form action={logout}>
        <button
          type="submit"
          className="flex min-h-12 w-full items-center gap-3.5 rounded-[10px] px-4 text-[17px] text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-white"
        >
          <LogOut className="size-[22px]" aria-hidden="true" />
          লগআউট
        </button>
      </form>
    </nav>
  );
}

export function AppShell({
  me,
  nav,
  samity,
  theme,
  children,
}: {
  me: { name: string; roleLabel: string; photoId: string | null; isOwner: boolean };
  nav: NavKey[];
  samity: { name: string; logoId: string | null };
  theme: Theme;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // The header's height sizes the sticky side menu so it always fits the window.
  const header = useRef<HTMLElement>(null);
  const [headerHeight, setHeaderHeight] = useState(81);
  useEffect(() => {
    const el = header.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setHeaderHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex min-h-svh flex-col" style={{ "--header-h": `${headerHeight}px` } as React.CSSProperties}>
      <header ref={header} className="no-print z-30 flex flex-wrap items-center justify-between gap-4 border-b bg-card px-4 py-3.5 md:sticky md:top-0 md:px-7">
        <div className="flex items-center gap-3">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button type="button" className="inline-flex size-11 items-center justify-center rounded-lg border md:hidden" aria-label="মেনু খুলুন">
                <Menu className="size-6" />
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 border-none bg-sidebar p-3 text-sidebar-foreground">
              <SheetHeader className="sr-only">
                <SheetTitle>মেনু</SheetTitle>
              </SheetHeader>
              <div className="flex h-full flex-col pt-10">
                <NavLinks items={nav} onNavigate={() => setOpen(false)} theme={theme} />
              </div>
            </SheetContent>
          </Sheet>
          <Link href="/" className="flex items-center gap-3.5">
            <SamityLogo logoId={samity.logoId} name={samity.name} className="size-12 md:size-13" />
            <span className="flex flex-col leading-tight">
              <strong className="text-xl text-brand-ink md:text-[23px]">{samity.name}</strong>
              <span className="text-sm text-muted-foreground">সমিতি ব্যবস্থাপনা সফটওয়্যার</span>
            </span>
          </Link>
        </div>
        <form action="/search" role="search" className="order-3 flex h-12 w-full items-center gap-2.5 rounded-[10px] border border-border bg-background pr-1.5 pl-3.5 md:order-none md:w-auto md:max-w-[520px] md:flex-1">
          <Search className="size-5 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            name="q"
            aria-label="খুঁজুন"
            placeholder="সদস্য আইডি, নাম, মোবাইল বা লেনদেন আইডি"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <Search className="size-4" aria-hidden="true" />
            খুঁজুন
          </button>
        </form>
        <Link
          href="/profile"
          aria-label={`আমার প্রোফাইল: ${me.name}, ${me.roleLabel}`}
          className="-m-1.5 flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <PersonPhoto
            photoId={me.photoId}
            name={me.name}
            tint={me.isOwner ? "bg-brand-gold text-brand-deep" : "bg-tint-green text-brand-ink"}
          />
          <span className="hidden flex-col leading-tight sm:flex">
            <strong className="text-base">{me.name}</strong>
            <span className="text-sm text-muted-foreground">{me.roleLabel}</span>
          </span>
        </Link>
      </header>
      <div className="flex flex-1 gap-5 p-3 md:p-5">
        <aside className="no-print sticky top-[calc(var(--header-h)+1.25rem)] hidden h-[calc(100svh-var(--header-h)-2.5rem)] w-60 shrink-0 flex-col self-start rounded-2xl bg-sidebar px-3 py-4.5 md:flex">
          <NavLinks items={nav} theme={theme} />
        </aside>
        <main className="flex min-w-0 flex-1 flex-col gap-5 md:py-2 md:pr-2">{children}</main>
      </div>
    </div>
  );
}
