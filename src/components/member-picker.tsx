"use client";

import { useEffect, useId, useState } from "react";
import { Loader2, Search, UserSearch, X } from "lucide-react";
import { PersonPhoto } from "@/components/person-photo";
import { PLAN_LABELS } from "@/components/labels";
import { bn, taka } from "@/lib/format";

export type PickedMember = {
  id: number;
  code: string;
  name: string;
  phone: string;
  status: "pending" | "active" | "inactive";
  savingsPlan: "daily" | "weekly" | "monthly";
  savingsAmount: number;
  photoId: string | null;
  savings: number;
};

/** Search by member ID, name or mobile and pick one member. */
export function MemberPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: PickedMember | null;
  onChange: (m: PickedMember | null) => void;
}) {
  const id = useId();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PickedMember[]>([]);
  const [loading, setLoading] = useState(false);
  // The query the current results belong to, so "not found" never shows for text still being typed.
  const [resultsFor, setResultsFor] = useState("");

  useEffect(() => {
    if (value || q.trim().length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/members/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        setResults(res.ok ? await res.json() : []);
        setResultsFor(q);
      } catch {
        // Aborted: a newer query is on its way. Offline: stop waiting and show the empty state.
        if (!ctrl.signal.aborted) {
          setResults([]);
          setResultsFor(q);
        }
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, value]);

  const searching = !value && q.trim().length >= 2;
  const waiting = searching && (loading || resultsFor !== q);
  const shown = searching && !waiting ? results : [];

  if (value) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-base font-semibold">{label}</span>
        <div className="flex items-center gap-3.5 rounded-xl border border-tint-green bg-savings-soft p-3.5">
          <PersonPhoto photoId={value.photoId} name={value.name} className="size-13 text-xl" />
          <div className="flex min-w-0 flex-1 flex-col leading-snug">
            <strong className="text-lg">{value.name}</strong>
            <span className="text-[15px] text-muted-foreground">
              {value.code} · মোট জমা {taka(value.savings)} · {PLAN_LABELS[value.savingsPlan]} ৳{bn(value.savingsAmount)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => { onChange(null); setQ(""); }}
            className="inline-flex size-11 items-center justify-center rounded-lg hover:bg-field"
            aria-label="অন্য সদস্য বেছে নিন"
          >
            <X className="size-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor={id} className="text-base font-semibold">{label}</label>
      <div className="flex h-13 items-center gap-2.5 rounded-[10px] border border-input bg-field px-3.5 focus-within:ring-[3px] focus-within:ring-ring/50">
        <Search className="size-5 text-muted-foreground" aria-hidden="true" />
        <input
          id={id}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="সদস্য আইডি, নাম বা মোবাইল"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-[17px] outline-none"
        />
        {loading ? <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden="true" /> : null}
      </div>
      {waiting ? (
        <div
          className="absolute top-full z-20 mt-1 flex w-full items-center justify-center gap-2.5 rounded-xl border bg-field py-5 text-muted-foreground shadow-lg"
          role="status"
          aria-busy="true"
        >
          <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" />
          খোঁজা হচ্ছে…
        </div>
      ) : shown.length > 0 ? (
        <ul className="absolute top-full z-20 mt-1 w-full overflow-hidden rounded-xl border bg-field shadow-lg">
          {shown.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => onChange(m)}
                className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-muted"
              >
                <PersonPhoto photoId={m.photoId} name={m.name} className="size-10" />
                <span className="flex flex-col leading-snug">
                  <strong>{m.name}</strong>
                  <span className="text-sm text-muted-foreground">{m.code}{m.status !== "active" ? " · অনুমোদনের অপেক্ষায়" : ""}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {searching && !waiting && shown.length === 0 ? (
        <div role="status" className="absolute top-full z-20 mt-1 flex w-full items-center gap-3.5 rounded-xl border bg-field p-3.5 shadow-lg">
          <span className="relative inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-loan-soft text-loan-ink">
            <UserSearch className="size-6" aria-hidden="true" />
            <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-brand-gold" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-snug">
            <strong className="text-[17px] text-loan-ink">কোনো সদস্য পাওয়া যায়নি</strong>
            <span className="text-sm text-muted-foreground">আইডি, নাম বা মোবাইল নম্বর আরেকবার দেখে লিখুন</span>
          </span>
        </div>
      ) : null}
    </div>
  );
}
