"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";

export async function login(_prev: string | null, formData: FormData): Promise<string | null> {
  try {
    await signIn("credentials", {
      phone: String(formData.get("phone") ?? ""),
      pin: String(formData.get("pin") ?? ""),
      redirectTo: "/",
    });
    return null;
  } catch (error) {
    if (error instanceof AuthError) {
      const code = (error as AuthError & { code?: string }).code;
      if (code === "locked") return "অনেকবার ভুল পাসওয়ার্ড দেওয়া হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।";
      return "মোবাইল নম্বর বা পাসওয়ার্ড ভুল হয়েছে।";
    }
    // signIn signals success by throwing a redirect, which must reach Next.js.
    throw error;
  }
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}
