#!/bin/sh
# Puts site/ at an address nobody can guess, to play it on a real phone before it goes live. usage: sh tools/try.sh
# Search engines are told to stay away. Each run gets a new address; the next real deploy removes them all.
set -e
cd "$(dirname "$0")/.."
node tools/test/check.mjs
[ -f site/assets/radio/radio.json ] || { echo "site/assets/radio is missing: the truck would have no songs. Run tools/radio.py first."; exit 1; }
host="${DEPLOY_HOST:-home}"; name="try-$(openssl rand -hex 12)"; tmp="$(mktemp -d)"; node tools/pack.mjs "$tmp"
sed 's#<head>#<head><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">#' "$tmp/index.html" > "$tmp/index.new"
grep -q 'name="robots" content="noindex' "$tmp/index.new"; mv "$tmp/index.new" "$tmp/index.html"
rsync -rltz "$tmp/" "$host:/srv/cv/$name/"
ssh "$host" "chmod -R u=rwX,go=rX '/srv/cv/$name'"
echo "https://gustavoaaguiar.com/$name/"
