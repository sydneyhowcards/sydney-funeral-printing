#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TEMP_ROOT="$(mktemp -d -t sfp-backup-tests.XXXXXX)"
[[ "$TEMP_ROOT" == *sfp-backup-tests.* ]] || exit 1
trap 'rm -rf -- "$TEMP_ROOT"' EXIT
mkdir -p "$TEMP_ROOT/bin"
export MOCK_ROOT="$TEMP_ROOT"
cat > "$TEMP_ROOT/bin/docker" <<'MOCK'
#!/usr/bin/env bash
set -e
printf '%s\n' "$*" >> "$MOCK_ROOT/docker.log"
if [[ "$1 $2" == 'exec sfp-mongodb' ]]; then
  if [[ "$SCENARIO" == dump-failure ]]; then exit 1; fi
  printf 'test-database' | gzip
elif [[ "$1" == run ]]; then
  if [[ "$SCENARIO" == restore-failure ]]; then exit 1; fi
  [[ "$(gzip -dc)" == test-database ]]
elif [[ "$1 $2" == 'exec sfp-backend' ]]; then
  printf 'test-media' | gzip
fi
MOCK
cat > "$TEMP_ROOT/bin/logger" <<'MOCK'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$MOCK_ROOT/notifications.log"
MOCK
chmod +x "$TEMP_ROOT/bin/docker" "$TEMP_ROOT/bin/logger"
export PATH="$TEMP_ROOT/bin:$PATH"
for SCENARIO in success dump-failure restore-failure; do
  export SCENARIO
  export BACKUP_DIR="$TEMP_ROOT/$SCENARIO"
  : > "$TEMP_ROOT/docker.log"
  : > "$TEMP_ROOT/notifications.log"
  code=0
  bash "$ROOT/deploy/scripts/backup.sh" > "$TEMP_ROOT/$SCENARIO.log" 2>&1 || code=$?
  if [[ "$SCENARIO" == success ]]; then
    [[ "$code" == 0 ]]
    [[ "$(find "$BACKUP_DIR" -name '*.gz' | wc -l | tr -d ' ')" == 2 ]]
    grep -q '\$MONGO_INITDB_ROOT_PASSWORD' "$TEMP_ROOT/docker.log"
    grep -q 'run --rm -i --network none' "$TEMP_ROOT/docker.log"
  else
    [[ "$code" != 0 ]]
    [[ "$(find "$BACKUP_DIR" -name '*.gz' | wc -l | tr -d ' ')" == 0 ]]
    grep -q 'Backup failed' "$TEMP_ROOT/notifications.log"
  fi
  echo "PASS: backup $SCENARIO"
done
