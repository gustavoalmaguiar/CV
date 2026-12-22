#!/bin/sh
# Checks the site, then copies site/ to the server. usage: npm run deploy   (DEPLOY_HOST is an ssh host, "home" by default)
set -e
cd "$(dirname "$0")/.."
node tools/test/check.mjs
rsync -rltz --delete --exclude .DS_Store site/ "${DEPLOY_HOST:-home}:/srv/cv/"
ssh "${DEPLOY_HOST:-home}" "chmod -R u=rwX,go=rX /srv/cv"
echo "deployed to ${DEPLOY_HOST:-home}"
