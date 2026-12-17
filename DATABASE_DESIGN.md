# ডেটাবেস ডিজাইন (Database design)

গ্রাম বাংলা সমিতি প্রো-র ডেটাবেস: PostgreSQL 17, Drizzle ORM দিয়ে লেখা।

- স্কিমা: [`src/db/schema.ts`](src/db/schema.ts)
- মাইগ্রেশন: [`drizzle/`](drizzle/) (`0000_init`, `0001_app_settings`, `0002_optional_nominee`)
- নতুন কলাম বা টেবিল লাগলে `schema.ts` বদলান, তারপর `npm run db:generate` আর `npm run db:migrate`।

**মূল কথা:** লেনদেনই হিসাবের খাতা। সঞ্চয়ের ব্যালান্স আর ঋণের বাকি কোথাও আলাদা করে রাখা হয় না, প্রতিবার `transactions` টেবিল থেকে যোগ করে বের করা হয়, তাই হিসাব কখনো অমিল হয় না।

| | সংখ্যা |
| --- | --- |
| টেবিল | ৭ |
| ফরেন কি (FK) | ১৩ |
| enum টাইপ | ৭ |
| ইনডেক্স | ১০ (৪টি ইউনিক) |

সাধারণ নিয়ম:

- টাকা সব জায়গায় পূর্ণ টাকায় `integer`, পয়সা নেই।
- সময় `timestamptz` (মিলিসেকেন্ড পর্যন্ত); অ্যাপ দেখায় ঢাকার সময়ে (Asia/Dhaka)।
- "বাধ্যতামূলক" মানে কলামটি `NOT NULL`।

## সম্পর্কের ছবি (ER diagram)

```mermaid
erDiagram
    staff ||--o{ members : "মাঠকর্মী / যোগ করেছেন / অনুমোদন"
    staff ||--o{ loans : "ঋণ দিয়েছেন"
    staff ||--o{ transactions : "আদায় / অনুমোদন"
    staff ||--o{ app_settings : "হালনাগাদ"
    members ||--o{ loans : "সদস্যের ঋণ"
    members ||--o{ transactions : "সদস্যের লেনদেন"
    loans ||--o{ transactions : "ঋণ প্রদান ও কিস্তি"
    files |o--o{ staff : "ছবি"
    files |o--o{ members : "ছবি, নমিনির ছবি"

    staff {
        uuid id PK
        text name
        text phone UK
        text pin_hash
        staff_role role
        text_array permissions
        boolean active
        uuid photo_id FK
        int failed_logins
        timestamptz locked_until
    }
    members {
        serial id PK
        text code UK
        text name
        text nid
        text phone
        uuid photo_id FK
        text nominee_name "ঐচ্ছিক"
        savings_plan savings_plan
        int savings_amount
        member_status status
        uuid field_worker_id FK
        uuid created_by_id FK
        uuid approved_by_id FK
    }
    loans {
        serial id PK
        text code UK
        int member_id FK
        int principal
        int total_payable
        int installment_count
        loan_frequency frequency
        loan_status status
        uuid disbursed_by_id FK
    }
    transactions {
        serial id PK
        text code UK
        int member_id FK
        int loan_id FK
        tx_type type
        int amount
        tx_status status
        uuid collected_by_id FK
        uuid approved_by_id FK
    }
    files {
        uuid id PK
        text mime_type
        bytea data
    }
    app_settings {
        text key PK
        text value
        uuid updated_by_id FK
    }
    counters {
        text key PK
        int value
    }
```

`counters` কোনো টেবিলের সাথে যুক্ত নয়। লোগোর ছবি `files`-এ থাকে, আর তার আইডি `app_settings`-এ লেখা হিসেবে (`samity.logoId`); এটা আসল FK নয়।

## টেবিল ও কলাম

### `transactions` — সব টাকার খাতা

সঞ্চয় জমা, উত্তোলন, ঋণ প্রদান, কিস্তি। রসিদ আলাদা রাখা হয় না, এখান থেকেই বানানো হয়।

