#!/usr/bin/env bash
# The build command of the Cloudflare Pages project "madeinuaegate" when Cloudflare builds this branch (cloudflare-live) itself, instead of
# GitHub Actions (owner 2026-12-28: the site must be published today; GitHub's free monthly minutes are used up).
# It runs every check of .github/workflows/deploy-site.yml in the same order. Any failure ends with a non-zero code, and Pages then
# publishes nothing: the site online stays as it is.
# Not done here, on purpose:
#   - D1 (backup, schema/, schema-taxonomy/): this branch may not change them. The gate below stops the build when functions/ or a schema
#     differs from the version published by GitHub Actions on 2026-12-25 (commit 7952ae0), so the database is never touched.
#   - Pages secrets: they stay on Cloudflare as they are. NGENIUS_ENV is in this branch's wrangler.toml, as the workflow writes it.
# deploy/CLOUDFLARE_DRY_RUN present: everything is built and checked, then the build is ended on purpose with code 1 (nothing goes online).
set -euo pipefail
cd "$(dirname "$0")/.."
echo "branch ${CF_PAGES_BRANCH:-local}, commit ${CF_PAGES_COMMIT_SHA:-local}; $(python3 --version), node $(node --version)"
if [ -n "${CF_PAGES_BRANCH:-}" ] && [ "$CF_PAGES_BRANCH" != "cloudflare-live" ]; then echo "only the branch cloudflare-live is built here"; exit 1; fi

echo "== the full history (sitemap dates)"
if [ "$(git rev-parse --is-shallow-repository)" = true ]; then git fetch -q --unshallow 2>/dev/null || echo "no full history here: the sitemap takes its dates from deploy/cloudflare-lastmod.json"; fi

echo "== functions and database schema are the published ones"
NOW="$(git ls-tree -r HEAD -- functions schema schema-taxonomy worker-inbox | grep -v 'functions/_tests/' | sha256sum | cut -d' ' -f1)"
test "$NOW" = "1d140e8dba77a0b29066bc242f57c766f8d39cff9aa15eb9f2426cb5e15cf816" || { echo "functions/ or a schema changed: publish this through deploy-site (backup and schema step)"; exit 1; }
grep -q '^NGENIUS_ENV = "live"$' wrangler.toml
grep -q '^binding = "DB"$' wrangler.toml

echo "== tests"
node --test functions/_tests/*.test.mjs > /tmp/tests.log 2>&1 || { tail -60 /tmp/tests.log; exit 1; }
grep -E '^(# |ℹ )(tests|pass|fail) ' /tmp/tests.log || true
echo "== schema and taxonomy checks"
python3 deploy/check_schema.py schema && python3 deploy/check_schema.py schema-taxonomy
python3 tools/master_taxonomy.py --check
node tools/dup_review.mjs --check
for r in 5 6 7 8; do node tools/owner_decisions_r$r.mjs --check; done

echo "== build and check"
bash deploy/build.sh _stage
python3 - <<'PY'
import json, re
p = '_stage/sitemap.xml'; s = open(p, encoding='utf-8').read()
if '<lastmod>' not in s:
    d = json.load(open('deploy/cloudflare-lastmod.json', encoding='utf-8'))
    s = re.sub(r'<loc>([^<]+)</loc>', lambda m: m.group(0) + ('<lastmod>%s</lastmod>' % d[m.group(1)] if d.get(m.group(1)) else ''), s)
    open(p, 'w', encoding='utf-8').write(s)
print('sitemap:', s.count('<loc>'), 'addresses,', s.count('<lastmod>'), 'dates')
PY
test "$(find _stage -type f | wc -l)" -gt 1300
grep -q 'ASNANI\|Technosteel\|TechnoSteel\|Unger' -r _stage/data/factories.js || { echo "the steel companies are missing"; exit 1; }

if [ -f deploy/CLOUDFLARE_DRY_RUN ]; then echo "DRY RUN OK: every check passed. Ended on purpose, nothing was published."; exit 1; fi
echo "ALL CHECKS PASSED: Pages publishes _stage now"
