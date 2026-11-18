#!/usr/bin/env bash
# Runs the database isolation tests.
# Uses TEST_DATABASE_URL if set (CI provides one). Otherwise starts a throwaway
# local Postgres from the installed binaries, runs the tests, and stops it.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -n "${TEST_DATABASE_URL:-}" ]]; then
  exec npx vitest run --config vitest.db.config.mts "$@"
fi

PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
if [[ -z "$PGBIN" || ! -x "$PGBIN/initdb" ]]; then
  echo "No Postgres found. Install PostgreSQL 15+ or set TEST_DATABASE_URL." >&2
  exit 1
fi

DATA="$(mktemp -d)"
PORT="${TEST_PG_PORT:-55432}"
RUN=()
if [[ "$(id -u)" == "0" ]]; then
  chown postgres "$DATA"
  RUN=(runuser -u postgres --)
fi

"${RUN[@]}" "$PGBIN/initdb" -D "$DATA" -U postgres --auth=trust >/dev/null
"${RUN[@]}" "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k $DATA -c listen_addresses=127.0.0.1" -l "$DATA/log" -w start >/dev/null
cleanup() { "${RUN[@]}" "$PGBIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT

export TEST_DATABASE_URL="postgres://postgres@127.0.0.1:$PORT/postgres"
npx vitest run --config vitest.db.config.mts "$@"