| কলাম | টাইপ | বাধ্যতামূলক | নোট |
| --- | --- | --- | --- |
| `id` | serial | হ্যাঁ | PK |
| `code` | text | হ্যাঁ | UNIQUE। রসিদের আইডি, যেমন `TX-20261217-0001` |
| `member_id` | integer | হ্যাঁ | FK → `members.id` |
| `type` | tx_type | হ্যাঁ | `deposit` / `withdrawal` / `installment` / `loan_disbursement` |
| `amount` | integer | হ্যাঁ | টাকা, সবসময় ধনাত্মক; দিক বোঝা যায় `type` থেকে |
| `loan_id` | integer | না | FK → `loans.id`; শুধু কিস্তি আর ঋণ প্রদানে |
| `installment_no` | integer | না | কততম কিস্তি |
| `status` | tx_status | হ্যাঁ | ডিফল্ট `completed`; মাঠকর্মীর উত্তোলন `pending` থাকে |
| `collected_by_id` | uuid | হ্যাঁ | FK → `staff.id`, যিনি টাকা নিলেন বা দিলেন |
| `approved_by_id` | uuid | না | FK → `staff.id`, যিনি অনুমোদন দিলেন |
| `created_at` | timestamptz | হ্যাঁ | `now()` |

### `members` — সদস্য

| কলাম | টাইপ | বাধ্যতামূলক | নোট |
| --- | --- | --- | --- |
| `id` | serial | হ্যাঁ | PK |
| `code` | text | হ্যাঁ | UNIQUE। কার্ডের আইডি, যেমন `GB-1001` |
| `name` | text | হ্যাঁ | ইনডেক্স করা |
| `father_name` | text | হ্যাঁ | |
| `mother_name` | text | হ্যাঁ | |
| `nid` | text | হ্যাঁ | একই NID-এ দ্বিতীয় সদস্য কোড আটকায় |
| `phone` | text | হ্যাঁ | ইনডেক্স করা |
| `address` | text | না | |
| `photo_id` | uuid | না | FK → `files.id` |
| `nominee_name` | text | না | শুধু `NOMINEE_REQUIRED=true` হলে চাওয়া হয় |
| `nominee_relation` | text | না | ঐ |
| `nominee_nid` | text | না | ঐ |
| `nominee_phone` | text | না | ঐ |
| `nominee_photo_id` | uuid | না | FK → `files.id` |
| `savings_plan` | savings_plan | হ্যাঁ | `daily` / `weekly` / `monthly` |
| `savings_amount` | integer | হ্যাঁ | প্রতিবার কত টাকা |
| `status` | member_status | হ্যাঁ | ডিফল্ট `pending` |
| `field_worker_id` | uuid | না | FK → `staff.id`, দায়িত্বে থাকা মাঠকর্মী |
| `created_by_id` | uuid | হ্যাঁ | FK → `staff.id`, যিনি যোগ করলেন |
| `approved_by_id` | uuid | না | FK → `staff.id`, যিনি অনুমোদন দিলেন |
| `joined_at` | timestamptz | হ্যাঁ | `now()` |

### `loans` — ঋণ

হিসাব ঋণ দেওয়ার সময় একবার করে রাখা হয়; পরে সার্ভিস চার্জ বদলালেও পুরোনো ঋণ বদলায় না।

| কলাম | টাইপ | বাধ্যতামূলক | নোট |
| --- | --- | --- | --- |
| `id` | serial | হ্যাঁ | PK |
| `code` | text | হ্যাঁ | UNIQUE। যেমন `LN-2026-0001` |
| `member_id` | integer | হ্যাঁ | FK → `members.id`, ইনডেক্স করা |
| `principal` | integer | হ্যাঁ | মূল ঋণ |
| `service_charge_pct` | integer | হ্যাঁ | ঋণ দেওয়ার দিনের হার, যেমন 25 |
| `total_payable` | integer | হ্যাঁ | মূল + সার্ভিস চার্জ |
| `months` | integer | হ্যাঁ | ৬ বা ১২ |
| `frequency` | loan_frequency | হ্যাঁ | `weekly` / `monthly` |
| `installment_count` | integer | হ্যাঁ | সাপ্তাহিকে বছরে ৫০টি |
| `installment_amount` | integer | হ্যাঁ | প্রতি কিস্তি |
| `first_due_date` | date | হ্যাঁ | প্রথম কিস্তির তারিখ |
| `status` | loan_status | হ্যাঁ | ডিফল্ট `active`; পুরো শোধ হলে `closed` |
| `disbursed_by_id` | uuid | হ্যাঁ | FK → `staff.id` |
| `created_at` | timestamptz | হ্যাঁ | `now()` |

### `staff` — কর্মী (যারা লগইন করে)

