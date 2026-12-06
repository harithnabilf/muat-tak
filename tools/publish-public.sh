#!/bin/sh
# Publish app/ to the public repo harithnabilf/muat-tak and its GitHub Pages site.
# Always use this script: it publishes only the last commit, never uncommitted files; it rewrites commit emails to the GitHub no-reply address and
# refuses to push if the build or the history contains anything that looks like a key or a contact detail.
# Usage (from the repo root): sh tools/publish-public.sh
set -eu
ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"
REPO=https://github.com/harithnabilf/muat-tak.git
NOREPLY=205104106+harithnabilf@users.noreply.github.com
TMP="${TMPDIR:-/tmp}/muat-tak-pages-$$"

# Never ship secrets: API key shapes, formatted Malaysian mobile numbers, the owner's mail domain,
# and the owner's own phone digits read from the private profile at run time (never stored here).
BAD='AIza[0-9A-Za-z_-]{20}|sk-[A-Za-z0-9]{20}|gsk_[A-Za-z0-9]{20}|sk-or-v1-|@gmail\.com|\+60 ?1[0-9]|01[0-9]-[0-9]{3,4} ?[0-9]{4}'
# Found from the main checkout, so it also works from a git worktree.
PROFILE="$(cd "$(git rev-parse --git-common-dir)/.." && pwd)/../../../profile.md"
if [ -f "$PROFILE" ]; then
  OWN_DIGITS=$(grep -i '^- Phone:' "$PROFILE" | head -1 | sed -E 's/\(.*//; s/[^0-9]//g')
  [ -n "$OWN_DIGITS" ] && BAD="$BAD|$OWN_DIGITS"
fi

# Everything below works on a throwaway clone of the last commit, so uncommitted work in this
# folder (other sessions' edits included) never reaches the site or the public repo.
CLONE="${TMPDIR:-/tmp}/muat-tak-split-$$"
trap 'rm -rf "$CLONE" "$TMP"' EXIT
rm -rf "$CLONE" && git clone -q --no-local "$ROOT" "$CLONE"
SHA=$(git -C "$CLONE" rev-parse --short HEAD)
echo "Publishing commit $SHA"

echo "1/5 install, test and build that commit"
( cd "$CLONE/app" && npm ci --prefer-offline --no-audit --no-fund >/dev/null && npm test >/dev/null && npm run build >/dev/null )

echo "2/5 scan the build"
if grep -rEl "$BAD" "$CLONE/app/dist"; then echo "Refusing: the build contains a key or a contact detail." >&2; exit 1; fi

echo "3/5 split app/ and rewrite commit emails"
# The clone is rewritten; this repo's branches are not.
(
  cd "$CLONE"
  git subtree split --prefix app -b muat-tak-public >/dev/null
  FILTER_BRANCH_SQUELCH_WARNING=1 git filter-branch -f --env-filter \
    "export GIT_AUTHOR_EMAIL=$NOREPLY; export GIT_COMMITTER_EMAIL=$NOREPLY" muat-tak-public >/dev/null
  if git log muat-tak-public --format='%ae %ce' | grep -v "^$NOREPLY $NOREPLY\$"; then echo "Refusing: an email was not rewritten." >&2; exit 1; fi
  if git log -p muat-tak-public | grep -E "$BAD" >/dev/null; then echo "Refusing: the public history contains a key or a contact detail." >&2; exit 1; fi
  echo "4/5 push main"
  git push -f "$REPO" muat-tak-public:main
)

echo "5/5 push the site to gh-pages"
rm -rf "$TMP" && cp -r "$CLONE/app/dist" "$TMP" && touch "$TMP/.nojekyll"
( cd "$TMP" && git init -q -b gh-pages && git add -A \
  && git -c user.name="Harith Nabil" -c user.email="$NOREPLY" commit -q -m "Deploy $SHA" \
  && git push -q -f "$REPO" gh-pages )
echo "Done: commit $SHA at https://harithnabilf.github.io/muat-tak/ (Pages takes about a minute)"
