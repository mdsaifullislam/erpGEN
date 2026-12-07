# erpGEN Asset Management

A complete IT asset management system in the style of Snipe-IT — track hardware,
software licenses, accessories, components and consumables; check items out to
people, locations or other assets; manage requests, acceptances, audits and
maintenance; and report on everything.

> **NOTICE / Attribution:** erpGEN is an original implementation written from
> scratch, inspired by the feature set and workflow of
> [Snipe-IT](https://github.com/grokability/snipe-it). Snipe-IT is licensed
> under the GNU Affero General Public License v3.0 (AGPLv3); the upstream
> `LICENSE` file is retained in this repository root in recognition of that
> heritage. Demo data is fictional.

## Demo login

| Username | Password | Role |
| --- | --- | --- |
| `admin` | `password` | Superadmin |

Every seeded user (15 people) uses the password `password`.

## Features

- **Assets** — auto-incrementing asset tags with configurable prefix, serials,
  models, status labels, categories, manufacturers, suppliers, locations,
  companies, purchase date/cost, warranty, EOL, custom field values,
  checkout/checkin (to user, location or asset) with expected checkin dates,
  clone, bulk checkout/edit/delete, soft delete/restore, audit workflow,
  printable labels with QR code + Code128 barcode (SVG).
- **Asset models** with fieldsets; **custom fields & fieldsets** rendered on
  asset forms.
- **Licenses** with seats — seat checkout to users or assets, seat counts kept
  in sync, expiration tracking.
- **Accessories** (quantity checkout/checkin with remaining counts),
  **components** (assigned to assets), **consumables** (checkout decrements
  stock, low-stock alerts).
- **Predefined kits** — bundles of models, licenses, accessories, components
  and consumables, with one-click kit checkout to a user.
- **Maintenances** with maintenance types, suppliers and costs.
- **People** — users with departments, locations, companies, managers, groups
  and granular permissions; roles: superadmin / admin / user.
- **Checkout acceptances** — users accept or decline items that require
  acceptance (typed signature); declining automatically checks the item in.
- **Asset requests** — requestable items catalogue, my requests, admin
  pending-request fulfilment/cancellation.
- **Dashboard** — modelled on Snipe-IT's: 6 coloured small-box tiles
  (teal/maroon/orange/purple/yellow/blue), Recent Activity table, Today
  agenda, Assets by Status pie chart, Low Stock, Needs Attention counts,
  Assets by Category/Company/Location doughnut charts, and
  Locations/Categories summary tables. Low-stock bell in the top bar.
- **File uploads** — asset images and file attachments are stored in the
  database (`UploadedFile`, bytea) and served via `/api/files/[id]`, so they
  survive redeploys on ephemeral filesystems. URL image fields remain as a
  fallback. Asset view is tabbed (Details / Licenses / Components /
  Maintenances / Files / History), as is the user view.
- **Email notifications** — nodemailer: checkout/checkin emails to the
  assignee, acceptance accepted/declined notices to the alert email, an
  admin **Expiration Alerts** page that emails the expiring/overdue summary,
  and a **forgot-password** flow (emailed reset link, 1-hour single-use
  token). Configure via `SMTP_*` env vars or Admin → Notifications; with no
  SMTP configured everything degrades silently to server-log output. A
  generic **webhook URL** (Slack-compatible JSON) can fire on
  checkout/checkin/accept/decline.
- **Reports** — activity, depreciation (straight-line current value), license,
  accessory, maintenance, audit log, expiring assets/licenses, unaccepted
  assets, and a custom asset report with column picker + filters. CSV export
  on every list page.
- **CSV import** for assets and users (with downloadable samples).
- **Calendar** — agenda of expected checkins, license expirations, warranty
  expirations and audits.
- **Admin hub** — Branding, General, Security, Localization, Notifications,
  Asset Tags, Labels settings; full JSON **backup download**; personal
  **API tokens**.
- **REST API** — `/api/v1/hardware` (incl. `/{id}`, `/{id}/checkout`,
  `/{id}/checkin`), `/api/v1/licenses`, `/api/v1/accessories`, `/api/v1/users`,
  authenticated with Bearer personal API tokens.

## Stack

- **Next.js 15.5.9** (App Router) + **React 19** + **TypeScript**
- **Prisma 6** ORM with **PostgreSQL**
- **Tailwind CSS v4**
- Auth: bcrypt password hashing + signed JWT session cookie (jose, HS256)
- QR codes via `qrcode`, Code128 barcodes via `bwip-js` (SVG)

## Local development

```bash
cp .env.example .env   # set DATABASE_URL and SESSION_SECRET
npm install
npx prisma migrate dev
npx prisma db seed     # demo data for every module
npm run dev            # http://localhost:3000
```

## Deployment (Railway)

The app ships with a production `Dockerfile` and `railway.json`. The container
entrypoint runs `prisma migrate deploy` on boot, optionally seeds demo data
(see `RUN_SEED` below), then starts the standalone Next.js server.

Host the app service and a PostgreSQL service (e.g. `erpgen-postgres`) in the
same Railway project and set these variables on the app service:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | `${{erpgen-postgres.DATABASE_URL}}` — resolves to `postgresql://postgres:<pw>@postgres.railway.internal:5432/railway` (private network, no SSL needed) |
| `SESSION_SECRET` | a long random string (signs session cookies) |
| `RUN_SEED` | `true` for the **first deploy only** (seeds demo data incl. the `admin` / `password` login), then unset it |
| `HOSTNAME` | `0.0.0.0` (required so the standalone server binds on Railway) |
| `APP_URL` | optional — public base URL for links in emails |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_SECURE` | optional — email notifications (see Features); can also be set in Admin → Notifications |

## License

AGPLv3 — see `LICENSE` in the repository root.
