#!/bin/sh
# Deploy the app to Cloudflare Pages (project "muattak", https://muattak.pages.dev/), free plan.
# It builds only this checkout's HEAD commit, never uncommitted files, and refuses to deploy if the build contains
# anything that looks like a key or a contact detail.
# Needs, in the environment or in the private .env (C:\Users\User\Documents\Claude\.env):
#   CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_WORKERS_TOKEN (the "Edit Cloudflare Workers" template, which
#   includes Cloudflare Pages: Edit). Only those two values are read, and only after the build.
# Usage (from the repo root): sh tools/deploy-site.sh
set -eu
ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"
PROJECT=muattak
WRANGLER=wrangler@4.171.1

# Never ship secrets: API key shapes, formatted Malaysian mobile numbers, the owner's mail domain,
# and the owner's own phone digits read from the private profile at run time (never stored here).
BAD='AIza[0-9A-Za-z_-]{20}|sk-[A-Za-z0-9]{20}|gsk_[A-Za-z0-9]{20}|sk-or-v1-|@gmail\.com|\+60 ?1[0-9]|01[0-9]-[0-9]{3,4} ?[0-9]{4}'
# Found from the main checkout, so it also works from a git worktree.
MAIN="$(cd "$(git rev-parse --git-common-dir)/.." && pwd)"
PROFILE="$MAIN/../../../profile.md"
ENVFILE="$MAIN/../../../.env"
if [ -f "$PROFILE" ]; then
  OWN_DIGITS=$(grep -i '^- Phone:' "$PROFILE" | head -1 | sed -E 's/\(.*//; s/[^0-9]//g')
  [ -n "$OWN_DIGITS" ] && BAD="$BAD|$OWN_DIGITS"
fi

# A throwaway clone of the last commit, so uncommitted work (other sessions' edits included) never ships.
CLONE="${TMPDIR:-/tmp}/muattak-deploy-$$"
trap 'rm -rf "$CLONE"' EXIT
rm -rf "$CLONE" && git clone -q --no-local "$ROOT" "$CLONE"
SHA=$(git -C "$CLONE" rev-parse --short HEAD)
echo "Deploying commit $SHA"

echo "1/3 install, test and build that commit"
( cd "$CLONE/app" && npm ci --prefer-offline --no-audit --no-fund >/dev/null && npm test >/dev/null && npm run build >/dev/null )

echo "2/3 scan the build"
# grep exits 1 when nothing matches; anything else (a match, or an error) stops the deploy.
set +e; grep -rEl "$BAD" "$CLONE/app/dist"; FOUND=$?; set -e
if [ "$FOUND" -ne 1 ]; then echo "Refusing: the build contains a key or a contact detail, or could not be scanned." >&2; exit 1; fi

echo "3/3 upload to Cloudflare Pages"
# Read just the two Cloudflare values, so nothing else from the private .env reaches the build or wrangler.
envval() { [ -f "$ENVFILE" ] && grep "^$1=" "$ENVFILE" | head -1 | cut -d= -f2- | tr -d '\r"' || true; }
ACCOUNT="${CLOUDFLARE_ACCOUNT_ID:-$(envval CLOUDFLARE_ACCOUNT_ID)}"
TOKEN="${CLOUDFLARE_WORKERS_TOKEN:-$(envval CLOUDFLARE_WORKERS_TOKEN)}"
: "${ACCOUNT:?missing CLOUDFLARE_ACCOUNT_ID}" "${TOKEN:?missing CLOUDFLARE_WORKERS_TOKEN}"
# --branch main makes it the production deploy, whatever branch this checkout is on.
( cd "$CLONE/app" && CLOUDFLARE_ACCOUNT_ID="$ACCOUNT" CLOUDFLARE_API_TOKEN="$TOKEN" \
  npx --yes "$WRANGLER" pages deploy dist --project-name "$PROJECT" --branch main \
  --commit-hash "$(git rev-parse HEAD)" --commit-message "Deploy $SHA" --commit-dirty=true )
echo "Done: commit $SHA at https://$PROJECT.pages.dev/"
