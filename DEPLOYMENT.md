# erpGEN Deployment — Snipe-IT on Railway + TiDB

This repository contains the full **Snipe-IT v8.8.6** source code
(build 27220-gf0a82bcf44), copied from https://github.com/grokability/snipe-it
at the user's direction. Snipe-IT is open source software licensed under the
**AGPLv3**, © Grokability, Inc. — see `LICENSE`. This file only documents how
this copy is deployed; Snipe-IT's own `README.md` is unchanged.

## Hosting

- **App:** Railway (project "pretty-radiance", service built from this repo's
  GitHub `main` branch). Build uses `Dockerfile.railway` (see `railway.json`);
  the stock upstream `Dockerfile` is kept untouched. The container entrypoint
  (`docker/railway-entrypoint.sh`) runs `php artisan migrate --force`,
  generates Passport keys if absent, caches config/routes/views, and serves
  on Railway's `$PORT`.
- **Database:** TiDB Cloud Zero (MySQL-compatible, TLS required), database
  `test`. **This is a temporary Zero instance: it expires 2027-01-06 unless
  claimed.** Claim it into a TiDB Cloud account before then:
  https://tidbcloud.com/tidbs/claim/l0aXr7gUSEagP8V2xL1GtLjEQH2kiKVz
  After claiming (or moving to another MySQL/TiDB), update the `DB_*`
  Railway variables — no code change is needed.
- **Uploads caveat:** Railway's filesystem is ephemeral, so files uploaded to
  Snipe-IT (asset images, attachments) are lost on redeploy/restart unless a
  Railway volume is mounted at `public/uploads` + `storage/private_uploads`
  or S3 storage is configured in Snipe-IT's `.env` filesystem settings.

## Railway environment variables

Set these on the erpGEN service (values in Railway only — never commit them):

| Variable | Value / notes |
|---|---|
| `APP_ENV` | `production` |
| `APP_DEBUG` | `false` |
| `APP_KEY` | `base64:...` generated for production (kept in the operator's secret store) |
| `APP_URL` | The Railway public URL, e.g. `https://erpgen-production-....up.railway.app` |
| `APP_TRUSTED_PROXIES` | `*` (Snipe-IT's `config/trustedproxy.php` reads this; required so Railway's proxy yields https URLs) |
| `APP_TIMEZONE` | `UTC` |
| `DB_CONNECTION` | `mysql` |
| `DB_HOST` | TiDB gateway host (`gateway03.us-west-2.prod.aws.tidbcloud.com`) |
| `DB_PORT` | `4000` |
| `DB_DATABASE` | `test` |
| `DB_USERNAME` | TiDB username (from the TiDB instance credentials) |
| `DB_PASSWORD` | TiDB password |
| `DB_SSL` | `true` |
| `DB_SSL_IS_PAAS` | `true` (managed-DB TLS flow in `config/database.php`) |
| `DB_SSL_CA_PATH` | `/etc/ssl/certs/ca-certificates.crt` |
| `DB_SSL_VERIFY_SERVER` | `true` |
| `MAIL_MAILER` | `log` (set real SMTP settings to send mail) |
| `SESSION_DRIVER` | `file` (default) — `database` also works |
| `PHP_CLI_SERVER_WORKERS` | `4` (set in the image; optional override) |

## First run

Migrations run automatically on container boot. Then open the site and
complete Snipe-IT's `/setup` wizard once to create the first admin account
and site settings (unless an admin was already created via the console).

## TiDB compatibility notes

Two upstream migrations were minimally patched for TiDB (both detect TiDB
via the server version string; behaviour on MySQL/MariaDB/SQLite is
unchanged):

1. `database/migrations/2021_04_14_180125_add_ids_to_tables.php` — TiDB
   cannot `ALTER` a table to add an `AUTO_INCREMENT` column, so on TiDB
   only, the (empty on fresh installs) `password_resets` table is recreated
   with the `id` column instead.
2. `database/migrations/2026_11_10_164924_migrate_oauth_clients_to_uuid_primary_keys.php`
   — on TiDB the migration enables `tidb_allow_remove_auto_inc` for the
   session, and on a fresh install (no OAuth rows yet) uses the
   drop-and-recreate path because TiDB cannot `DROP PRIMARY KEY` on a
   clustered-index table.

With these patches, all 500+ migrations run cleanly on TiDB
(verified 2026-12-07 against TiDB v8.5.3-serverless: 64 tables).

Note: upstream `.github/workflows/` CI files were omitted from this copy because the pushing GitHub token lacks the `workflow` scope; they are not needed to run the app.
