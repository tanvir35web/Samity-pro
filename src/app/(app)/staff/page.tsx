import { PageHeader } from "@/components/page-header";
import { listStaff } from "@/lib/queries";
import { PERMISSIONS, ROLE_DEFAULTS, ROLE_LABELS } from "@/lib/permissions";
import { requireStaff } from "@/lib/session";
import { bn } from "@/lib/format";
import { StaffManager } from "./staff-manager";

export const metadata = { title: "কর্মী ব্যবস্থাপনা" };

export default async function StaffPage() {
  const me = await requireStaff("staff");
  const people = await listStaff();
  const managers = people.filter((p) => p.role === "manager").length;
  const field = people.filter((p) => p.role === "field").length;

  return (
    <>
      <StaffManager
        meId={me.id}
        people={people}
        header={
          <PageHeader
            title="কর্মী ব্যবস্থাপনা"
            subtitle={`মালিক ১ জন · ম্যানেজার ${bn(managers)} জন · মাঠকর্মী ${bn(field)} জন`}
          />
        }
      />

      <section className="flex flex-col gap-3 rounded-2xl border bg-card p-5.5">
        <div>
          <h2 className="text-[22px] font-bold">কে কী দেখতে পারবেন (সাধারণ নিয়ম)</h2>
          <p className="text-[15px] text-muted-foreground">নতুন কর্মী খুললে তার পদ অনুযায়ী এগুলো নিজে থেকে টিক হয়ে যাবে, পরে বদলানো যাবে</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-base">
            <thead>
              <tr className="bg-muted text-[15px] text-muted-foreground">
                <th scope="col" className="w-[46%] px-2 py-3 font-semibold">পেজ / কাজ</th>
                <th scope="col" className="w-[18%] px-2 py-3 text-center font-semibold">{ROLE_LABELS.owner}</th>
                <th scope="col" className="w-[18%] px-2 py-3 text-center font-semibold">{ROLE_LABELS.manager}</th>
                <th scope="col" className="w-[18%] px-2 py-3 text-center font-semibold">{ROLE_LABELS.field}</th>
              </tr>
            </thead>
            <tbody>
              {[...PERMISSIONS, { key: "staff" as const, label: "কর্মী ব্যবস্থাপনা" }].map((p) => (
                <tr key={p.key} className="border-b last:border-none">
                  <th scope="row" className="px-2 py-2.5 font-normal">{p.label}</th>
                  <td className="px-2 py-2.5 text-center font-bold text-primary">✓</td>
                  {(["manager", "field"] as const).map((r) => (
                    <td key={r} className="px-2 py-2.5 text-center">
                      {(ROLE_DEFAULTS[r] as string[]).includes(p.key) ? (
                        <span className="font-bold text-primary">✓</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
