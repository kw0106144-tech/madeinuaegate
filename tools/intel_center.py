"""Writes schema/seed-intel-center.sql from config/intel-center/*.json (the staging research of 12 Dec 2026, exported by
tools/intel_center_export.py): the private buyers, the private RFQs and purchase requests, the projects and their supply needs, the
procurement platforms, and one «imported» history row per record.
    python3 tools/intel_center.py            write the seed and functions/_lib/intel-center-data.js (the tiers)
    python3 tools/intel_center.py --check    exit 1 when the seed is not current (functions/_tests/intel-center.test.mjs)
INSERT OR IGNORE only (deploy/check_schema.py): a row reaches D1 once; a decision recorded in /admin is never overwritten.
What members see on day one: private buyers (pending ownership ones carry the «under review» label), closed RFQs as Closed, projects,
supply needs as potential (never a purchase request). Not shown until the team decides: state-linked or unverified owners, and
requests whose state could not be proved."""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'config', 'intel-center')
OUT = os.path.join(ROOT, 'schema', 'seed-intel-center.sql')       # sorts after intel-center.sql
CFG_IN = os.path.join(ROOT, 'config', 'intel-center.json')
CFG_JS = os.path.join(ROOT, 'functions', '_lib', 'intel-center-data.js')   # the Functions read the tiers as a module
T0 = '2026-12-12T00:00:00.000Z'
SRC = 'private-research-2026-12'
COUNTRIES = {'SA', 'EG', 'AE', 'QA', 'OM', 'KW'}
ACCESS = {'ACTIVE_RFQ_ACCESS', 'BUYER_INVITATION_REQUIRED', 'SUPPLIER_REGISTRATION', 'DIRECT_PROCUREMENT_CONTACT', 'NO_PUBLIC_PROCUREMENT_ACCESS'}
CAT = {'HVAC': 'hvac', 'cables & switchgear': 'electrical', 'finishes': 'building_materials,wood_furniture', 'glazing/facade': 'building_materials,metals',
       'cement/concrete': 'building_materials', 'rebar': 'metals', 'piping & valves': 'metals,plastics_rubber', 'elevators': 'machinery',
       'fire protection': 'safety_security', 'landscaping/infrastructure': 'construction,agriculture', 'waterproofing/insulation': 'chemicals,building_materials',
       'formwork': 'construction,wood_furniture', 'FF&E': 'wood_furniture', 'low-current/ICT': 'it_telecom', 'power equipment': 'electrical,energy',
       'structural steel': 'metals', 'MEP (HVAC, electrical, plumbing)': 'hvac,electrical,water', 'pumps': 'machinery,water',
       'refrigeration/cooling': 'hvac', 'production lines/machinery': 'machinery', 'lifting equipment': 'machinery', 'utilities equipment': 'water,electrical',
       'packaging': 'paper_packaging,plastics_rubber', 'kitchen equipment': 'machinery,consumer', 'medical gases': 'pharma_medical',
       'medical equipment': 'pharma_medical', 'insulation': 'building_materials', 'roads/paving': 'construction,building_materials',
       'recycling equipment': 'environment_waste', 'raw materials': 'chemicals', 'marine works': 'logistics_marine,construction',
       'rehabilitation/maintenance': 'services_maintenance', 'controls/BMS': 'electrical,it_telecom', 'racks/IT infrastructure': 'it_telecom'}


def q(v):
    """A SQL literal; '--', '/*' and '*/' are split so deploy/check_schema.py never reads them as comments (the stored text is unchanged)."""
    if isinstance(v, bool):
        return '1' if v else '0'
    if isinstance(v, int):
        return str(v)
    s = str(v if v is not None else '').replace("'", "''")
    for a, b in (('--', "-' || '-"), ('/*', "/' || '*"), ('*/', "*' || '/")):
        while a in s:
            s = s.replace(a, b)
    return "'" + s + "'"


def ins(table, row):
    return 'INSERT OR IGNORE INTO %s (%s) VALUES (%s);' % (table, ', '.join(row), ', '.join(q(v) for v in row.values()))


def https(u):
    if u and not u.startswith('https://'):
        raise SystemExit('intel_center: link is not https: ' + u)
    return u or ''


def stage_key(t):
    t = (t or '').lower()
    if re.search(r'complet|handed over|opened|inaugurat', t): return 'completed'
    if re.search(r'under construction|construction (start|began|under ?way|progress)|works? (start|began|under ?way)|piling|excavation|superstructure|enabling works', t): return 'construction'
    if re.search(r'award|contract (signed|won)|appointed|main works deal', t): return 'awarded'
    if re.search(r'tender|bid', t): return 'tender'
    if re.search(r'design|masterplan|consultan', t): return 'design'
    return 'announced'


