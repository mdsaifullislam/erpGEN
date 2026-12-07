# erpGEN — IT Asset Management

[![Laravel](https://img.shields.io/badge/Laravel-12.x-FF2D20?style=flat&logo=laravel)](https://laravel.com)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.x-38B2AC?style=flat&logo=tailwind-css)](https://tailwindcss.com)
[![PHPUnit](https://img.shields.io/badge/Tests-49%20Passed-brightgreen)](#testing)

**erpGEN** is an IT asset management system in the style of Snipe-IT: track hardware assets, software licenses, accessories, components and consumables, check them out to people, locations or other assets, and keep a full audit history of every action. Built with **Laravel 12, Blade, Tailwind CSS and Alpine.js** on SQLite/MySQL.

> erpGEN previously was a supermarket POS/ERP. It has been fully replaced by this asset management system — the POS/sales/purchasing code was removed.

---

## Features

### Dashboard
- Six totals tiles: **Assets, Licenses, Accessories, Consumables, Components, Users**
- Recent Activity feed, Recent Assets table, Recent Licenses, Recent Users
- Breakdown bars: Assets by Category, by Status, **by Company, by Department, by Location**
- **Asset Acquisition by Month** (count + purchase cost), **Expired / Low / Out Of Stock** summary, **Upcoming Audit Due** list

### Assets
- Full CRUD with asset tag (auto-generated per the Asset Tags settings: auto-increment on/off, prefix, zero-fill), serial, model, status label, company, supplier, default location, purchase date/cost, order number, warranty, last/next audit dates
- **Checkout** to a User, Location or another Asset (expected checkin date + note), **Checkin** back to a deployable status
- **Bulk operations**: checkbox selection with Bulk Edit (status/location/company/supplier), Bulk Checkout to one user, Bulk Delete, plus **Clone** per asset and bulk **label printing**
- **Asset audits**: "Audit Asset" stamps the last-audit date and schedules the next one from the audit-interval setting
- **Image upload** and **file attachments** (Files tab: upload / download / delete)
- **Custom fields** (see below) rendered on the asset form and detail page
- **Soft deletes**: Deleted Assets view with restore and permanent delete
- List filters: search (tag/name/serial), status, status type (Deployed / Ready to Deploy / Pending / Archived sidebar views), category, model, location, audit due
- Asset detail page with Details / History / Maintenances / Components / Licenses / Files tabs and straight-line depreciated current value
- Top-bar **"Lookup by Asset Tag"** search jumps straight to an asset

### Predefined Kits
- Kits bundle asset models, license seats, accessories, consumables and components
- One-click **Kit Checkout** to a user deploys real deployable assets matching the kit's models, assigns license seats and accessories/consumables, attaches components to the first checked-out asset, and reports anything that could not be fulfilled

### Custom Fields & Fieldsets
- Fieldsets group custom fields; each asset model can be assigned a fieldset
- Field types: text, textarea, select (options in the Format column), checkbox, date — values are stored per asset, shown on the asset page and included in the CSV export

### Asset Acceptance
- Categories can **require acceptance** and carry their own EULA text
- Checking such an asset out to a user creates a pending acceptance; the user signs (typed name) or declines under **Unaccepted Items** (`/account/accept`) — declining checks the asset back in
- Admins see the acceptance status on the asset page

### Requests
- Asset models, assets and accessories can be marked **requestable**; users request them under **Requestable Items** and track them in **My Requests**
- Admins manage the queue under **Pending Requests**: Fulfil (jumps to the right checkout screen with the requester preselected) or Cancel

### Calendar
- `/calendar` agenda of expected checkins, license expirations, warranty expirations and upcoming audits, grouped by month

### Licenses
- CRUD with product key, seats, manufacturer, supplier, category, purchase/expiration dates, licensed-to name/email, reassignable flag
- Seat management: each seat can be checked out to a user or an asset and checked back in; available-seat counts everywhere

### Accessories, Components, Consumables
- **Accessories** — quantity stock with checkout/checkin to users and remaining counts
- **Components** — assign quantities of RAM/SSDs/drives to assets, unassign, stock enforced
- **Consumables** — checkout to a user consumes one unit; low-stock (`min_amt`) alerts in the top bar

### People
- User management with username, job title, employee number, phone, department, location, company, manager, role, **avatar upload** and **permission groups**
- **Soft deletes** with a Deleted People view, restore and permanent delete
- Person page shows everything checked out to them plus their activity

### Maintenances
- Repairs, upgrades, PAT tests and services per asset, with supplier, dates and cost
- **Maintenance Types** are a managed settings list (not free text); existing records are migrated to it

### Import & Export
- **CSV export** on the Assets, Licenses, Accessories, Components, Consumables and People lists (current filters respected; asset export includes custom-field columns)
- **CSV import** (`/import`) for Assets and Users: columns are matched by header name, missing models/categories/manufacturers/statuses/locations/departments are created on the fly, duplicates are skipped, and a created/skipped/error summary is shown. Sample CSVs are downloadable from the import page

### Labels & Barcodes
- Per-asset label page and bulk label print: **QR code** (link to the asset) + **Code128 barcode** of the asset tag, sized by the Labels settings

### Admin Settings (`/admin`)
- Tile hub like Snipe-IT: **Branding** (site name, logo upload, login text), **General** (per-page, default EULA, audit interval, alert email), **Security** (minimum password length, enforced on user create), **Groups**, **Localization** (locale + date format, applied to date display), **Notifications** (alert email, low-stock threshold, email-on-checkout/checkin toggles — stored), **Asset Tags** (auto-increment/prefix/zero-fill — applied to generated tags), **Labels**, **Backups** (one-click JSON export of all main tables), **API Tokens**
- **Groups & permissions**: groups carry permission checkboxes (`assets.*`, `licenses.*`, `accessories.*`, `components.*`, `consumables.*`, `people.*`, `kits.*`, `admin`); users can belong to several groups and the permissions are enforced on the asset/license/people/admin routes, with super-admin bypass

### Settings
- Status Labels (deployable / pending / archived / undeployable, colour-coded), Asset Models (with fieldset + requestable flag), Categories (with require-acceptance + EULA), Manufacturers, Suppliers, Departments, Locations, Companies, Depreciations, **Custom Fieldsets**, **Custom Fields**, **Maintenance Types**

### Reports
- **Activity Report** — the full action log (creates, updates, checkouts, checkins, deletes), filterable
- **Audit Log** — the same log focused/filterable by action type
- **Custom Asset Report** — pick the columns, filter by status/category/location, view in the browser or download as CSV
- **Accessory Report** — quantities, active/total checkouts and current holders per accessory
- **Asset Maintenance Report** — all maintenances with total cost and open count
- **Depreciation Report** — straight-line current value per asset from purchase cost and the model's depreciation schedule
- **License Report** — seats total / used / available per license

## REST API

Token-based API (Laravel Sanctum). Create a token under **User menu → API Tokens** (or Admin Settings → OAuth & API), then send it as `Authorization: Bearer <token>`:

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| GET / POST | `/api/v1/hardware` | List / create assets |
| GET / PUT / DELETE | `/api/v1/hardware/{id}` | Show / update / soft-delete an asset |
| POST | `/api/v1/hardware/{id}/checkout` | Body: `checkout_to_type` (`user`/`location`/`asset`), `assigned_to`, optional `expected_checkin`, `note` |
| POST | `/api/v1/hardware/{id}/checkin` | Check an asset back in |
| GET / POST | `/api/v1/licenses` | List / create licenses (seats are synced automatically) |
| GET / PUT / DELETE | `/api/v1/licenses/{id}` | Show / update / delete a license |
| GET / POST | `/api/v1/accessories` | List / create accessories |
| GET / PUT / DELETE | `/api/v1/accessories/{id}` | Show / update / delete an accessory |
| GET / POST | `/api/v1/users` | List / create users |
| GET / PUT / DELETE | `/api/v1/users/{id}` | Show / update / soft-delete a user |

List endpoints support `search`, `per_page` (max 100) and, for hardware, `status_id`. Unauthenticated requests get `401`.

## Not implemented (vs. Snipe-IT)

Honest list of what is still missing compared to a full Snipe-IT install:

- **Email delivery** — notification toggles and the alert email are stored, but checkout/checkin/alert emails are not actually sent yet (no mailer is configured beyond `log`)
- **LDAP / SAML / SSO** sign-in, two-factor authentication, and login-attempt throttling UI
- **Predefined kit checkout to locations/assets** — kits check out to users only
- **Encrypted custom-field storage** — the `encrypted` flag exists on custom fields but values are stored in plain text
- **Barcode/QR scanning** in the browser (labels are generated, but there is no camera scan-to-find flow) and label templates beyond one size-configurable layout
- **Backups restore** — backups can be downloaded as JSON, but there is no in-app restore/import of a backup file
- **Uploads on Railway are ephemeral** — images/files use the local `public` disk; Railway's filesystem resets on redeploy, so uploads made on the live site do not persist across deploys (use an S3-compatible disk for permanent storage)
- Scheduled **expiry/audit alert digests**, asset **depreciation reports by month**, and **SCIM provisioning** are not built

---

## Demo Accounts

All seeded accounts use password: **`password`**

| Role | Email | Username |
| :--- | :--- | :--- |
| Super Admin | `admin@erpgen.local` | `admin` |
| Admin | `jane@erpgen.local` | `jane` |
| User | `john@erpgen.local` | `john` |
| User | `sara@erpgen.local` | `sara` |
| User | `mike@erpgen.local` | `mike` |

Seed data includes 5 status labels, 21 categories, 13 manufacturers, 15 asset models, 25 assets (12 deployed), 4 licenses (80 seats), 5 accessories, 4 components, 4 consumables, 4 maintenances, a starter activity log, 2 predefined kits, a "Computer Details" fieldset with 3 custom fields, 3 permission groups, 7 maintenance types and the default app settings. The Laptops category requires acceptance, and the MacBook Air / iPhone models and two accessories are requestable.

## Setup

```bash
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed
npm install && npm run build
php artisan serve
```

Then log in at `/login` with `admin@erpgen.local` / `password`.

## Deployment — Railway + TiDB

The app deploys to [Railway](https://railway.com) as a single Docker container
(`Dockerfile` + `railway.json` in the repo root) with a
[TiDB Cloud](https://tidbcloud.com) (MySQL-compatible) database.

- **Container:** `php:8.3-cli` — Composer dependencies and the Vite build are
  baked into the image; `docker/entrypoint.sh` caches config/routes, runs
  `php artisan migrate --force` (never `--fresh`), links storage, and serves
  with `php artisan serve --host=0.0.0.0 --port=$PORT` (Railway injects `$PORT`).
- **Database:** TiDB Cloud over TLS. `DB_SSLMODE=required` makes
  `config/database.php` point PDO at the system CA bundle
  (`/etc/ssl/certs/ca-certificates.crt`) so the encrypted connection verifies.
  Sessions, cache and queue also use the database driver on TiDB.

### Railway environment variables

Set these in the Railway service (values are secrets — never commit them):

| Variable | Notes |
| :--- | :--- |
| `APP_NAME` | e.g. `erpGEN Asset Management` |
| `APP_ENV` | `production` |
| `APP_KEY` | generate with `php artisan key:generate --show` |
| `APP_DEBUG` | `false` |
| `APP_URL` | the Railway public URL, e.g. `https://erpgen-production-xxxx.up.railway.app` |
| `DB_CONNECTION` | `mysql` |
| `DB_HOST` | TiDB Cloud gateway host |
| `DB_PORT` | `4000` |
| `DB_DATABASE` | `test` (TiDB Zero default) |
| `DB_USERNAME` | TiDB Cloud username |
| `DB_PASSWORD` | TiDB Cloud password |
| `DB_SSLMODE` | `required` |
| `SESSION_DRIVER` | `database` |
| `CACHE_STORE` | `database` |
| `QUEUE_CONNECTION` | `database` |
| `LOG_CHANNEL` | `stack` (optional) |
| `MAIL_MAILER` | `log` (default; set SMTP values to send mail) |

First deploy seeds nothing automatically — after the service is up, run
`php artisan migrate:fresh --seed --force` once from a local checkout pointed
at the same TiDB instance (or via Railway's shell) to load the demo data and
the `admin@erpgen.local` / `password` admin.

> ⚠️ **TiDB Zero expiry:** the current TiDB Zero instance was provisioned on
> 2026-12-07 and **expires 2027-01-06** unless it is claimed into a TiDB Cloud
> account. Claim it before then via the claim URL saved in
> `hidden/tidb-zero-raw.json` (gitignored, local only) — after expiry the
> database and all its data are deleted.

## Testing

```bash
php artisan test
```

```text
Tests:    49 passed (256 assertions)
```

The feature suite covers auth, the dashboard, asset CRUD + checkout/checkin, asset-tag lookup, license seats, accessory/consumable checkout, component stock rules, settings CRUD and all report pages, plus the parity features: kit checkout, acceptance accept/decline, requests, bulk edit/checkout, CSV import, custom fields, the REST API, labels, audits, soft delete/restore, group-permission enforcement and uploads.

## License

Proprietary software built for erpGEN. Feature set and layout are inspired by the Snipe-IT demo; all code in this repository is original.
