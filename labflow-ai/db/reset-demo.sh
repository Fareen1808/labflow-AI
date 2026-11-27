#!/usr/bin/env bash
# Resets demo data. Usage: DB_PORT=5433 ./db/reset-demo.sh
set -e
PORT=${DB_PORT:-5433}; DB=${DB_NAME:-labflow}
cd "$(dirname "$0")/.."
psql -p "$PORT" -d "$DB" -q -f db/schema.sql 2>&1 | grep -v NOTICE || true
psql -p "$PORT" -d "$DB" -q -f db/seed.sql
npm --prefix server run seed
