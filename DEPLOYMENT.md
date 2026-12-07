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
- **Database:** TiDB Cloud **Starter** (MySQL-compatible, TLS required),
  cluster `erpgen-snipeit` (AWS Tokyo, ap-northeast-1), database `test`.
  This is a permanent cluster on the operator's TiDB Cloud account (free
  Starter tier) — no expiry. Browse tables in the TiDB Cloud console →
  cluster → **SQL Editor**.
  - **History:** the app first ran on a temporary TiDB Cloud Zero instance
    (us-west-2). Zero claiming was unavailable, so on 2026-12-07 the data
    was migrated with MySQL 8.0 `mysqldump`/`mysql` (export exit 0, import
    exit 0, verified 64/64 tables and 542/542 rows identical) and the
    Railway `DB_HOST`/`DB_USERNAME`/`DB_PASSWORD` variables were switched
    to this cluster. Note: `mysqldump --single-transaction` fails against
    TiDB (`SAVEPOINT sp does not exist`); dump without it while writes are
    paused. The old Zero instance remains as an untouched source copy
    until it expires on 2027-01-06.
  - To move again, update the `DB_*` Railway variables — no code change
    is needed.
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
| `DB_HOST` | TiDB gateway host (`gateway01.ap-northeast-1.prod.aws.tidbcloud.com`) |
| `DB_PORT` | `4000` |
| `DB_DATABASE` | `test` |
| `DB_USERNAME` | TiDB username (from the TiDB instance credentials) |
| `DB_PASSWORD` | TiDB password |
| `DB_SSL` | `true` |
| `DB_SSL_IS_PAAS` | `true` (managed-DB TLS flow in `config/database.php`) |
| `DB_SSL_CA_PATH` | `/etc/ssl/certs/ca-certificates.crt` |
| `DB_SSL_VERIFY_SERVER` | `true` |
| `MAIL_MAILER` | `log` (set real SMTP settings to send mail) |
| `SESSION_DRIVER` | `file` — **must be `file`** (Snipe-IT ships no sessions-table migration; `database` 500s every page). Same for `CACHE_DRIVER=file`, `QUEUE_CONNECTION=sync` |
| `PHP_CLI_SERVER_WORKERS` | `4` (set in the image; optional override) |

## First run

Migrations run automatically on container boot. The first admin was
created via `php artisan snipeit:create-admin` (username `admin`, site name
"erpGEN Asset Management") — **change its password after first login.**
Sample/demo data can be (re)loaded any time with Snipe-IT's own seeders:
`php artisan db:seed --force` (this truncates the entity tables first;
take a database backup before running it against production data).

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