| কলাম | টাইপ | বাধ্যতামূলক | নোট |
| --- | --- | --- | --- |
| `id` | uuid | হ্যাঁ | PK, `gen_random_uuid()` |
| `name` | text | হ্যাঁ | |
| `phone` | text | হ্যাঁ | UNIQUE। লগইনের নম্বর |
| `pin_hash` | text | হ্যাঁ | পাসওয়ার্ডের bcrypt হ্যাশ (cost 12) |
| `role` | staff_role | হ্যাঁ | `owner` / `manager` / `field` |
| `permissions` | text[] | হ্যাঁ | অনুমতির তালিকা, ডিফল্ট `'{}'`; মালিকের ক্ষেত্রে উপেক্ষা |
| `active` | boolean | হ্যাঁ | ডিফল্ট `true`; `false` হলে পরের অনুরোধেই লগইন বন্ধ |
| `father_name` | text | না | |
| `nid` | text | না | |
| `district` | text | না | |
| `upazila` | text | না | |
| `village` | text | না | |
| `photo_id` | uuid | না | FK → `files.id` |
| `failed_logins` | integer | হ্যাঁ | ডিফল্ট 0; ৫ বার ভুলে লক |
| `locked_until` | timestamptz | না | লক থাকবে এই সময় পর্যন্ত (১৫ মিনিট) |
| `created_at` | timestamptz | হ্যাঁ | `now()` |

### `files` — ছবি

সদস্য, নমিনি, কর্মীর ছবি আর সমিতির লোগো। ডেটাবেসেই থাকে, যেন লগইন ছাড়া কেউ না দেখে (লোগো বাদে)।

| কলাম | টাইপ | বাধ্যতামূলক | নোট |
| --- | --- | --- | --- |
| `id` | uuid | হ্যাঁ | PK, `gen_random_uuid()` |
| `mime_type` | text | হ্যাঁ | `image/jpeg`, `image/png` বা `image/webp`, ফাইলের বাইট দেখে ঠিক করা |
| `data` | bytea | হ্যাঁ | ছবির বাইট, সর্বোচ্চ ২ MB |
| `created_at` | timestamptz | হ্যাঁ | `now()` |

### `app_settings` — মালিকের সেটিং

key-value আকারে। এখন চারটি key: `samity.name`, `samity.address`, `samity.phone`, `samity.logoId`। খালি মান মানে ডিফল্ট ব্যবহার হবে।

| কলাম | টাইপ | বাধ্যতামূলক | নোট |
| --- | --- | --- | --- |
| `key` | text | হ্যাঁ | PK |
| `value` | text | হ্যাঁ | |
| `updated_by_id` | uuid | না | FK → `staff.id` |
| `updated_at` | timestamptz | হ্যাঁ | `now()` |

### `counters` — আইডির ক্রমিক নম্বর

এক কমান্ডে বাড়ানো হয় (`INSERT … ON CONFLICT DO UPDATE … RETURNING`), তাই একসাথে দুজন সংরক্ষণ করলেও নম্বর মেলে না।

| কলাম | টাইপ | বাধ্যতামূলক | নোট |
| --- | --- | --- | --- |
| `key` | text | হ্যাঁ | PK। `member`, `loan:2026`, `tx:20261217` |
| `value` | integer | হ্যাঁ | শেষ দেওয়া নম্বর; সদস্য শুরু 1001, ঋণ ও লেনদেন 1 থেকে |

## Enum টাইপ

| Enum | মান | কী বোঝায় |
| --- | --- | --- |
| `staff_role` | `owner`, `manager`, `field` | কর্মীর পদ |
| `member_status` | `pending`, `active`, `inactive` | সদস্যের অবস্থা |
| `savings_plan` | `daily`, `weekly`, `monthly` | জমার নিয়ম |
| `loan_frequency` | `weekly`, `monthly` | কিস্তির সময় |
| `loan_status` | `active`, `closed` | ঋণের অবস্থা |
| `tx_type` | `deposit`, `withdrawal`, `installment`, `loan_disbursement` | লেনদেনের ধরন |
| `tx_status` | `completed`, `pending`, `rejected` | লেনদেনের অবস্থা |

## ইনডেক্স

প্রাইমারি কি ছাড়া:

