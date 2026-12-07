# erpGEN — IT Asset Management

[![Laravel](https://img.shields.io/badge/Laravel-12.x-FF2D20?style=flat&logo=laravel)](https://laravel.com)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.x-38B2AC?style=flat&logo=tailwind-css)](https://tailwindcss.com)
[![PHPUnit](https://img.shields.io/badge/Tests-34%20Passed-brightgreen)](#testing)

**erpGEN** is an IT asset management system in the style of Snipe-IT: track hardware assets, software licenses, accessories, components and consumables, check them out to people, locations or other assets, and keep a full audit history of every action. Built with **Laravel 12, Blade, Tailwind CSS and Alpine.js** on SQLite/MySQL.

> erpGEN previously was a supermarket POS/ERP. It has been fully replaced by this asset management system — the POS/sales/purchasing code was removed.

---

## Features

### Dashboard
- Six totals tiles: **Assets, Licenses, Accessories, Consumables, Components, Users**
- Recent Activity feed, Recent Assets table, Recent Licenses, Recent Users
- Assets by Category and Assets by Status breakdown bars

### Assets
- Full CRUD with asset tag (auto-generated, unique), serial, model, status label, company, supplier, default location, purchase date/cost, order number, warranty, next audit date
- **Checkout** to a User, Location or another Asset (expected checkin date + note), **Checkin** back to a deployable status
- List filters: search (tag/name/serial), status, status type (Deployed / Ready to Deploy / Pending / Archived sidebar views), category, model, location
- Asset detail page with Details / History / Maintenances / Components / Licenses tabs and straight-line depreciated current value
- Top-bar **"Lookup by Asset Tag"** search jumps straight to an asset

### Licenses
- CRUD with product key, seats, manufacturer, supplier, category, purchase/expiration dates, licensed-to name/email, reassignable flag
- Seat management: each seat can be checked out to a user or an asset and checked back in; available-seat counts everywhere

### Accessories, Components, Consumables
- **Accessories** — quantity stock with checkout/checkin to users and remaining counts
- **Components** — assign quantities of RAM/SSDs/drives to assets, unassign, stock enforced
- **Consumables** — checkout to a user consumes one unit; low-stock (`min_amt`) alerts in the top bar

### People
- User management with username, job title, employee number, phone, department, location, company, manager and role
- Person page shows everything checked out to them plus their activity

### Maintenances
- Repairs, upgrades, PAT tests and services per asset, with supplier, dates and cost

### Settings
- Status Labels (deployable / pending / archived / undeployable, colour-coded), Asset Models, Categories, Manufacturers, Suppliers, Departments, Locations, Companies, Depreciations

### Reports
- **Activity Report** — the full action log (creates, updates, checkouts, checkins, deletes), filterable
- **Depreciation Report** — straight-line current value per asset from purchase cost and the model's depreciation schedule
- **License Report** — seats total / used / available per license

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

Seed data includes 5 status labels, 21 categories, 13 manufacturers, 15 asset models, 25 assets (12 deployed), 4 licenses (80 seats), 5 accessories, 4 components, 4 consumables, 4 maintenances and a starter activity log.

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

## Testing

```bash
php artisan test
```

```text
Tests:    34 passed (123 assertions)
```

The feature suite covers auth, the dashboard, asset CRUD + checkout/checkin, asset-tag lookup, license seats, accessory/consumable checkout, component stock rules, settings CRUD and all report pages.

## License

Proprietary software built for erpGEN. Feature set and layout are inspired by the Snipe-IT demo; all code in this repository is original.
