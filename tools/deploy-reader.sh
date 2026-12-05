#!/bin/sh
# Deploy the public listing reader (app/worker/index.ts) to Cloudflare Workers, free plan.
# Uses the Cloudflare API directly (no wrangler). The AI keys are uploaded as Worker secrets in the
# same request and are never written into the repo or the build.
# Needs, in the environment or in the private .env (C:\Users\User\Documents\Claude\.env):
#   CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_WORKERS_TOKEN (a token made from the "Edit Cloudflare Workers"
#   template; CLOUDFLARE_API_TOKEN is used if that is missing), GEMINI_API_KEY, and optionally
#   MISTRAL_API_KEY and OPENROUTER_API_KEY.
# Usage (from the repo root): sh tools/deploy-reader.sh
set -eu
ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"
NAME=muat-tak-reader
ENVFILE="$ROOT/../../../.env"
if [ -f "$ENVFILE" ]; then set -a; . "$ENVFILE"; set +a; fi
TOKEN="${CLOUDFLARE_WORKERS_TOKEN:-${CLOUDFLARE_API_TOKEN:-}}"
: "${CLOUDFLARE_ACCOUNT_ID:?missing}" "${TOKEN:?missing CLOUDFLARE_WORKERS_TOKEN}" "${GEMINI_API_KEY:?missing}"
API="https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/workers"
# Inside node_modules (gitignored), so Windows Python and curl see the same path as the shell.
WORK="$ROOT/app/node_modules/.deploy-reader"
rm -rf "$WORK" && mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT
umask 077

echo "1/4 bundle"
npx --prefix app rolldown app/worker/index.ts --format esm --platform browser --file "$WORK/index.js" >/dev/null

echo "2/4 upload with secrets and a rate limit"
# Python builds the metadata so keys never pass through the command line.
python - "$WORK/meta.json" <<'EOF'
import json, os, sys
b = [{"type": "ratelimit", "name": "LIMIT", "namespace_id": "4071", "simple": {"limit": 6, "period": 60}}]
for k in ("GEMINI_API_KEY", "MISTRAL_API_KEY", "OPENROUTER_API_KEY"):
    if os.environ.get(k): b.append({"type": "secret_text", "name": k, "text": os.environ[k]})
json.dump({"main_module": "index.js", "compatibility_date": "2026-11-01", "bindings": b}, open(sys.argv[1], "w"))
EOF
out=$(curl -sS -X PUT -H "Authorization: Bearer $TOKEN" "$API/scripts/$NAME" \
  -F "metadata=@$WORK/meta.json;type=application/json" -F "index.js=@$WORK/index.js;type=application/javascript+module")
echo "$out" | grep -q '"success": *true' || { echo "$out" | head -c 600; echo; echo "Upload failed." >&2; exit 1; }

echo "3/4 turn on the workers.dev address"
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' "$API/scripts/$NAME/subdomain" \
  -d '{"enabled":true,"previews_enabled":false}' | grep -q '"success": *true' || echo "Could not turn on workers.dev for the script (it may already be on)."

echo "4/4 find its address"
SUB=$(curl -s -H "Authorization: Bearer $TOKEN" "$API/subdomain" | python -c 'import json,sys; print((json.load(sys.stdin).get("result") or {}).get("subdomain",""))')
if [ -z "$SUB" ]; then echo "No workers.dev subdomain on this account yet: open Workers & Pages in the Cloudflare dashboard once to create it, then run this again." >&2; exit 1; fi
URL="https://$NAME.$SUB.workers.dev"
echo "Done: $URL"
curl -s "$URL/api/health"; echo
grep -q "$URL" app/src/reader/api.ts || echo "Set PUBLIC_READER in app/src/reader/api.ts to $URL, then publish the site."
