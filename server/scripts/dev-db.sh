#!/usr/bin/env bash
# Manage the project-local PostgreSQL dev cluster — no sudo required.
# Useful when you can't (or don't want to) create roles/databases on the
# system PostgreSQL. Data lives in <repo-root>/.pgdata, server runs on
# localhost:5433 with trust auth (dev only!).
#
# Usage:
#   ./scripts/dev-db.sh init     # one-time: create cluster + attachmatch db
#   ./scripts/dev-db.sh start    # start the cluster
#   ./scripts/dev-db.sh stop     # stop the cluster
#   ./scripts/dev-db.sh status   # check status
#
# If you'd rather use your system PostgreSQL instead, just point
# DATABASE_URL in server/.env at it and ignore this script.
set -euo pipefail

PG_BIN="${PG_BIN:-/usr/lib/postgresql/18/bin}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DATA_DIR="$ROOT/.pgdata"
PORT="${PGPORT:-5433}"
LOG_FILE="$ROOT/.pgdata.log"

case "${1:-}" in
  init)
    if [ -d "$DATA_DIR" ]; then
      echo "Cluster already exists at $DATA_DIR — run 'start' instead."
      exit 1
    fi
    "$PG_BIN/initdb" -D "$DATA_DIR" -U postgres --auth=trust --encoding=UTF8
    "$PG_BIN/pg_ctl" -D "$DATA_DIR" -o "-p $PORT -k /tmp" -l "$LOG_FILE" start
    "$PG_BIN/createdb" -h localhost -p "$PORT" -U postgres attachmatch
    echo "Ready. DATABASE_URL=postgresql://postgres@localhost:$PORT/attachmatch"
    ;;
  start)
    "$PG_BIN/pg_ctl" -D "$DATA_DIR" -o "-p $PORT -k /tmp" -l "$LOG_FILE" start
    ;;
  stop)
    "$PG_BIN/pg_ctl" -D "$DATA_DIR" stop
    ;;
  status)
    "$PG_BIN/pg_ctl" -D "$DATA_DIR" status
    ;;
  *)
    echo "Usage: $0 init|start|stop|status"
    exit 1
    ;;
esac
