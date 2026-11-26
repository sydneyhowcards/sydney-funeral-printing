#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Migrate database from MongoDB Atlas to Local Server MongoDB
#
# Usage (run as root on VPS host):
#   bash /srv/sfp/deploy/scripts/migrate-mongo.sh
# ─────────────────────────────────────────────────────────────────────────────
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/srv/sfp}"
cd "$APP_DIR"

if [[ ! -f "${APP_DIR}/.env" ]]; then
  echo "Error: ${APP_DIR}/.env not found!" >&2
  exit 1
fi

MONGO_PASS="$(grep '^MONGO_INITDB_ROOT_PASSWORD=' "${APP_DIR}/.env" | cut -d '=' -f2-)"
MONGO_USER="$(grep '^MONGO_INITDB_ROOT_USERNAME=' "${APP_DIR}/.env" | cut -d '=' -f2- || echo 'sfp_admin')"
MONGO_DB="$(grep '^MONGO_INITDB_DATABASE=' "${APP_DIR}/.env" | cut -d '=' -f2- || echo 'sfp_prod')"

ATLAS_URI="${ATLAS_URI:-}"
if [[ -z "$ATLAS_URI" ]]; then
  echo "Error: Set ATLAS_URI in your shell environment before running this migration." >&2
  exit 1
fi

echo "==> 1. Exporting data from MongoDB Atlas (db: test)..."
docker exec sfp-mongodb mongodump --uri="$ATLAS_URI" --db=test --archive=/tmp/atlas_dump.gz --gzip

echo "==> 2. Restoring data into Local Server MongoDB (db: ${MONGO_DB})..."
docker exec sfp-mongodb mongorestore \
  --username="$MONGO_USER" \
  --password="$MONGO_PASS" \
  --authenticationDatabase=admin \
  --nsFrom="test.*" \
  --nsTo="${MONGO_DB}.*" \
  --archive=/tmp/atlas_dump.gz \
  --gzip \
  --drop

echo "==> 3. Cleaning up temporary dump..."
docker exec sfp-mongodb rm -f /tmp/atlas_dump.gz

echo "==> 4. Verifying collections in ${MONGO_DB}..."
docker exec sfp-mongodb mongosh -u "$MONGO_USER" -p "$MONGO_PASS" --authenticationDatabase admin --eval "use ${MONGO_DB}; console.log('Collections:', db.getCollectionNames()); console.log('Categories count:', db.categories.countDocuments());"

echo ""
echo "✅ MongoDB Migration Complete! All data from Atlas is now on your VPS."
