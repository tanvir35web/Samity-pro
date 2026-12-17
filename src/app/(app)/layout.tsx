import { AppShell, type NavKey } from "@/components/app-shell";
import { ROLE_LABELS } from "@/lib/permissions";
import { getSamitySettings } from "@/lib/samity-settings";
import { requireStaff } from "@/lib/session";
import { cookies } from "next/headers";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  const samity = await getSamitySettings();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const nav: NavKey[] = [];
  if (me.can("dashboard")) nav.push("dashboard");
  if (me.can("members")) nav.push("members");
  if (me.can("newMember")) nav.push("newMember");
  if (me.can("savings")) nav.push("savings");
  if (me.can("installments") || me.can("giveLoan")) nav.push("loans");
  if (me.can("transactions")) nav.push("transactions");
  if (me.can("staff")) nav.push("staff");

  return (
    <AppShell
      me={{ name: me.name, roleLabel: ROLE_LABELS[me.role], photoId: me.photoId, isOwner: me.role === "owner" }}
      nav={nav}
      samity={{ name: samity.name, logoId: samity.logoId }}
      theme={theme}
    >
      {children}
    </AppShell>
  );
}
