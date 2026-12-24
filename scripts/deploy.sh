#!/usr/bin/env bash
# Deploys the checked-out commit on the server. Run by the deploy job on the self-hosted runner, as the
# user `party`; not meant to be run by hand or by agents. Each release is a fresh directory, so a failed
# deploy never touches the running one: switch the `current` symlink, restart, health-check, roll back.
set -euo pipefail

ROOT="${PARTY_ROOT:-/srv/party}"
PORT="${PARTY_PORT:-8410}"
SERVICE="${PARTY_SERVICE:-party-night}"
SHA="$(git rev-parse HEAD)"
REL="$ROOT/releases/$SHA"
KEEP=5

mkdir -p "$ROOT/releases" "$ROOT/data"
echo "==> Building release $SHA"
rm -rf "$REL.tmp" && mkdir -p "$REL.tmp"
git archive HEAD | tar -x -C "$REL.tmp"
echo "$SHA" > "$REL.tmp/REVISION"
(cd "$REL.tmp" && npm ci --omit=dev --no-audit --no-fund --loglevel=error)
rm -rf "$REL" && mv "$REL.tmp" "$REL"

PREV="$(readlink -f "$ROOT/current" 2>/dev/null || true)"
switch() { ln -sfn "$1" "$ROOT/current.new" && mv -Tf "$ROOT/current.new" "$ROOT/current"; }

healthy() {
  for _ in $(seq 1 30); do
    if body="$(curl -fsS "http://127.0.0.1:$PORT/api/health" 2>/dev/null)"; then
      if node -e 'const h=JSON.parse(process.argv[1]); process.exit(h.ok && h.commit===process.argv[2] && h.failed.length===0 ? 0 : 1)' "$body" "$1"; then
        echo "$body"; return 0
      fi
    fi
    sleep 1
  done
  return 1
}

echo "==> Switching to $SHA and restarting $SERVICE"
switch "$REL"
systemctl --user restart "$SERVICE"
if healthy "$SHA"; then
  echo "==> Live: $SHA"
else
  echo "!! Health check failed for $SHA" >&2
  journalctl --user -u "$SERVICE" -n 40 --no-pager >&2 || true
  if [ -n "$PREV" ] && [ -d "$PREV" ] && [ "$PREV" != "$REL" ]; then
    echo "==> Rolling back to $(basename "$PREV")" >&2
    switch "$PREV"
    systemctl --user restart "$SERVICE"
  fi
  exit 1
fi

echo "==> Pruning old releases (keeping $KEEP)"
ls -1dt "$ROOT"/releases/*/ 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r d; do
  [ "$(readlink -f "$d")" = "$(readlink -f "$ROOT/current")" ] || rm -rf "$d"
done
