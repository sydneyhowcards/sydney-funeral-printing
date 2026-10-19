#!/usr/bin/env bash
# Install as /etc/cron.daily/sfp-backup. Credentials stay inside the Mongo container.
set -Eeuo pipefail
umask 077
BACKUP_DIR="${BACKUP_DIR:-/srv/backups/mongo}"
mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y-%m-%dT%H%M%SZ)"
DB_TMP="$BACKUP_DIR/mongo-$STAMP.gz.partial"
MEDIA_TMP="$BACKUP_DIR/uploads-$STAMP.tar.gz.partial"
trap 'logger -p user.err -t sfp-backup "Backup failed at line $LINENO"; echo "SFP backup FAILED" >&2' ERR

docker exec sfp-mongodb sh -c 'exec mongodump --host 127.0.0.1 --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --archive --gzip --quiet' > "$DB_TMP"
test -s "$DB_TMP"
# Restore every dump into an isolated disposable database before calling it a backup.
docker run --rm -i --network none --entrypoint sh mongo:7.0-jammy -ec '
  mongod --bind_ip 127.0.0.1 --fork --logpath /tmp/restore-check.log
  mongorestore --host 127.0.0.1 --archive --gzip --quiet
  mongosh --quiet --eval "if (db.adminCommand({ping: 1}).ok !== 1) quit(1)"
  mongod --shutdown
' < "$DB_TMP"
docker exec sfp-backend tar -czf - -C /repo/apps/backend/uploads . > "$MEDIA_TMP"
test -s "$MEDIA_TMP"
gzip -t "$MEDIA_TMP"
mv "$DB_TMP" "${DB_TMP%.partial}"
mv "$MEDIA_TMP" "${MEDIA_TMP%.partial}"
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'mongo-*.gz' -o -name 'uploads-*.tar.gz' \) -mtime +7 -delete
logger -t sfp-backup "Database restore verified and media archived: $STAMP"
