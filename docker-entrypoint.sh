#!/bin/sh
set -eu

if [ -n "${DATABASE_URL:-}" ]; then
  echo "Kör databasmigrering..."
  pnpm db:migrate
  if [ "${SEED_ON_START:-false}" = "true" ]; then
    echo "Kör seed..."
    pnpm db:seed
  fi
fi

exec node .output/server/index.mjs
