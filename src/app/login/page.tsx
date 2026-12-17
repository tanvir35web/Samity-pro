import { redirect } from "next/navigation";
import { SamityLogo } from "@/components/brand";
import { getSamitySettings } from "@/lib/samity-settings";
import { getCurrentStaff } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata = { title: "লগইন" };

export default async function LoginPage() {
  if (await getCurrentStaff()) redirect("/");
  const samity = await getSamitySettings();
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-7 px-5 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <SamityLogo logoId={samity.logoId} name={samity.name} className="size-20" />
        <h1 className="text-3xl font-bold text-brand-deep md:text-[34px]">{samity.name}</h1>
        <p className="text-[17px] text-muted-foreground">সমিতি ব্যবস্থাপনা সফটওয়্যার</p>
      </div>
      <LoginForm />
    </main>
  );
}
