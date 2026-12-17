# গ্রাম বাংলা সমিতি প্রো (Gram Bangla Samity Pro)

A simple, Bengali-language management system for a village savings and loan samity: members, savings deposits and withdrawals, loans and instalments, staff with role-based access, printable member cards and receipts.

Built with Next.js 16 (App Router, server actions), PostgreSQL with Drizzle ORM, Auth.js v5 and shadcn/ui on Tailwind CSS 4.

## What it does

| Screen | Path | Who sees it (default) |
| --- | --- | --- |
| Login (mobile number + password) | `/login` | Everyone |
| Dashboard | `/` | Owner, managers |
| Member list, search and filters | `/members` | All staff |
| New member (photo, NID, savings plan; nominee only when `NOMINEE_REQUIRED=true`) | `/members/new` | All staff |
| Member profile, approval | `/members/[id]` | All staff |
| Printable member card | `/members/[id]/card` | All staff |
| Savings deposit and withdrawal | `/savings` | All staff |
| Give loans, collect instalments | `/loans` | Managers give loans; all staff collect |
| All transactions with member, week and month filters | `/transactions` | Owner, managers |
| Printable receipts | `/receipts/[TX-code]` | Staff who handle money |
| Staff management and permissions | `/staff` | Owner only |
| My profile (click your name, top right). The owner edits their own name, photo, mobile number and password, and the samity's name, logo, address and office phone | `/profile` | Everyone (editing: owner only) |
| Search by member ID, name, mobile or transaction ID | `/search` | All staff |

Every money action asks for confirmation in a dialog before it is saved, then shows the transaction ID and a link to print the receipt.

### Rules built in

- **Roles:** one owner (super admin) can do everything. Managers and field workers get the permissions the owner ticks on the staff screen. Defaults are in `src/lib/permissions.ts`.
- **Nominee:** off by default. Set `NOMINEE_REQUIRED=true` in `.env.local` and restart the server to ask for a nominee when adding a member and show it on the member page and card. Nominee details already saved are kept either way.
- **Member approval:** members added by a field worker start as "pending" until an owner or manager approves them. Pending members cannot deposit or take loans.
- **Withdrawals:** a field worker's withdrawal is saved as a request; it only counts once a manager approves it. Nobody can withdraw more than the member's balance.
- **Loans:** one active loan per member. Service charge is a flat percentage (`LOAN_SERVICE_CHARGE_PCT`, default 25%). Weekly loans use 50 instalments a year (6 months = 25, 12 months = 50). A loan closes automatically when fully paid.
- **IDs:** members `GB-1001`, loans `LN-2026-0001`, transactions `TX-20261217-0001` (restarts daily, Dhaka time). These are printed on cards and receipts and can be typed into the search box.
- **Receipts** are not stored separately. They are rebuilt from the transaction, so any receipt can be reprinted from its transaction ID.
- **Login safety:** passwords can use any letters, digits or symbols, at least 8 characters and at most 72 bytes, with no spaces at the start or end. Bengali digits count the same as English digits. Passwords are hashed with bcrypt (the database column is still called `pin_hash`). Five wrong passwords lock the account for 15 minutes. Turning a staff account off takes effect on their next request.
- **Photos** are stored in PostgreSQL and served only to signed-in staff. Only real JPEG, PNG or WebP files up to 2 MB are accepted.

## Running it locally

You need Node.js 20.9 or later and PostgreSQL 14 or later.

```bash
npm install
cp .env.example .env.local        # then edit .env.local
npx auth secret                   # writes AUTH_SECRET into .env.local
npm run db:migrate                # creates the tables
npm run db:owner                  # creates the owner from OWNER_NAME / OWNER_PHONE / OWNER_PIN
npm run dev                       # http://localhost:3000
```

Sign in with the owner's mobile number and password (`OWNER_PIN`), then open **কর্মী ব্যবস্থাপনা** to add managers and field workers.

After creating the owner, remove `OWNER_PIN` from `.env.local`.

### Running everything with Docker (database, app and database UI)

