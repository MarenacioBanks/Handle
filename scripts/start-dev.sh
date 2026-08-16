#!/usr/bin/env bash
#
# Starts everything needed to manually test HandleV5 locally:
#   1. Docker engine (launches Docker Desktop on Windows if it isn't running)
#   2. Asterisk (SIP/VOIP test server, docker-compose.asterisk.yml)
#   3. A reachability check against the app's remote Supabase project
#   4. The Expo dev server
#
# Usage:
#   ./scripts/start-dev.sh            # expo start (press w/a/i to pick a platform)
#   ./scripts/start-dev.sh --web      # expo start --web directly
#   ./scripts/start-dev.sh --no-asterisk   # skip Asterisk (app-only testing)
#
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

WEB=0
WITH_ASTERISK=1
for arg in "$@"; do
  case "$arg" in
    --web) WEB=1 ;;
    --no-asterisk) WITH_ASTERISK=0 ;;
    *) echo "Unknown option: $arg" >&2; exit 1 ;;
  esac
done

log() { printf '\n==> %s\n' "$1"; }

# ── 1. Load .env ────────────────────────────────────────────────────────────
if [ ! -f .env ]; then
  echo "ERROR: .env not found. Copy .env.example to .env and fill in values first." >&2
  exit 1
fi
set -a
# shellcheck disable=SC1091
source .env
set +a

# ── 2. Docker engine ─────────────────────────────────────────────────────────
if [ "$WITH_ASTERISK" -eq 1 ]; then
  DOCKER_BIN="/c/Program Files/Docker/Docker/resources/bin"
  if ! command -v docker >/dev/null 2>&1 && [ -d "$DOCKER_BIN" ]; then
    export PATH="$PATH:$DOCKER_BIN"
  fi

  if ! command -v docker >/dev/null 2>&1; then
    echo "ERROR: docker CLI not found. Install Docker Desktop, or re-run with --no-asterisk." >&2
    exit 1
  fi

  log "Checking Docker engine"
  if ! docker info >/dev/null 2>&1; then
    echo "    Not responding — launching Docker Desktop..."
    DOCKER_DESKTOP_EXE="/c/Program Files/Docker/Docker/Docker Desktop.exe"
    if [ -f "$DOCKER_DESKTOP_EXE" ]; then
      "$DOCKER_DESKTOP_EXE" >/dev/null 2>&1 &
    fi
    printf '    Waiting for Docker engine'
    ready=0
    for _ in $(seq 1 60); do
      if docker info >/dev/null 2>&1; then
        ready=1
        break
      fi
      printf '.'
      sleep 2
    done
    echo ""
    if [ "$ready" -eq 0 ]; then
      echo "ERROR: Docker engine did not come up within 2 minutes." >&2
      exit 1
    fi
    echo "    Docker engine ready."
  else
    echo "    Already running."
  fi

  # ── 3. Asterisk (SIP/VOIP test server) ────────────────────────────────────
  log "Starting Asterisk (docker-compose.asterisk.yml)"
  docker compose -f docker-compose.asterisk.yml up -d

  printf '    Waiting for health check'
  healthy=0
  for _ in $(seq 1 30); do
    status=$(docker inspect -f '{{.State.Health.Status}}' asterisk-handle 2>/dev/null || echo "starting")
    if [ "$status" = "healthy" ]; then
      healthy=1
      break
    fi
    printf '.'
    sleep 2
  done
  echo ""
  if [ "$healthy" -eq 1 ]; then
    echo "    Asterisk is healthy."
  else
    echo "    WARNING: Asterisk did not report healthy in time — check 'docker logs asterisk-handle'." >&2
  fi
else
  log "Skipping Asterisk (--no-asterisk)"
fi

# ── 4. Supabase reachability check (remote project — not started locally) ───
log "Checking Supabase project reachability"
SUPA_URL="${EXPO_PUBLIC_SUPABASE_URL:-}"
SUPA_KEY="${EXPO_PUBLIC_SUPABASE_ANON_KEY:-${EXPO_PUBLIC_SUPABASE_KEY:-}}"

if [ -z "$SUPA_URL" ] || [ -z "$SUPA_KEY" ]; then
  echo "    WARNING: EXPO_PUBLIC_SUPABASE_URL / ANON_KEY missing from .env — app will run in Local/Prototype mode." >&2
else
  http_code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 \
    "$SUPA_URL/auth/v1/settings" -H "apikey: $SUPA_KEY" || echo "000")
  if [ "$http_code" = "200" ]; then
    echo "    Reachable ($SUPA_URL)."
  else
    cat >&2 <<EOF
    WARNING: Supabase project did not respond as expected (HTTP $http_code).
    Free-tier projects auto-pause after a week of inactivity. If this is a
    pause, resume it at:
      https://supabase.com/dashboard/project/$(echo "$SUPA_URL" | sed -E 's#https://([a-z0-9]+)\.supabase\.co.*#\1#')
    Login/signup will fail until it's active again.
EOF
  fi
fi

# ── 5. Expo dev server ───────────────────────────────────────────────────────
log "Environment summary"
if [ "$WITH_ASTERISK" -eq 1 ]; then
  cat <<'EOF'
    Asterisk WebSocket : ws://localhost:8088/ws
    Asterisk SIP (UDP) : localhost:5060
    Test extensions    : 1000/password123  1001/password456  1002/password789
    Asterisk CLI        : docker exec -it asterisk-handle asterisk -rvvv
EOF
fi

log "Starting Expo dev server"
if [ "$WEB" -eq 1 ]; then
  exec npx expo start --web
else
  exec npx expo start
fi
