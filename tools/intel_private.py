"""Writes schema/seed-intel-private.sql from config/intel-private-sources.json: the private-sector source registry (phase two),
the government sources excluded from it (EXCLUDED_GOVERNMENT), the open flags and the management's approval queue.
    python3 tools/intel_private.py            write the seed
    python3 tools/intel_private.py --check    exit 1 when the seed is not current (functions/_tests/intel-private.test.mjs)
INSERT OR IGNORE only (deploy/check_schema.py): a row reaches D1 once; a decision recorded in /admin is never overwritten."""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'config', 'intel-private-sources.json')
REG = os.path.join(ROOT, 'config', 'intel-sources.json')
OUT = os.path.join(ROOT, 'schema', 'seed-intel-private.sql')   # sorts after intel-private.sql
COUNTRIES = {'SA', 'EG', 'AE', 'QA', 'OM', 'KW'}
ACCESS = {'PUBLIC_AUTOMATED', 'OFFICIAL_API', 'RSS_FEED', 'AUTHORIZED_ACCOUNT', 'PAID_LICENSE', 'PARTNERSHIP_REQUIRED', 'MANUAL_VERIFICATION', 'INACTIVE'}
TYPES = {'public', 'supplier_portal', 'paid_database', 'buyer_company'}
OWNERSHIP = {'PRIVATE_VERIFIED', 'PRIVATE_LISTED_MAJORITY', 'STATE_OWNED_REVIEW', 'EXCLUDED_GOVERNMENT', 'UNKNOWN'}
ACTIVITIES = {'REAL_RFQ', 'PRIVATE_PURCHASE_REQUESTS', 'PRIVATE_COMPANY_PROCUREMENT', 'CONTRACT_AWARDS_WINNERS', 'PROJECT_NEWS_STAGES',
              'PROJECT_MATERIAL_NEEDS', 'SUPPLIER_REGISTRATION_ONLY'}
FLAGS = {'registration_not_rfq', 'possible_duplicate', 'dead_link'}
KINDS = {'registration', 'subscription', 'partnership', 'api_licence'}
COLS = ['id', 'name', 'country', 'url', 'final_url', 'test_result', 'inner_page', 'robots', 'terms_note', 'ownership', 'ownership_evidence',
        'source_type', 'access_status', 'access_note', 'activities', 'status', 'newest_item', 'items_seen', 'suitable', 'reason',
        'recommendation', 'last_verified', 'notes']


def q(v):
    """A SQL literal. The robots.txt notes hold '/*', '*/' and '--', which deploy/check_schema.py would read as comments (it strips
    comments before string literals), so those pairs are split across two literals joined with ||: the stored text is unchanged."""
    if isinstance(v, int):
        return str(v)
    s = str(v).replace("'", "''")
    for a, b in (('--', "-' || '-"), ('/*', "/' || '*"), ('*/', "*' || '/")):
        while a in s:
            s = s.replace(a, b)
    return "'" + s + "'"


def url_ok(u):
    return u == '' or u.startswith('https://')


def render():
    doc = json.load(open(SRC, encoding='utf-8'))
    reg_ids = {s['id'] for s in json.load(open(REG, encoding='utf-8'))['sources']}
    day = doc['reviewed_on']
    out, ids = [], set()
    for s in doc['sources']:
        if s['id'] in ids or s['id'] in reg_ids:
            raise SystemExit('intel_private: duplicate id ' + s['id'])
        ids.add(s['id'])
        if s['country'] not in COUNTRIES:
            raise SystemExit('intel_private: country outside the six: %s (%s)' % (s['country'], s['id']))
        for k, allowed in (('access_status', ACCESS), ('source_type', TYPES), ('ownership', OWNERSHIP)):
            if s[k] not in allowed:
                raise SystemExit('intel_private: unknown %s %s (%s)' % (k, s[k], s['id']))
        if not url_ok(s['url']) or not url_ok(s['final_url']):
            raise SystemExit('intel_private: link is not https (%s)' % s['id'])
        for a in s['activities']:
            if a['type'] not in ACTIVITIES or not url_ok(a['url']):
                raise SystemExit('intel_private: bad activity in %s' % s['id'])
        row = dict(s, activities=json.dumps(s['activities'], ensure_ascii=False, separators=(',', ':')))
        out.append('INSERT OR IGNORE INTO intel_private_sources (%s, created_at, updated_at) VALUES (%s, %s, %s);' % (
            ', '.join(COLS), ', '.join(q(row[c]) for c in COLS), q(day), q(day)))
    out.append('-- EXCLUDED_GOVERNMENT: kept for review, never collected by the private system.')
    refs = set()
    for e in doc['exclusions']:
        ok = (e['origin'] == 'registry' and e['ref'] in reg_ids) or (e['origin'] == 'private_review' and e['ref'] in ids)
        if not ok or e['ref'] in refs:
            raise SystemExit('intel_private: exclusion %s does not match a source' % e['ref'])
        refs.add(e['ref'])
        out.append('INSERT OR IGNORE INTO intel_source_exclusions (ref, origin, name, country, url, created_at) VALUES (%s, %s, %s, %s, %s, %s);' % (
            q(e['ref']), q(e['origin']), q(e['name']), q(e['country']), q(e['url']), q(day)))
    out.append('-- Open flags for the team.')
    seen = set()
    for f in doc['flags']:
        if f['kind'] not in FLAGS or (f['ref'] not in reg_ids and f['ref'] not in ids):
            raise SystemExit('intel_private: bad flag %s %s' % (f['ref'], f['kind']))
        if (f['ref'], f['kind']) in seen:
            continue
        seen.add((f['ref'], f['kind']))
        out.append('INSERT OR IGNORE INTO intel_source_flags (ref, kind, detail, created_at) VALUES (%s, %s, %s, %s);' % (q(f['ref']), q(f['kind']), q(f['detail']), q(day)))
    out.append('-- The management approval queue: nothing is registered, paid or signed from here.')
    aids = set()
    by_id = {s['id']: s for s in doc['sources']}
    for a in doc['approvals']:
        s = by_id.get(a['source_id'])
        if not s or a['kind'] not in KINDS or a['id'] in aids or not url_ok(a['url']):
            raise SystemExit('intel_private: bad approval %s' % a['id'])
        if s['ownership'] in ('EXCLUDED_GOVERNMENT', 'STATE_OWNED_REVIEW'):
            raise SystemExit('intel_private: approval for a government or state-owned source %s' % a['id'])
        aids.add(a['id'])
        out.append('INSERT OR IGNORE INTO intel_approvals (id, source_id, kind, url, purpose, terms_note, created_at) VALUES (%s, %s, %s, %s, %s, %s, %s);' % (
            q(a['id']), q(a['source_id']), q(a['kind']), q(a['url']), q(a['purpose']), q(a['terms_note']), q(day)))
    return ('-- GENERATED by tools/intel_private.py from config/intel-private-sources.json: do not edit by hand.\n'
            '-- The private-sector source registry (schema/intel-private.sql). INSERT OR IGNORE only.\n' + '\n'.join(out) + '\n')


if __name__ == '__main__':
    text = render()
    if '--check' in sys.argv:
        cur = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
        if cur != text:
            print('intel_private: schema/seed-intel-private.sql is not current: run python3 tools/intel_private.py'); sys.exit(1)
        print('intel_private: OK'); sys.exit(0)
    open(OUT, 'w', encoding='utf-8').write(text)
    print('intel_private: %d sources -> schema/seed-intel-private.sql' % text.count('INTO intel_private_sources '))
