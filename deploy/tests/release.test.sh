#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TEMP_ROOT="$(mktemp -d -t sfp-release-tests.XXXXXX)"
[[ "$TEMP_ROOT" == *sfp-release-tests.* ]] || exit 1
trap 'rm -rf -- "$TEMP_ROOT"' EXIT
mkdir -p "$TEMP_ROOT/bin"
export MOCK_ROOT="$TEMP_ROOT"
cat > "$TEMP_ROOT/bin/docker" <<'MOCK'
#!/usr/bin/env bash
set -e
printf '%s %s\n' "${IMAGE_TAG:-none}" "$*" >> "$MOCK_ROOT/docker.log"
if [[ "$1 $2" == 'compose up' ]]; then
  echo "$IMAGE_TAG" > "$MOCK_ROOT/active"
  if [[ "$IMAGE_TAG" == sha-new && "$SCENARIO" == startup-failure ]]; then exit 1; fi
elif [[ "$1 $2 $3" == 'compose ps -q' ]]; then echo "test-$4"
elif [[ "$1" == inspect ]]; then
  if [[ "$3" == *Running* ]]; then echo true; else echo healthy; fi
fi
MOCK
cat > "$TEMP_ROOT/bin/curl" <<'MOCK'
#!/usr/bin/env bash
if [[ "$SCENARIO" == public-failure && "$(cat "$MOCK_ROOT/active")" == sha-new ]]; then exit 22; fi
exit 0
MOCK
chmod +x "$TEMP_ROOT/bin/docker" "$TEMP_ROOT/bin/curl"
export PATH="$TEMP_ROOT/bin:$PATH"
export PUBLIC_SITE_URL=https://example.test
for SCENARIO in success startup-failure public-failure; do
  export SCENARIO
  export APP_DIR="$TEMP_ROOT/$SCENARIO"
  mkdir -p "$APP_DIR"
  touch "$APP_DIR/.env" "$APP_DIR/docker-compose.yml"
  echo sha-old > "$APP_DIR/.image_tag"
  : > "$TEMP_ROOT/docker.log"
  code=0
  bash "$ROOT/deploy/scripts/deploy.sh" sha-new > "$APP_DIR/output.log" 2>&1 || code=$?
  if [[ "$SCENARIO" == success ]]; then
    [[ "$code" == 0 && "$(cat "$APP_DIR/.image_tag")" == sha-new ]]
  else
    [[ "$code" != 0 && "$(cat "$APP_DIR/.image_tag")" == sha-old && "$(cat "$TEMP_ROOT/active")" == sha-old ]]
    grep -q 'sha-old compose up' "$TEMP_ROOT/docker.log"
  fi
  echo "PASS: $SCENARIO"
done