def norm(s):
    return re.sub(r'[^a-z0-9]+', ' ', re.sub(r'\(.*?\)', '', (s or '').lower())).strip()


def hist(kind, rid, after):
    return ins('intel_record_history', {'record_type': kind, 'record_id': rid, 'action': 'imported', 'actor': 'import:' + SRC,
                                        'before_json': '', 'after_json': json.dumps(after, ensure_ascii=False, separators=(',', ':')), 'created_at': T0})


def render():
    L = lambda n: json.load(open(os.path.join(D, n + '.json'), encoding='utf-8'))
    buyers, rfqs, projects, supply, platforms = L('buyers'), L('rfqs'), L('projects'), L('supply'), L('platforms')
    out, ids = ['-- GENERATED by tools/intel_center.py from config/intel-center/*.json. Do not edit by hand.'], set()
    names = {}
    for b in buyers:
        if b['id'] in ids: raise SystemExit('intel_center: duplicate id ' + b['id'])
        ids.add(b['id'])
        if b['country'] not in COUNTRIES: raise SystemExit('intel_center: country outside the six: ' + b['id'])
        if b['access_class'] not in ACCESS: raise SystemExit('intel_center: unknown access class: ' + b['id'])
        for k in ('website', 'procurement_url', 'registration_url', 'rfq_page_url', 'contact_source_url', 'ownership_evidence_url', 'source_url'):
            https(b[k])
        review = 'published' if b['ownership_list'] == 'private' else 'pending'
        row = {k: b[k] for k in ('id', 'name_en', 'country', 'city', 'sector', 'buyer_type', 'activity', 'website', 'products_bought', 'procurement_url',
                                 'registration_url', 'rfq_page_url', 'procurement_email', 'procurement_phone', 'contact_note', 'contact_source_url',
                                 'access_class', 'procurement_system', 'accepts_new_suppliers', 'receives_quotes', 'system_sends_rfqs', 'ownership',
                                 'ownership_list', 'ownership_review', 'ownership_note', 'ownership_evidence_url', 'group_note', 'same_as',
                                 'priority_rank', 'partnership_approach', 'source_url', 'evidence_quote', 'collected_on', 'verified_on', 'notes')}
        row.update(supply_sectors=','.join(b['supply_sectors']), buyer_status='potential', review=review, hidden=0, created_at=T0, updated_at=T0)
        out.append(ins('intel_buyers', row))
        out.append(hist('buyer', b['id'], {'source_url': b['source_url'], 'verified_on': b['verified_on'], 'review': review, 'ownership_list': b['ownership_list']}))
        names[norm(b['name_en'])] = b['id']
    for r in rfqs:
        https(r['source_url'])
        closed = r['status'] == 'closed'
        summary = '; '.join(x for x in (r['request_type'], r['category'], r['how_to_access']) if x)
        out.append(ins('intel_opps', {'id': r['id'], 'kind': 'private-rfq', 'basis': 'source', 'confidence': 100, 'source_id': SRC, 'ref': '',
                                      'title_ar': r['title'], 'title_en': r['title'], 'entity_ar': r['buyer'], 'entity_en': r['buyer'], 'market': 'local',
                                      'country': r['country'], 'summary_en': summary[:600], 'published': r['published'], 'closing': r['closing'],
                                      'source_url': r['source_url'], 'review': 'published' if closed else 'pending', 'reviewed_by': 'import:' + SRC,
                                      'dedup_key': 'center|' + r['id'], 'created_at': T0, 'updated_at': T0}))
        out.append(ins('intel_opp_detail', {'opp_id': r['id'], 'verify_state': 'verified' if closed else 'checking', 'verified_on': r['verified_on'],
                                            'outcome': 'closed' if closed else '', 'updated_at': T0}))
        out.append(hist('rfq', r['id'], {'source_url': r['source_url'], 'recheck': r['recheck'], 'evidence': r['recheck_evidence'][:300], 'verified_on': r['verified_on']}))
    for p in projects:
        for k in ('stage_source_url', 'contractor_source_url', 'value_source_url'): https(p[k])
        out.append(ins('intel_projects', {'id': p['id'], 'name_ar': p['name'], 'name_en': p['name'], 'owner_ar': p['owner'], 'owner_en': p['owner'],
                                          'contractor_ar': p['main_contractor'], 'contractor_en': p['main_contractor'], 'stage': stage_key(p['stage']),
                                          'market': 'local', 'country': p['country'], 'latest_en': p['stage'][:600], 'latest_date': '',
                                          'source_id': SRC, 'source_url': p['stage_source_url'],
                                          'review': 'pending' if p['owner_flag'] == 'state_linked_owner' else 'published',
                                          'dedup_key': 'center|' + p['id'], 'created_at': T0, 'updated_at': T0}))
        out.append(ins('intel_project_detail', {'project_id': p['id'], 'city': p['city'], 'project_type': p['type'], 'owner_ownership': p['owner_ownership'],
                                                'owner_flag': p['owner_flag'], 'stage_text': p['stage'], 'stage_source_url': p['stage_source_url'],
                                                'stage_source_date': p['stage_source_date'], 'stage_verified': p['stage_verified'],
                                                'contractor_documented': p['contractor_documented'], 'contractor_source_url': p['contractor_source_url'],
                                                'value_text': p['value'], 'value_source_url': p['value_source_url'], 'verified_on': p['verified_on'],
                                                'notes': p['notes'], 'updated_at': T0}))
        out.append(hist('project', p['id'], {'source_url': p['stage_source_url'], 'verified_on': p['verified_on'], 'owner_flag': p['owner_flag']}))
    flagged = {p['id'] for p in projects if p['owner_flag'] == 'state_linked_owner'}
    for s in supply:
        if s['category'] not in CAT: raise SystemExit('intel_center: no sector for category ' + s['category'])
        sid = 'sup-' + s['id']
        stated = s['basis'] == 'STATED'
        out.append(ins('intel_opps', {'id': sid, 'kind': 'supply', 'basis': 'source' if stated else 'ai_inferred', 'confidence': 100 if stated else 50,
                                      'source_id': SRC, 'title_ar': s['item'], 'title_en': s['item'], 'entity_ar': s['owner'], 'entity_en': s['owner'],
                                      'market': 'local', 'country': s['country'], 'sectors': CAT[s['category']],
                                      'summary_en': (('Named by the source' if stated else 'Estimate') + ' — ' + s['project'] + (': ' + s['reason'] if s['reason'] else ''))[:600],
                                      'source_url': https(s['source_url']), 'derived_from': s['project_id'],
                                      'review': 'pending' if s['project_id'] in flagged else 'published', 'reviewed_by': 'import:' + SRC,
                                      'dedup_key': 'center|' + sid, 'created_at': T0, 'updated_at': T0}))
        out.append(ins('intel_opp_detail', {'opp_id': sid, 'product_en': s['item'], 'specs_en': s['category'], 'supply_level': 'potential',
                                            'verify_state': 'verified' if stated else 'new', 'verified_on': s['verified_on'], 'updated_at': T0}))
        out.append(hist('supply', sid, {'basis': s['basis'], 'project_id': s['project_id'], 'source_url': s['source_url']}))
    for p in platforms:
        https(p['url']); https(p['registration_url'])
        out.append(ins('intel_platforms', {k: p[k] for k in ('id', 'name', 'url', 'countries', 'request_types', 'real_rfqs', 'registration', 'registration_url',
                                                              'access_conditions', 'fee', 'integration', 'terms_on_reuse', 'verified_on', 'notes')}
                       | {'review': 'published', 'hidden': 0, 'created_at': T0, 'updated_at': T0}))
        seen = set()
        for u in p['users']:
            if u['company'] in seen: continue
            seen.add(u['company'])
            n = norm(u['company'])
            bid = next((v for k, v in names.items() if k and (k == n or k.startswith(n + ' ') or n.startswith(k + ' '))), '')
            out.append(ins('intel_platform_users', {'platform_id': p['id'], 'company': u['company'], 'country': u['country'], 'ownership': u['ownership'],
                                                    'buyer_id': bid, 'evidence_url': https(u['evidence_url']), 'note': u['note']}))
        out.append(hist('platform', p['id'], {'url': p['url'], 'verified_on': p['verified_on']}))
    return '\n'.join(out) + '\n'


def render_cfg():
    c = json.load(open(CFG_IN, encoding='utf-8'))
    return ('/* GENERATED by tools/intel_center.py from config/intel-center.json: do not edit by hand. */\nexport default '
            + json.dumps(c, ensure_ascii=False, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    s, js = render(), render_cfg()
    if '--check' in sys.argv:
        cur = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
        cj = open(CFG_JS, encoding='utf-8').read() if os.path.exists(CFG_JS) else ''
        sys.exit(0 if cur == s and cj == js else 1)
    open(OUT, 'w', encoding='utf-8').write(s)
    open(CFG_JS, 'w', encoding='utf-8').write(js)
    print('intel_center: %d statements -> %s' % (s.count('\nINSERT'), OUT))
