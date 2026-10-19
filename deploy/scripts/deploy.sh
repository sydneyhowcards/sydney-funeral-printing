#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Release script. Lives on the VPS at /srv/sfp/deploy.sh and is invoked over SSH
# by .github/workflows/deploy.yml:
#
#   ./deploy.sh sha-a1b2c3d
#
# Pulls the images for that tag, starts the stack (MongoDB + Backend + Frontend),
# waits for containers to report healthy, and rolls back to the previous tag if they do not.
# ─────────────────────────────────────────────────────────────────────────────
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/srv/sfp}"
TAG_FILE="${APP_DIR}/.image_tag"
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-120}"
SERVICES=(mongodb backend frontend)

cd "$APP_DIR"

log()  { printf '[%s] %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$*"; }
fail() { log "ERROR: $*"; exit 1; }

NEW_TAG="${1:-}"
[[ -n "$NEW_TAG" ]] || fail "usage: $0 <image-tag>   (e.g. sha-a1b2c3d)"

[[ -f "${APP_DIR}/.env" ]] || fail "${APP_DIR}/.env is missing"
[[ -f "${APP_DIR}/docker-compose.yml" ]] || fail "${APP_DIR}/docker-compose.yml is missing"

# Previous tag, for rollback. On the very first deploy there is nothing to roll
# back to, which we handle gracefully.
PREV_TAG="$(cat "$TAG_FILE" 2>/dev/null || true)"
log "deploying ${NEW_TAG} (previous: ${PREV_TAG:-none})"

# ── Wait for a service's container to report healthy ─────────────────────────
wait_healthy() {
  local service="$1" deadline=$((SECONDS + HEALTH_TIMEOUT)) cid status

  while (( SECONDS < deadline )); do
    cid="$(docker compose ps -q "$service" 2>/dev/null || true)"

    if [[ -z "$cid" ]]; then
      sleep 3
      continue
    fi

    # A container that exited will never become healthy — bail immediately
    if [[ "$(docker inspect -f '{{.State.Running}}' "$cid")" != "true" ]]; then
      log "  ${service}: container is not running"
      return 1
    fi

    status="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$cid")"
    case "$status" in
      healthy)
        log "  ${service}: healthy"
        return 0
        ;;
      unhealthy)
        log "  ${service}: unhealthy"
        return 1
        ;;
      none)
        # No HEALTHCHECK defined in the image; running is the best signal
        log "  ${service}: running (no healthcheck defined)"
        return 0
        ;;
      *)
        sleep 3
        ;;
    esac
  done

  log "  ${service}: still '${status:-unknown}' after ${HEALTH_TIMEOUT}s"
  return 1
}

start_stack() {
  local tag="$1"
  IMAGE_TAG="$tag" docker compose pull --quiet || return 1
  IMAGE_TAG="$tag" docker compose up -d --remove-orphans || return 1
}

# ── Release ──────────────────────────────────────────────────────────────────
[[ -n "${PUBLIC_SITE_URL:-}" ]] || fail "PUBLIC_SITE_URL must name the public site"
log "pulling images"
release_ok=true
if ! start_stack "$NEW_TAG"; then
  release_ok=false
fi

public_health() {
  [[ -n "${PUBLIC_SITE_URL:-}" ]] || { log "PUBLIC_SITE_URL is required"; return 1; }
  curl -fsS --retry 3 --retry-delay 3 --retry-all-errors "${PUBLIC_SITE_URL%/}/api/v1/health" >/dev/null || return 1
  curl -fsS --retry 3 --retry-delay 3 --retry-all-errors "${PUBLIC_SITE_URL%/}/" >/dev/null || return 1
}

if [[ "$release_ok" == true ]]; then
  log "waiting for container and public health"
  for service in "${SERVICES[@]}"; do
    wait_healthy "$service" || { release_ok=false; break; }
  done
  if [[ "$release_ok" == true ]]; then public_health || release_ok=false; fi
fi

if [[ "$release_ok" == true ]]; then
  echo "$NEW_TAG" > "$TAG_FILE"
  log "deploy OK — now running ${NEW_TAG}"

  # Dangling images only. NEVER pass --volumes or -v: that would destroy the
  # sfp_uploads volume and mongo_data volume!
  log "pruning dangling images"
  docker image prune -f >/dev/null
  docker compose ps
  exit 0
fi

# ── Rollback ─────────────────────────────────────────────────────────────────
log "release FAILED — recent logs follow"
docker compose logs --tail=60 --no-color || true

if [[ -z "$PREV_TAG" || "$PREV_TAG" == "$NEW_TAG" ]]; then
  fail "no previous tag to roll back to; stack left as-is for inspection"
fi

log "rolling back to ${PREV_TAG}"
start_stack "$PREV_TAG" || fail "rollback startup failed; inspect the stack immediately"
for service in "${SERVICES[@]}"; do
  wait_healthy "$service" || fail "rollback health failed for ${service}"
done
public_health || fail "rollback public health failed"

fail "rolled back to ${PREV_TAG}; ${NEW_TAG} was not released"
