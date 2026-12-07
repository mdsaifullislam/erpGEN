#!/bin/bash
# erpGEN / Snipe-IT on Railway: migrate, cache, link storage, serve on $PORT.
set -e
cd /var/www/html

# Laravel reads real environment variables first; .env only fills gaps.
[ -f .env ] || cp .env.example .env

php artisan migrate --force
# Passport keys for the API (ephemeral FS on Railway — regenerate per boot if absent)
[ -f storage/oauth-private.key ] || php artisan passport:keys --force || true
php artisan storage:link || true
php artisan config:cache
php artisan route:cache || true
php artisan view:cache || true

exec php artisan serve --host=0.0.0.0 --port="${PORT:-8080}"
