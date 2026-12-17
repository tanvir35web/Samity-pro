"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { approveMember } from "@/app/actions/members";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function ApproveMemberButton({ memberId, name }: { memberId: number; name: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <AlertDialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
      <AlertDialogTrigger asChild>
        <Button className="h-13 px-6 text-[17px] font-bold">সদস্য অনুমোদন করুন</Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-2xl">{name}-কে অনুমোদন করবেন?</AlertDialogTitle>
          <AlertDialogDescription className="text-[17px]">
            নাম, এনআইডি আর ছবি যাচাই করেছেন তো? অনুমোদনের পর সদস্য টাকা জমা দিতে ও ঋণ নিতে পারবেন।
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="grid grid-cols-2 gap-2.5">
          <AlertDialogCancel disabled={pending} className="h-13 text-[17px]">বাতিল</AlertDialogCancel>
          <Button
            disabled={pending}
            className="h-13 text-[17px] font-bold"
            onClick={() =>
              start(async () => {
                const res = await approveMember(memberId);
                setOpen(false);
                if (res.ok) toast.success("সদস্য অনুমোদিত হয়েছে");
                else toast.error(res.error);
              })
            }
          >
            হ্যাঁ, অনুমোদন করুন
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
