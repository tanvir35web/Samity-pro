import Link from "next/link";
import { redirect } from "next/navigation";
import { eq, ilike } from "drizzle-orm";
import { Search, SearchX } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PersonPhoto } from "@/components/person-photo";
import { db } from "@/db";
import { members, transactions } from "@/db/schema";
import { findMembers, normaliseQuery } from "@/lib/queries";
import { requireStaff } from "@/lib/session";
import { bnDigits, taka } from "@/lib/format";

export const metadata = { title: "খুঁজুন" };

/** One box for everything: member ID, transaction ID, name or mobile. */
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const me = await requireStaff();
  const q = normaliseQuery(typeof (await searchParams).q === "string" ? String((await searchParams).q) : "");

  if (/^tx-?\d{8}-?\d{4,}$/i.test(q)) {
    const code = q.toUpperCase().replace(/^TX-?(\d{8})-?(\d+)$/, "TX-$1-$2");
    const [tx] = await db.select({ code: transactions.code }).from(transactions).where(eq(transactions.code, code)).limit(1);
    if (tx) redirect(`/receipts/${tx.code}`);
  }
  if (/^gb-?\d+$/i.test(q) && me.can("members")) {
    const code = q.toUpperCase().replace(/^GB-?/, "GB-");
    const [m] = await db.select({ id: members.id }).from(members).where(ilike(members.code, code)).limit(1);
    if (m) redirect(`/members/${m.id}`);
  }

  const results = q && me.can("members") ? await findMembers(q, 20) : [];

  return (
    <>
      <PageHeader title="খোঁজার ফলাফল" subtitle={q ? `“${q}” লিখে খোঁজা হয়েছে` : "উপরের ঘরে সদস্য আইডি, নাম, মোবাইল বা লেনদেন আইডি লিখুন"} />
      {!q ? (
        <EmptyState
          className="rounded-2xl border bg-card"
          icon={Search}
          tone="blue"
          title="কী খুঁজবেন লিখুন"
          description="উপরের খোঁজার ঘরে সদস্য আইডি (যেমন GB-1001), নাম, মোবাইল নম্বর বা লেনদেন আইডি লিখে Enter চাপুন।"
        />
      ) : null}
      {q && results.length === 0 ? (
        <EmptyState
          className="rounded-2xl border bg-card"
          icon={SearchX}
          tone="amber"
          title="কিছু পাওয়া যায়নি"
          description="বানান আরেকবার দেখে নিন। লেনদেন আইডি পুরোটা লিখুন, যেমন TX-20261214-0043।"
        />
      ) : null}
      {results.length > 0 ? (
        <ul className="flex flex-col rounded-2xl border bg-card px-5 py-2">
          {results.map((m) => (
            <li key={m.id} className="border-b last:border-none">
              <Link href={`/members/${m.id}`} className="flex items-center gap-3.5 py-3.5 hover:bg-muted/50">
                <PersonPhoto photoId={m.photoId} name={m.name} />
                <span className="flex flex-1 flex-col leading-snug">
                  <strong className="text-[17px]">{m.name}</strong>
                  <span className="text-sm text-muted-foreground">{m.code} · {bnDigits(m.phone)}</span>
                </span>
                <span className="font-semibold">{taka(m.savings)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