| নাম | টেবিল (কলাম) | ধরন | কেন |
| --- | --- | --- | --- |
| `staff_phone_idx` | staff (phone) | ইউনিক | একটি নম্বরে একজনই কর্মী; লগইনে খোঁজা |
| `members_code_idx` | members (code) | ইউনিক | `GB-…` দিয়ে খোঁজা |
| `members_phone_idx` | members (phone) | সাধারণ | মোবাইল দিয়ে খোঁজা |
| `members_name_idx` | members (name) | সাধারণ | নাম দিয়ে খোঁজা |
| `loans_code_idx` | loans (code) | ইউনিক | `LN-…` আইডি |
| `loans_member_idx` | loans (member_id) | সাধারণ | সদস্যের চলমান ঋণ |
| `transactions_code_idx` | transactions (code) | ইউনিক | `TX-…` দিয়ে রসিদ খোঁজা |
| `transactions_member_idx` | transactions (member_id) | সাধারণ | ব্যালান্স ও সদস্যের লেনদেন |
| `transactions_loan_idx` | transactions (loan_id) | সাধারণ | ঋণের কত শোধ হলো |
| `transactions_created_idx` | transactions (created_at) | সাধারণ | দিন, সপ্তাহ, মাসের হিসাব |

## যে নিয়মগুলো কোডে রাখা

এগুলো সার্ভার অ্যাকশনে ([`src/app/actions/`](src/app/actions/)) একটি ডেটাবেস ট্রানজ্যাকশনের ভেতরে চলে।

| নিয়ম | কীভাবে |
| --- | --- |
| সঞ্চয়ের ব্যালান্স হিসাব করে বের হয় | `completed` অবস্থার `deposit` যোগ, `withdrawal` বিয়োগ |
| একসাথে দুটি উত্তোলনে ব্যালান্স ছাড়ায় না | উত্তোলনের আগে সদস্যের সারি `SELECT … FOR UPDATE` দিয়ে লক, তারপর ব্যালান্স মিলানো |
| একজন সদস্যের একটিই চলমান ঋণ | নতুন ঋণের আগে সদস্যের সারি লক করে `active` ঋণ আছে কিনা দেখা |
| কিস্তি পুরো শোধ হলে ঋণ নিজে বন্ধ | বাকির বেশি কিস্তি নেওয়া যায় না; শেষ কিস্তিতে `loans.status = closed` (ঋণের সারি লক করে) |
| মাঠকর্মীর উত্তোলন অনুমোদনের অপেক্ষায় | `status = pending`, ম্যানেজার অনুমোদন দিলে `completed`; ততক্ষণ ব্যালান্সে গোনা হয় না |
| অনুমোদন ছাড়া সদস্য লেনদেন করতে পারে না | `members.status` `active` না হলে জমা বা ঋণ ফিরিয়ে দেওয়া হয় |
| ঋণ দিলে লেনদেনও তৈরি হয় | `loans`-এ সারি আর `transactions`-এ `loan_disbursement` একই ট্রানজ্যাকশনে |
| আইডির ধরন | `TX-YYYYMMDD-####` ঢাকার তারিখে প্রতিদিন নতুন করে; `LN-YYYY-####` প্রতি বছর; `GB-####` চলতেই থাকে |
| ছবি যাচাই করে রাখা | শুধু আসল JPEG, PNG, WebP (বাইট দেখে), ২ MB পর্যন্ত; `/api/files` শুধু লগইন করা কর্মীকে দেয়, লোগো `/api/logo` সবার জন্য |
| পাসওয়ার্ড শুধু হ্যাশ হিসেবে | bcrypt cost 12; ৫ বার ভুলে ১৫ মিনিট লক; বাংলা সংখ্যা ইংরেজিতে বদলে তারপর হ্যাশ |

## উন্নতির সুযোগ (এখনো করা হয়নি)

| বিষয় | প্রস্তাব |
| --- | --- |
| চলমান ঋণ একটিই, ডেটাবেসেও | `loans (member_id) WHERE status = 'active'`-এর ওপর partial unique index |
| টাকার পরিমাণ ধনাত্মক | `amount`, `principal`, `savings_amount`-এ `CHECK (> 0)` |
| NID ইউনিক | `members.nid`-এ ইউনিক ইনডেক্স; এখন একই মুহূর্তে দুটি অনুরোধে ফসকাতে পারে |
| পুরোনো ছবি জমে থাকে | নতুন ছবি বা লোগো দিলে আগেরটা `files`-এ থেকে যায়; অব্যবহৃত ছবি মোছার স্ক্রিপ্ট |
| মুছে ফেলার নিয়ম নেই | FK-গুলো `ON DELETE NO ACTION`; অ্যাপ এখন কিছু মোছে না, পরে মোছার সুবিধা এলে আগে ঠিক করতে হবে |

Drizzle নিজের মাইগ্রেশনের হিসাব আলাদা `drizzle.__drizzle_migrations` টেবিলে রাখে; সেটা এখানে গোনা হয়নি।
