#!/usr/bin/env bash
# Back up the Busyness SQLite database. Safe to run while the app is running
# (SQLite uses WAL; the copy is a consistent snapshot of the main file).
set -euo pipefail

DB_PATH="${DATABASE_PATH:-./data/busybusiness.sqlite}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP="${BACKUP_KEEP:-30}"

mkdir -p "$BACKUP_DIR"
STAMP=$(date -u +"%Y%m%dT%H%M%SZ")
OUT="$BACKUP_DIR/busybusiness-$STAMP.sqlite"

if [ ! -f "$DB_PATH" ]; then
  echo "Database not found at $DB_PATH" >&2
  exit 1
fi

cp "$DB_PATH" "$OUT"
# Also copy sidecar files if present.
for side in "-wal" "-shm"; do
  if [ -f "$DB_PATH$side" ]; then cp "$DB_PATH$side" "$OUT$side"; fi
done

echo "Backed up to $OUT"

# Prune old backups, keep the newest KEEP.
ls -1t "$BACKUP_DIR"/busybusiness-*.sqlite 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r f; do
  rm -f "$f" "$f-wal" "$f-shm"
done
