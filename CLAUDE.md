# KJ Leads — rules for Claude and anyone editing this repo

@AGENTS.md

## Hard rules (from Jay)

1. **Secrets.** Never ask for, read, print, log or store `DATABASE_URL`, `AUTH_SECRET`,
   `SEED_ADMIN_PASSWORD` or any password/token. Never open or cat `.env.local` or any `.env*`
   file. Jay types secrets into `.env.local` and Vercel himself. Code reads them from
   `process.env` only and must never echo them.
2. **Migrations are additive only.** Add tables/columns/indexes; never drop, rename or change
   the type of existing ones. Generate with `npm run db:generate`, commit the SQL in `drizzle/`.
   **Jay runs `npm run db:migrate` by hand.** Never run migrations against his database.
3. **Before saying "done"** run and pass all three:
   `npx tsc --noEmit` · `npx eslint` · `npx next build`
4. **git push is Jay's action.** Commit locally; push only when Jay explicitly says so, and
   never to `main`.
5. `data/` and `.env*` are git-ignored. Backups in `data/` contain real client data: never
   commit, print or paste their contents. Import reports show counts and old ids only.

## Stack

Next.js 16 (App Router, Server Actions, Turbopack), React 19, TypeScript, Tailwind v4,
Drizzle ORM + `postgres` driver on Neon Postgres, hosted on Vercel.
Auth: bcryptjs password hashes + HMAC-signed session cookie (`AUTH_SECRET`), no auth library.
No large extra packages (the Excel export is a small built-in writer in `src/lib/xlsx.ts`).

## Conventions

- Every page calls `requireUser()` / `requireAdmin()`; every Server Action does too.
- Business rules live in `src/lib/crm.ts` (follow-up rules, delivery/stop rule, Today queries).
- Enum-like values are stored as text and listed in `src/lib/constants.ts`.
- "Today" and all dates are India time (`Asia/Kolkata`), stored as `YYYY-MM-DD` strings.
- WhatsApp numbers are stored normalised as `+<countrycode><digits>` (`src/lib/phone.ts`).
- Mobile first: check layouts at phone width.
- Next.js 16 differs from older versions: read `node_modules/next/dist/docs/` before using an
  unfamiliar API. Cache Components are off on purpose (all pages are live data behind login).

## Later phases (schema is ready, not built)

- 360dialog WhatsApp Coexistence webhooks: look up client by `clients.whatsapp` (unique),
  create if new (`source = 'whatsapp'`), store messages as activities with
  `source = 'whatsapp'`, `external_id = <message id>` (unique together, so retries are safe)
  and the payload in `activities.raw`.
- TradeIndia leads from Google Sheet: `clients.source = 'tradeindia'`,
  `clients.external_refs.tradeindia = <lead id>`.
- Gmail inquiries: activities with `channel = 'Email'`, `source = 'gmail'`,
  `external_id = <gmail message id>`.
- Claude API to sort replies / draft messages: read activities, write `interest` and
  `needs_review`; drafts can go into `templates` or a new additive table.
