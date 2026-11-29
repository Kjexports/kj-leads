# KJ Leads

Lead follow-up app for KJ Enterprises: Today list, clients, quick log, broadcast delivery
tracking, templates, import from the staff CRM backup and Excel export. Works on phones.

Rules for editing this repo are in [CLAUDE.md](CLAUDE.md).

## Screens

- **Today** — names (not counts) with one-tap actions: overdue follow-ups, due today, waiting
  for our reply, promised not sent, no response 3+ days after an offer, not delivered.
  Staff see "Mine" by default, Admin sees "All".
- **Clients** — search + filter by country, brand, status, handled by. Client page: details,
  timeline, open follow-ups and promises, quick log, templates with the name filled in.
- **Quick log** — Sent offer / Client replied / Asked price / Not interested / Promised to send:
  summary + optional follow-up date (+1/+3/+7). Interest sets the follow-up automatically:
  Asked for Price +1, Interested +2, Requested More Details +2, No Response +5.
  A new follow-up replaces the client's older open one; Not interested closes them.
- **Broadcast** — mark Delivered / Read / Not delivered. Two Not delivered in a row (on
  different broadcasts) stops the client. Tapping the same mark twice within 6 hours counts once.
- **Templates** — copy buttons; Admin can edit. `[Name]` and `[your name]` are filled in.
- **Import** (Admin) — upload the staff CRM backup JSON; "Check" first, then "Import".
- **Export** — Clients → Export Excel (uses the current filters).
- **Users / Settings** (Admin) — add staff logins; edit brands, countries, employees, etc.

## Setup (first time, on your Mac)

Needs Node 22 or newer.

```bash
git clone https://github.com/Kjexports/kj-leads.git   # or: git pull
cd kj-leads
npm install
cp env.example .env.local     # then open .env.local and type your values
npm run db:migrate            # creates the tables (additive migrations in drizzle/)
npm run db:seed               # first Admin, default settings, starter templates
npm run import:backup -- data/kj-crm-backup-2026-11-29.json --dry-run   # check
npm run import:backup -- data/kj-crm-backup-2026-11-29.json             # import
npm run dev                   # http://localhost:3000
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local app |
| `npm run check` | tsc + eslint + next build |
| `npm run db:generate` | Make a new migration after editing `src/db/schema.ts` (additive only) |
| `npm run db:migrate` | Apply migrations (Jay runs this by hand) |
| `npm run db:seed` | Create first Admin from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`; safe to re-run |
| `npm run import:backup -- <file> [--dry-run]` | Import staff CRM backup; safe to re-run |

## Environment variables

| Name | Where | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `.env.local` and Vercel | Neon **pooled** connection string |
| `AUTH_SECRET` | `.env.local` and Vercel | 32+ random characters (`openssl rand -base64 32`) |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME` | `.env.local` only | Used by `db:seed` |

## Import details

- Format `{ clients, activities, followups, settings }` (+ optional `promises`).
- Records with `isDemo: true` are skipped.
- Old ids are kept in the `legacy_ids` table, so importing the same or a newer backup again
  only adds what's new and fills blanks on existing clients.
- Clients with the same normalised WhatsApp number are merged (lists combined, blanks filled).
- Numbers without a `+country code` are guessed from the country and flagged "Needs review".
- Fields we don't use yet (history, sources, review flags, attachments…) are kept in `extra`.

## Later phases

The schema already has room for 360dialog WhatsApp webhooks, TradeIndia sheet leads, Gmail
inquiries and Claude-based sorting/drafting. See the end of [CLAUDE.md](CLAUDE.md).
