#!/bin/sh
set -e
echo "Running database migrations..."
node node_modules/prisma/build/index.js migrate deploy
# Normalise RUN_SEED (trim whitespace, lowercase) so "True"/" true " work.
run_seed=$(printf '%s' "${RUN_SEED:-}" | tr -d '[:space:]' | tr '[:upper:]' '[:lower:]')
if [ "$run_seed" = "true" ] || [ "$run_seed" = "1" ]; then
  echo "RUN_SEED=true — seeding..."
  # Deliberately no "|| echo ... continuing": with set -e a failed seed
  # (e.g. missing/short ADMIN_PASSWORD on a fresh production DB) must fail
  # the container instead of booting healthy-looking with no admin account.
  # Deploys without RUN_SEED are unaffected.
  node node_modules/prisma/build/index.js db seed
fi
echo "Starting erpGEN..."
exec node server.js
