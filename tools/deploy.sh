#!/bin/sh
# Checks the site, then copies it to the server. usage: npm run deploy   (DEPLOY_HOST is an ssh host, "home" by default)
set -e
cd "$(dirname "$0")/.."
node tools/test/check.mjs
[ -f site/assets/radio/radio.json ] || { echo "site/assets/radio is missing: deploying now would delete the songs from the server. Run tools/radio.py first."; exit 1; }
tmp="$(mktemp -d)"; node tools/pack.mjs "$tmp"
# Everything new goes up first, the page last, and only then the old files go: nobody meets half a site.
host="${DEPLOY_HOST:-home}"
rsync -rltz --exclude /index.html "$tmp/" "$host:/srv/cv/"
rsync -rltz --delete "$tmp/" "$host:/srv/cv/"
ssh "$host" "chmod -R u=rwX,go=rX /srv/cv"
echo "deployed to $host"
