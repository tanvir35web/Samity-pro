import { ShieldAlert } from "lucide-react";

export const metadata = { title: "অনুমতি নেই" };

export default function NoAccessPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border bg-card p-10 text-center">
      <ShieldAlert className="size-12 text-loan" aria-hidden="true" />
      <h1 className="text-2xl font-bold">এই পেজ দেখার অনুমতি আপনার নেই</h1>
      <p className="max-w-md text-muted-foreground">দরকার হলে সমিতির মালিকের কাছে অনুমতি চেয়ে নিন। বাঁ পাশের মেনু থেকে আপনার কাজের পেজে যান।</p>
    </div>
  );
}
