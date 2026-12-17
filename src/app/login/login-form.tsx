"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { login } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const [error, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="flex w-full max-w-[440px] flex-col gap-5 rounded-[18px] border bg-card p-8">
      <h2 className="text-2xl font-bold">লগইন করুন</h2>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="phone" className="text-base">মোবাইল নম্বর</Label>
        <Input id="phone" name="phone" type="tel" inputMode="numeric" autoComplete="username" required placeholder="০১XXXXXXXXX" className="h-14 text-lg" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="pin" className="text-base">পাসওয়ার্ড</Label>
        <Input
          id="pin"
          name="pin"
          type="password"
          autoComplete="current-password"
          required
          placeholder="আপনার পাসওয়ার্ড"
          className="h-14 text-lg"
        />
      </div>
      {error ? (
        <p role="alert" className="rounded-lg bg-out-soft px-3.5 py-2.5 text-out-ink">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="h-14 text-lg font-bold">
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        লগইন করুন
      </Button>
      <p className="text-center text-[15px] text-muted-foreground">পাসওয়ার্ড ভুলে গেলে মালিকের সাথে যোগাযোগ করুন</p>
    </form>
  );
}
