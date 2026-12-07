#!/bin/sh
set -e

# Cache config/routes for production (env vars come from Railway).
php artisan config:cache
php artisan route:cache || true

# Apply migrations (never --fresh in production) and make sure the
# storage symlink exists, then serve on Railway's injected $PORT.
php artisan migrate --force
php artisan storage:link || true

exec php artisan serve --host=0.0.0.0 --port="${PORT:-8080}"
