import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/** Raw bytes column, used for member and staff photos. */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const staffRole = pgEnum("staff_role", ["owner", "manager", "field"]);
export const savingsPlan = pgEnum("savings_plan", ["daily", "weekly", "monthly"]);
export const memberStatus = pgEnum("member_status", ["pending", "active", "inactive"]);
export const loanFrequency = pgEnum("loan_frequency", ["weekly", "monthly"]);
export const loanStatus = pgEnum("loan_status", ["active", "closed"]);
export const txType = pgEnum("tx_type", [
  "deposit",
  "withdrawal",
  "installment",
  "loan_disbursement",
]);
export const txStatus = pgEnum("tx_status", ["completed", "pending", "rejected"]);

/** Uploaded photos. Kept in the database so they stay behind the login. */
export const files = pgTable("files", {
  id: uuid("id").primaryKey().defaultRandom(),
  mimeType: text("mime_type").notNull(),
  data: bytea("data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
});

/** Owner, managers and field workers. Everyone who can sign in. */
export const staff = pgTable(
  "staff",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    pinHash: text("pin_hash").notNull(),
    role: staffRole("role").notNull(),
    /** Permission keys from src/lib/permissions.ts. Ignored for the owner. */
    permissions: text("permissions").array().notNull().default(sql`'{}'::text[]`),
    active: boolean("active").notNull().default(true),
    fatherName: text("father_name"),
    nid: text("nid"),
    district: text("district"),
    upazila: text("upazila"),
    village: text("village"),
    photoId: uuid("photo_id").references(() => files.id),
    failedLogins: integer("failed_logins").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true, precision: 3 }),
    createdAt: timestamp("created_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("staff_phone_idx").on(t.phone)],
);

export const members = pgTable(
  "members",
  {
    id: serial("id").primaryKey(),
    /** Public member ID printed on the card, e.g. GB-1024. */
    code: text("code").notNull(),
    name: text("name").notNull(),
    fatherName: text("father_name").notNull(),
    motherName: text("mother_name").notNull(),
    nid: text("nid").notNull(),
    phone: text("phone").notNull(),
    address: text("address"),
    photoId: uuid("photo_id").references(() => files.id),
    /** Nominee fields are only filled when NOMINEE_REQUIRED=true (see src/lib/features.ts). */
    nomineeName: text("nominee_name"),
    nomineeRelation: text("nominee_relation"),
    nomineeNid: text("nominee_nid"),
    nomineePhone: text("nominee_phone"),
    nomineePhotoId: uuid("nominee_photo_id").references(() => files.id),
    savingsPlan: savingsPlan("savings_plan").notNull(),
    savingsAmount: integer("savings_amount").notNull(),
    status: memberStatus("status").notNull().default("pending"),
    fieldWorkerId: uuid("field_worker_id").references(() => staff.id),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => staff.id),
    approvedById: uuid("approved_by_id").references(() => staff.id),
    joinedAt: timestamp("joined_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("members_code_idx").on(t.code),
    index("members_phone_idx").on(t.phone),
    index("members_name_idx").on(t.name),
  ],
);

export const loans = pgTable(
  "loans",
  {
    id: serial("id").primaryKey(),
    /** Public loan ID printed on receipts, e.g. LN-2026-0311. */
    code: text("code").notNull(),
    memberId: integer("member_id")
      .notNull()
      .references(() => members.id),
    principal: integer("principal").notNull(),
    serviceChargePct: integer("service_charge_pct").notNull(),
    totalPayable: integer("total_payable").notNull(),
    months: integer("months").notNull(),
    frequency: loanFrequency("frequency").notNull(),
    installmentCount: integer("installment_count").notNull(),
    installmentAmount: integer("installment_amount").notNull(),
    firstDueDate: date("first_due_date", { mode: "string" }).notNull(),
    status: loanStatus("status").notNull().default("active"),
    disbursedById: uuid("disbursed_by_id")
      .notNull()
      .references(() => staff.id),
    createdAt: timestamp("created_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("loans_code_idx").on(t.code), index("loans_member_idx").on(t.memberId)],
);

export const transactions = pgTable(
  "transactions",
  {
    id: serial("id").primaryKey(),
    /** Public transaction ID printed on receipts, e.g. TX-20261214-0043. */
    code: text("code").notNull(),
    memberId: integer("member_id")
      .notNull()
      .references(() => members.id),
    type: txType("type").notNull(),
    amount: integer("amount").notNull(),
    loanId: integer("loan_id").references(() => loans.id),
    installmentNo: integer("installment_no"),
    status: txStatus("status").notNull().default("completed"),
    collectedById: uuid("collected_by_id")
      .notNull()
      .references(() => staff.id),
    approvedById: uuid("approved_by_id").references(() => staff.id),
    createdAt: timestamp("created_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("transactions_code_idx").on(t.code),
    index("transactions_member_idx").on(t.memberId),
    index("transactions_created_idx").on(t.createdAt),
    index("transactions_loan_idx").on(t.loanId),
  ],
);

/** Owner-editable settings, such as the office details printed on cards and receipts. */
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedById: uuid("updated_by_id").references(() => staff.id),
  updatedAt: timestamp("updated_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
});

/** Atomic counters for human-readable IDs (members, loans, daily transactions). */
export const counters = pgTable("counters", {
  key: text("key").primaryKey(),
  value: integer("value").notNull(),
});

export type Staff = typeof staff.$inferSelect;
export type Member = typeof members.$inferSelect;
export type Loan = typeof loans.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
