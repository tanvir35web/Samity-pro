import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getActiveLoans, getDueLoans } from "@/lib/queries";
import { serviceChargePct } from "@/lib/settings";
import { requireStaff } from "@/lib/session";
import { bn } from "@/lib/format";
import { LoanForm } from "./loan-form";
import { DueList } from "./due-list";

export const metadata = { title: "ঋণ ও কিস্তি" };

export default async function LoansPage({ searchParams }: PageProps<"/loans">) {
  const me = await requireStaff();
  const canGive = me.can("giveLoan");
  const canCollect = me.can("installments");
  if (!canGive && !canCollect) redirect("/no-access");
  const sp = await searchParams;
  const collectId = Number(sp.collect);
  const [due, active] = await Promise.all([getDueLoans(), getActiveLoans()]);
  // A loan opened from a member's profile may not be due yet; still allow collecting it.
  const preselected = Number.isInteger(collectId) ? active.find((l) => l.id === collectId) ?? null : null;
  const list = preselected && !due.some((d) => d.id === preselected.id) ? [preselected, ...due] : due;

  return (
    <>
      <PageHeader title="ঋণ ও কিস্তি" subtitle={`${bn(active.length)} জন সদস্যের ঋণ চলছে`} />
      <section className="flex flex-wrap items-start gap-5">
        {canGive ? (
          <div className="flex-[1_1_420px]">
            <LoanForm serviceChargePct={serviceChargePct()} />
          </div>
        ) : null}
        {canCollect ? (
          <div className="flex-[1_1_380px]">
            <DueList loans={list} openLoanId={preselected?.id ?? null} />
          </div>
        ) : null}
      </section>
    </>
  );
}
