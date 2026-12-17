import { PageHeader } from "@/components/page-header";
import { nomineeEnabled } from "@/lib/features";
import { requireStaff } from "@/lib/session";
import { NewMemberForm } from "./new-member-form";

export const metadata = { title: "নতুন সদস্য" };

export default async function NewMemberPage() {
  const me = await requireStaff("newMember");
  return (
    <>
      <PageHeader title="নতুন সদস্য যোগ করুন" subtitle="তারকা (*) চিহ্নিত ঘরগুলো অবশ্যই পূরণ করুন" />
      <NewMemberForm autoApproved={me.can("approvals")} withNominee={nomineeEnabled()} />
    </>
  );
}
