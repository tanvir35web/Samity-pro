import Link from "next/link";
import { Search, SearchX, Users } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PersonPhoto } from "@/components/person-photo";
import { MEMBER_STATUS, PLAN_LABELS } from "@/components/labels";
import { Button } from "@/components/ui/button";
import { listMembers, type MemberFilter } from "@/lib/queries";
import { requireStaff } from "@/lib/session";
import { bn, bnDigits, taka } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "সদস্য তালিকা" };

const FILTERS: { key: MemberFilter; label: string; tone?: string }[] = [
  { key: "all", label: "সবাই" },
  { key: "loan", label: "ঋণ আছে" },
  { key: "overdue", label: "কিস্তি বাকি", tone: "border-loan-line bg-loan-soft text-loan-ink" },
  { key: "pending", label: "অনুমোদনের অপেক্ষায়" },
];

export default async function MembersPage({ searchParams }: PageProps<"/members">) {
  const me = await requireStaff("members");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const filter = (FILTERS.some((f) => f.key === sp.filter) ? sp.filter : "all") as MemberFilter;
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, total, pageSize, overdueIds } = await listMembers(q, filter, page);
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const href = (next: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    const merged = { q, filter, page: 1, ...next };
    if (merged.q) params.set("q", String(merged.q));
    if (merged.filter !== "all") params.set("filter", String(merged.filter));
    if (Number(merged.page) > 1) params.set("page", String(merged.page));
    const s = params.toString();
    return s ? `/members?${s}` : "/members";
  };

  return (
    <>
      <PageHeader
        title="সদস্য তালিকা"
        subtitle={`মোট ${bn(total)} জন সদস্য`}
        actions={
          me.can("newMember") ? (
            <Button asChild className="h-12 px-5 text-base">
              <Link href="/members/new">+ নতুন সদস্য</Link>
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <form action="/members" role="search" className="flex h-13 min-w-[260px] flex-[1_1_320px] items-center gap-2.5 rounded-[10px] border border-input bg-field pr-1.5 pl-3.5">
          <Search className="size-5 text-muted-foreground" aria-hidden="true" />
          {filter !== "all" ? <input type="hidden" name="filter" value={filter} /> : null}
          <input
            type="search"
            name="q"
            defaultValue={q}
            aria-label="সদস্য খুঁজুন"
            placeholder="সদস্য আইডি, নাম বা মোবাইল লিখে খুঁজুন"
            className="min-w-0 flex-1 bg-transparent text-[17px] outline-none"
          />
          <Button type="submit" className="h-10 shrink-0 gap-1.5 px-4 text-base">
            <Search className="size-4" aria-hidden="true" />
            খুঁজুন
          </Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={href({ filter: f.key })}
              aria-current={filter === f.key ? "true" : undefined}
              className={cn(
                "inline-flex h-12 items-center rounded-[10px] border px-4.5 text-base",
                filter === f.key ? "border-brand-deep bg-brand-deep font-semibold text-white" : (f.tone ?? "border-input bg-field"),
              )}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border bg-card">
          {q || filter !== "all" ? (
            <EmptyState
              icon={SearchX}
              tone="amber"
              title="কোনো সদস্য পাওয়া যায়নি"
              description={q ? `“${q}” দিয়ে কোনো সদস্য মেলেনি। বানান বা আইডি আরেকবার দেখে নিন।` : "এই তালিকায় এখন কোনো সদস্য নেই।"}
              action={
                <Button asChild variant="outline" className="h-11 px-5 text-base">
                  <Link href="/members">সব সদস্য দেখুন</Link>
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Users}
              title="এখনো কোনো সদস্য যোগ হয়নি"
              description="সমিতির প্রথম সদস্য যোগ করুন। যোগ করার পর সবাইকে এখানে তালিকা আকারে দেখা যাবে।"
              action={
                me.can("newMember") ? (
                  <Button asChild className="h-11 px-5 text-base">
                    <Link href="/members/new">+ নতুন সদস্য যোগ করুন</Link>
                  </Button>
                ) : null
              }
            />
          )}
        </div>
      ) : (
      <div className="overflow-x-auto rounded-2xl border bg-card px-5 py-2.5">
        <table className="w-full min-w-[720px] text-left text-base">
          <thead>
            <tr className="border-b text-[15px] text-muted-foreground">
              <th scope="col" className="w-[36%] px-1.5 py-3.5 font-semibold">সদস্য</th>
              <th scope="col" className="w-[18%] px-1.5 py-3.5 font-semibold">সঞ্চয়</th>
              <th scope="col" className="w-[16%] px-1.5 py-3.5 text-right font-semibold">মোট জমা</th>
              <th scope="col" className="w-[16%] px-1.5 py-3.5 text-right font-semibold">ঋণ বাকি</th>
              <th scope="col" className="w-[14%] px-1.5 py-3.5"><span className="sr-only">দেখুন</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const overdue = overdueIds.get(m.id);
              return (
                <tr key={m.id} className="border-b last:border-none">
                  <td className="px-1.5 py-3.5">
                    <div className="flex items-center gap-3">
                      <PersonPhoto photoId={m.photoId} name={m.name} className="size-12" tint={overdue ? "bg-out-soft text-out-ink" : undefined} />
                      <div className="flex flex-col leading-snug">
                        <strong className="text-[17px] font-semibold">{m.name}</strong>
                        <span className={cn("text-sm", overdue ? "font-semibold text-out-ink" : "text-muted-foreground")}>
                          {m.code} · {overdue ? `${bn(overdue)}টি কিস্তি বাকি` : bnDigits(m.phone)}
                        </span>
                        {m.status !== "active" ? (
                          <span className={cn("mt-1 w-fit rounded px-2 text-xs font-semibold", MEMBER_STATUS[m.status].className)}>
                            {MEMBER_STATUS[m.status].label}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="px-1.5 py-3.5">{PLAN_LABELS[m.savingsPlan]} ৳{bn(m.savingsAmount)}</td>
                  <td className="px-1.5 py-3.5 text-right font-semibold">{taka(m.savings)}</td>
                  <td className={cn("px-1.5 py-3.5 text-right", m.loanRemaining ? "font-semibold" : "text-muted-foreground")}>
                    {m.loanRemaining ? taka(m.loanRemaining) : "নেই"}
                  </td>
                  <td className="px-1.5 py-3.5 text-right">
                    <Button asChild variant="outline" className="h-10 border-primary text-primary dark:border-brand-ink/40 dark:text-brand-ink">
                      <Link href={`/members/${m.id}`}>দেখুন</Link>
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      )}

      {pages > 1 ? (
        <div className="flex items-center justify-between text-muted-foreground">
          <span>{bn(total)} জনের মধ্যে {bn((page - 1) * pageSize + 1)}–{bn(Math.min(page * pageSize, total))}</span>
          <div className="flex gap-2">
            {page > 1 ? <Button asChild variant="outline" className="h-10"><Link href={href({ page: page - 1 })}>← আগের</Link></Button> : null}
            {page < pages ? <Button asChild variant="outline" className="h-10"><Link href={href({ page: page + 1 })}>পরের →</Link></Button> : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