Needs only Docker Desktop. One command starts four containers:

| Service | What it is | Address |
| --- | --- | --- |
| `db` | PostgreSQL 17; data kept in a Docker volume | `localhost:5432` (this computer only) |
| `migrate` | Creates or updates the tables, then stops | |
| `app` | The app (production build) | http://localhost:3000 |
| `adminer` | Database UI in the browser, like phpMyAdmin | http://localhost:8080 |

```bash
cp .env.docker.example .env      # then fill in POSTGRES_PASSWORD, AUTH_SECRET and OWNER_*
docker compose up -d --build     # first build takes a few minutes
docker compose run --rm migrate npm run db:owner   # once, on a new database
```

Then remove `OWNER_PIN` from `.env`. Every port listens on this computer only (127.0.0.1).

Adminer sign-in: System **PostgreSQL**, Server **db**, and `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB` from `.env`. Adminer can change and delete data: use it to look, and make changes through the app.

Everyday commands:

```bash
docker compose up -d --build     # start, or rebuild after code changes
docker compose stop              # stop everything (data is kept)
docker compose logs -f app       # app log
docker compose run --rm migrate npx tsx scripts/seed-members.ts   # 10 sample members (testing only)
```

`docker compose down` removes the containers but keeps the data volume. `docker compose down -v` **deletes the database**.

You can still develop with `npm run dev` while the `db` container runs: point `DATABASE_URL` in `.env.local` at `localhost:5432` with the same user and password, and stop the `app` container first (`docker compose stop app`) so port 3000 is free.

### Trying it with sample data

On an empty database (owner only), this adds five sample staff, ten members, three running loans and two months of transactions. The sample staff passwords are random 8-digit numbers, printed once in the terminal.

```bash
npm run db:demo
```

Do not run this against real data. The script refuses if any members already exist.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript checks |
| `npm run db:generate` | Create a new migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:owner` | Create the owner account (once) |
| `npm run db:demo` | Add sample data to an empty database |

## Database design

Tables, columns, relationships, indexes and the rules kept in code: see [DATABASE_DESIGN.md](DATABASE_DESIGN.md).

## Project layout

```
src/
  app/
    (app)/            signed-in screens (dashboard, members, savings, loans, transactions, staff, receipts, search)
    actions/          server actions: every write checks permissions on the server
    api/              photo serving, member lookup, Auth.js routes
    login/
  components/         app shell, pickers, shared UI; components/ui is shadcn/ui
  db/                 Drizzle schema and client
  lib/                permissions, session guards, queries, dates (Asia/Dhaka), Bengali number formatting
  auth.ts, auth.config.ts, proxy.ts
drizzle/              SQL migrations
scripts/              owner creation and sample data
```

## Before going live

- Use a strong, unique `AUTH_SECRET` and serve the app over HTTPS only.
- Set `APP_URL` to the site's public address (for example `https://samity.example.com`) so shared links show the right preview. A shared link shows the samity name, a short description and a 1200×630 picture of the logo (`/api/og`, served without a login like `/api/logo`). Upload the logo as PNG or JPG for it to appear in the preview; a WebP logo shows the default mark there. The site stays out of search results (`noindex`).
- The app stores members' and staff names, mobile numbers, NIDs and photos. Restrict database access, take regular encrypted backups, and check your obligations under Bangladesh's data protection rules before putting real member data in.
- Set the samity name, logo, address and office phone under **আমার প্রোফাইল → সমিতির তথ্য**. The name and logo show on every page, the login page, member cards and receipts; the address and phone are printed on cards and receipts. (`SAMITY_ADDRESS` and `SAMITY_PHONE` in `.env.local` are used until these are saved.) The logo is served without a login at `/api/logo/<id>` because the login page shows it; no other file is served there.
- Review the default permissions and the 25% service charge to match your samity's rules.

## Not included yet

- Cash book or office expenses
- Profit sharing on savings
- SMS notifications
- Reports beyond the transaction totals (daily closing, field-worker collection reports)
- Rescheduling or writing off a loan, and editing or reversing a transaction after it is saved
