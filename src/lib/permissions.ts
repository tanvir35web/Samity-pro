/**
 * Role-based access control.
 * The owner can do everything. Managers and field workers get the
 * permission keys stored on their staff record, which the owner edits.
 */
export const PERMISSIONS = [
  { key: "dashboard", label: "ড্যাশবোর্ড" },
  { key: "members", label: "সদস্য তালিকা ও প্রোফাইল" },
  { key: "newMember", label: "নতুন সদস্য যোগ" },
  { key: "savings", label: "সঞ্চয় জমা ও উত্তোলন" },
  { key: "installments", label: "কিস্তি নেওয়া" },
  { key: "giveLoan", label: "ঋণ দেওয়া" },
  { key: "approvals", label: "সদস্য ও উত্তোলন অনুমোদন" },
  { key: "transactions", label: "সব লেনদেন" },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];
/** "staff" is owner-only and cannot be granted. */
export type Capability = PermissionKey | "staff";

export const PERMISSION_KEYS = PERMISSIONS.map((p) => p.key) as PermissionKey[];

export const ROLE_LABELS = {
  owner: "মালিক",
  manager: "ম্যানেজার",
  field: "মাঠকর্মী",
} as const;

export type Role = keyof typeof ROLE_LABELS;

export const ROLE_DEFAULTS: Record<Exclude<Role, "owner">, PermissionKey[]> = {
  manager: [
    "dashboard",
    "members",
    "newMember",
    "savings",
    "installments",
    "giveLoan",
    "approvals",
    "transactions",
  ],
  field: ["members", "newMember", "savings", "installments"],
};

export function hasCapability(
  user: { role: Role; permissions: string[] },
  cap: Capability,
): boolean {
  if (user.role === "owner") return true;
  if (cap === "staff") return false;
  return user.permissions.includes(cap);
}

export function sanitisePermissions(keys: string[]): PermissionKey[] {
  return PERMISSION_KEYS.filter((k) => keys.includes(k));
}
