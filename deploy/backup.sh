#!/usr/bin/env bash
# Nightly copy of the bookings database and the uploaded photos. Keeps the last 30 days.
# A safe copy is taken while the site runs (sqlite .backup), so nothing has to stop.
# To also send it off the server, fill in BACKUP_REMOTE (an rsync/ssh target), e.g. user@host:/backups/site
set -euo pipefail

SITE=/opt/site
OUT=$SITE/backups
STAMP=$(date +%Y-%m-%d_%H%M)
mkdir -p "$OUT"

sqlite3 "$SITE/data/site.db" ".backup '$OUT/site-$STAMP.db'"
tar -czf "$OUT/site-$STAMP.tar.gz" -C "$OUT" "site-$STAMP.db" -C "$SITE/data" uploads
rm "$OUT/site-$STAMP.db"

find "$OUT" -name 'site-*.tar.gz' -mtime +30 -delete

if [ -n "${BACKUP_REMOTE:-}" ]; then
  rsync -a "$OUT/" "$BACKUP_REMOTE/"
fi
echo "$(date -Is) backup ok: site-$STAMP.tar.gz"
