export const TX_LABELS = {
  deposit: { label: "সঞ্চয় জমা", className: "bg-savings-soft text-savings-ink", sign: "+ " },
  installment: { label: "কিস্তি", className: "bg-loan-soft text-loan-ink", sign: "+ " },
  withdrawal: { label: "উত্তোলন", className: "bg-out-soft text-out-ink", sign: "− " },
  loan_disbursement: { label: "ঋণ দেওয়া", className: "bg-info-soft text-info-ink", sign: "" },
} as const;

export const PLAN_LABELS = { daily: "প্রতিদিন", weekly: "প্রতি সপ্তাহে", monthly: "প্রতি মাসে" } as const;

export const MEMBER_STATUS = {
  active: { label: "সক্রিয়", className: "bg-primary text-primary-foreground" },
  pending: { label: "অনুমোদনের অপেক্ষায়", className: "bg-loan-soft text-loan-ink" },
  inactive: { label: "বন্ধ", className: "bg-muted text-muted-foreground" },
} as const;
