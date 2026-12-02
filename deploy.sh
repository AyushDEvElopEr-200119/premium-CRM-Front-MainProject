#!/usr/bin/env bash
# Deploy the Chauffeur Group dashboard with Docker (nginx, port 5173).
#
# First run on a server (needs Docker with the compose plugin; deploy the API first):
#   git clone https://github.com/legalameitix-a11y/premium-CRM-Front.git && cd premium-CRM-Front
#   VITE_SITE_URL_PT=https://uat.example.com ./deploy.sh
# Later deploys: ./deploy.sh   (pulls the latest code, rebuilds, restarts)
#
# Options (env vars; kept in .env after the first run):
#   BRANCH=main            git branch to deploy
#   PORT=5173              dashboard port
#   API_URL=...            the API as this server reaches it (default http://127.0.0.1:3007)
#   VITE_SITE_URL_PT=...   the Premium Transfers website, for the page builder's preview (also _AC and _PC)
#   SKIP_PULL=1            deploy the code as it is on disk
#
# HTTPS: put nginx, Caddy or a load balancer in front, forwarding to this port. It is needed: in production
# the sign-in cookie is only kept over HTTPS, so on plain http:// staff are signed out at every reload.

set -Eeuo pipefail
BRANCH="${BRANCH:-main}"
NAME=premium-dashboard
log()  { printf '\033[1;34m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m!!\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31mxx\033[0m %s\n' "$*" >&2; exit 1; }
trap 'die "Deploy failed at line $LINENO"' ERR
cd "$(dirname "${BASH_SOURCE[0]}")"

command -v docker >/dev/null || die "Docker is not installed. See https://docs.docker.com/engine/install/"
docker compose version >/dev/null 2>&1 || die "Docker Compose is not installed (apt install docker-compose-plugin)"
docker info >/dev/null 2>&1 || die "Cannot talk to Docker. Is it running, and is this user in the docker group (or using sudo)?"

if [ "${SKIP_PULL:-0}" != "1" ] && [ -d .git ]; then
  log "Pulling latest '${BRANCH}'"
  git fetch --prune origin
  git checkout "$BRANCH"
  git pull --ff-only origin "$BRANCH"
fi

[ -f .env ] || { log "Writing .env"; cp .env.example .env; }
set_env() {
  if grep -q "^$1=" .env; then sed -i.bak "s|^$1=.*|$1=$2|" .env && rm -f .env.bak; else echo "$1=$2" >> .env; fi
}
for key in PORT API_URL VITE_SITE_URL_PT VITE_SITE_URL_AC VITE_SITE_URL_PC; do
  if [ -n "${!key:-}" ]; then set_env "$key" "${!key}"; fi
done
get_env() { grep -E "^$1=" .env | tail -1 | cut -d= -f2- || true; }
APP_PORT="$(get_env PORT)"; APP_PORT="${APP_PORT:-5173}"
API="$(get_env API_URL)"
curl -fsS -m 10 "${API:-http://127.0.0.1:3007}/health/live" >/dev/null 2>&1 || warn "The API at ${API} does not answer yet; sign-in works once it does."

log "Building the image"
docker compose build dashboard
log "Starting the dashboard"
docker compose up -d --no-build dashboard

log "Waiting for :${APP_PORT}"
for _ in $(seq 1 45); do
  if curl -fsS -m 10 "http://127.0.0.1:${APP_PORT}/" >/dev/null 2>&1; then
    docker image prune -f >/dev/null || true
    log "Deploy complete: http://127.0.0.1:${APP_PORT}   Logs: docker logs -f ${NAME}"
    exit 0
  fi
  sleep 2
done
docker logs --tail 60 "$NAME" 2>&1 || true
die "The dashboard did not answer on :${APP_PORT}"
