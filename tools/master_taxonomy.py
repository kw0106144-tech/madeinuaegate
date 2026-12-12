"""The Made in master taxonomy v0.3 (owner 2026-12-12, Command 4) as a STAGING seed for D1.

Reads  config/master-taxonomy/master-taxonomy-v0.3.json   groups, 6,850 nodes, awarding-authority dimension, the 36 UAE generic RFQ
                                                         proposals, the handicraft boundaries, the procurement source categories
       config/master-taxonomy/mapping-v0.3.json          3,108 legacy mappings of the six platforms (nothing deleted, original labels kept)
       config/master-taxonomy/changes-v0.3.json          the v0.3 change log
Writes schema-taxonomy/seed-master-taxonomy.sql          INSERT OR IGNORE only (deploy/check_schema.py), applied on staging and live

    python3 tools/master_taxonomy.py            # write the seed
    python3 tools/master_taxonomy.py --check    # fail when the committed seed is not what the JSON makes

Rules kept here (owner): every node stays 'proposed' or 'deprecated' (the approval of v0.3 is for staging, recorded in tax_versions);
items still pending (17805, the 34 UNVERIFIED requests, HS/ISIC suggestions) stay pending; no legacy code is dropped; the per-record
RFQ proposals go to tax_assignment_review, never to tax_assignments; AG_SECTOR stays a separate dimension (match = 'excluded').
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = os.path.join(ROOT, 'config', 'master-taxonomy')
OUT = os.path.join(ROOT, 'schema-taxonomy', 'seed-master-taxonomy.sql')
VERSION = '0.3'
APPROVED_AT = '2026-12-12T19:18:18Z'
MAX_STMT = 60000  # D1 refuses a statement over 100 KB


class Raw(str):
    pass


def q(v):
    if isinstance(v, Raw):
        return str(v)
    if v is None or v == '':
        return 'NULL'
    if isinstance(v, bool):
        return '1' if v else '0'
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, (list, tuple)):
        v = ','.join(str(x) for x in v)
        if not v:
            return 'NULL'
    return "'" + str(v).replace("'", "''") + "'"


def inserts(table, cols, rows):
    out, head = [], 'INSERT OR IGNORE INTO %s (%s) VALUES\n' % (table, ', '.join(cols))
    cur, size = [], 0
    for r in rows:
        v = '(' + ', '.join(q(x) for x in r) + ')'
        if cur and size + len(v.encode('utf-8')) > MAX_STMT:
            out.append(head + ',\n'.join(cur) + ';')
            cur, size = [], 0
        cur.append(v); size += len(v.encode('utf-8')) + 2
    if cur:
        out.append(head + ',\n'.join(cur) + ';')
    return out


def build():
    t = json.load(open(os.path.join(CFG, 'master-taxonomy-v0.3.json'), encoding='utf-8'))
    m = json.load(open(os.path.join(CFG, 'mapping-v0.3.json'), encoding='utf-8'))
    log = json.load(open(os.path.join(CFG, 'changes-v0.3.json'), encoding='utf-8'))['log']
    nodes = t['nodes']
    ids = {n['id'] for n in nodes}
    assert len(ids) == len(nodes) == 6850, 'node ids'
    assert all(n['status'] in ('proposed', 'deprecated') for n in nodes), 'no node is approved in v0.3'
    gids = [g['group_id'] for g in t['groups']]
    st = []
    active = sum(1 for n in nodes if n['status'] != 'deprecated')
    st += inserts('tax_versions', ['version', 'status', 'approved_for', 'approved_by', 'approved_at', 'note'], [[
        VERSION, 'approved_for_staging', 'staging', 'khaled (owner)', APPROVED_AT,
        'الإصدار 0.3 معتمد للتطبيق على بيئة التجربة فقط، وليس على المنصات الحية. البنود المعلقة تبقى معلقة: الطلب 17805، والطلبات '
        'الـ34 غير الموثقة الملكية، واقتراحات أكواد HS وISIC. %d عقدة فعالة و%d كوداً موقوفاً.' % (active, len(nodes) - active)]])
    st += inserts('tax_groups', ['id', 'status', 'sort_order'], [[g, 'proposed', i + 1] for i, g in enumerate(gids)])
    rows = []
    for i, n in enumerate(nodes):
        parent = n['parent_id'] if n['level'] > 1 else n['group_id']
        rb = [x.strip() for x in (n.get('replaced_by') or '').split('/') if x.strip()]
        assert all(x in ids for x in rb), 'replaced_by %s' % n['id']
        rows.append([n['id'], parent, n['level'], n['group_id'], n.get('primary_sector') or n.get('sector_id'), n['status'],
                     n.get('source') or 'proposed', VERSION, rb[0] if rb else None, n.get('deprecated_in'), n.get('approval_note'),
                     n.get('hs'), n.get('isic'), i + 1])
    st += inserts('tax_nodes', ['id', 'parent_id', 'level', 'group_id', 'primary_sector_id', 'status', 'source', 'version', 'replaced_by',
                                'deprecated_in', 'approval_note', 'hs', 'isic', 'sort_order'], rows)
    rows = []
    for g in t['groups']:
        rows.append([g['group_id'], 'ar', g['ar'], None, None]); rows.append([g['group_id'], 'en', g['en'], None, None])
    for n in nodes:
        rows.append([n['id'], 'ar', n['ar'], n.get('description_ar'), n.get('ar_original')])
        rows.append([n['id'], 'en', n['en'], n.get('description_en'), None])
    st += inserts('tax_names', ['node_id', 'lang', 'name', 'description', 'name_original'], rows)
    rel = set()
    for n in nodes:
        for r in n.get('related') or []:
            if r in ids and r != n['id']:
                rel.add((n['id'], r, 'related'))
        for r in n.get('related_nodes') or []:
            if r in ids and r != n['id']:
                rel.add((n['id'], r, 'related_node'))
        for r in [x.strip() for x in (n.get('replaced_by') or '').split('/') if x.strip()][1:]:
            rel.add((n['id'], r, 'also_replaced_by'))
        for g in n.get('groups_secondary') or []:
            rel.add((n['id'], g, 'secondary_group'))
    for b in t['handicraft_boundaries']:
        if b['s119'] in ids and b['other'] in ids:
            rel.add((b['s119'], b['other'], 'boundary')); rel.add((b['other'], b['s119'], 'boundary'))
    st += inserts('tax_related', ['node_id', 'related_id', 'kind'], sorted(rel))
    rows, seen = [], set()
    for r in m:
        key = (r['platform'], r['list'], r['legacy_key'], r.get('legacy_en') or '')
        assert key not in seen, 'duplicate legacy key %r' % (key,)
        seen.add(key)
        node = r.get('v03_node') or r.get('v02_node') or r.get('primary_sector') or None
        if r['match'] == 'excluded':
            node = None
        assert node is None or node in ids, 'legacy row points to an unknown node %s' % node
        note = ' | '.join(x for x in (r.get('note'), r.get('used_for'), r.get('change_v03')) if x)
        rows.append([r['platform'], r['list'], r['legacy_key'], r.get('legacy_ref'), r.get('legacy_en') or Raw("''"), None,
                     r['list'].split(':', 1)[0], None, r.get('uses'), node, r.get('other_sectors'), r.get('group_hint'), r['match'],
                     r.get('aa_code'), note, VERSION])
    st += inserts('tax_legacy_map', ['platform', 'list', 'legacy_key', 'legacy_ref', 'legacy_label_en', 'source_repo', 'source_file',
                                     'source_line', 'record_count', 'node_id', 'other_node_ids', 'group_hint', 'match',
                                     'awarding_authority_code', 'note', 'version'], rows)
    st += inserts('tax_awarding_authority', ['code', 'name_ar', 'name_en', 'legacy_platform', 'legacy_list', 'legacy_key', 'status'],
                  [[a['code'], a['ar'], a['en'], a.get('legacy_platform'), a.get('legacy_list'), a.get('legacy_key'), a.get('status') or 'proposed']
                   for a in t['awarding_authority']])
    st += inserts('tax_changelog', ['id', 'node_id', 'action', 'old_value', 'new_value', 'by_email', 'at', 'version'],
                  [[i + 1, e.get('id'), e.get('kind'), e.get('old'), (e.get('new') or '') + ((' — ' + e['why']) if e.get('why') else ''),
                    None, '2026-12-12 18:00:00', VERSION] for i, e in enumerate(log)])
    st += inserts('proc_source_categories', ['code', 'name_ar', 'name_en', 'ownership', 'note'],
                  [[c['code'], c['ar'], c['en'], c.get('ownership'), c.get('note')] for c in t['procurement_source_categories']])
    st += inserts('buyer_ownership_classes', ['code', 'name_ar'], [list(x) for x in t['buyer_ownership_classes']])
    rows, pc, bo = [], [], []
    for p in t['uae_generic_proposals']:
        node = p.get('proposed_sector') or None
        if p['status'] == 'PENDING_CLASSIFICATION':
            node = None
        assert node is None or node in ids, 'proposal %s' % p['rfq_id']
        rows.append(['uae_oldrfq', p['rfq_id'], node, p.get('other_sectors'), p['status'], p.get('confidence'), p.get('basis'),
                     p.get('evidence'), p.get('reasoning'), p.get('flag'), p.get('title'), p.get('posted'), p.get('deadline'),
                     p.get('source_url'), p.get('original_category'), VERSION])
        cat = p.get('procurement_source_category') or 'UNVERIFIED'
        decided = cat != 'UNVERIFIED'
        buyer = {'GOVERNMENT_PROCUREMENT': 'ae-dubai-gov-esupply', 'STATE_OWNED_CORPORATE_PROCUREMENT': 'ae-adnoc'}.get(cat)
        pc.append(['uae_oldrfq', p['rfq_id'], cat, None, buyer, p.get('buyer_ownership') or 'UNVERIFIED',
                   ' | '.join(x for x in (p.get('ownership_evidence'), p.get('source_decision')) if x) or None,
                   'management_decision' if decided else 'proposed', 'khaled (owner)' if decided else None,
                   '2026-12-12T16:00:14Z' if decided else None])
        if buyer:
            bo.append([buyer, p['buyer_ownership'], p.get('ownership_evidence'), None, 'khaled (owner)', '2026-12-12T16:00:14Z'])
    assert len(rows) == 36
    st += inserts('tax_assignment_review', ['entity_type', 'entity_id', 'proposed_node_id', 'related_ids', 'status', 'confidence', 'basis',
                                            'evidence', 'reasoning', 'flag', 'title', 'posted', 'deadline', 'source_url', 'original_category',
                                            'version'], rows)
    st += inserts('procurement_classification', ['entity_type', 'entity_id', 'source_category', 'procurement_channel', 'buyer_id',
                                                 'buyer_ownership', 'evidence', 'status', 'verified_by', 'verified_at'], pc)
    st += inserts('buyer_ownership', ['buyer_id', 'ownership', 'evidence', 'source_url', 'verified_by', 'verified_at'], bo)
    st += review_fixes(t, m, ids, log_start=len(log) + 1)
    head = ('-- GENERATED by tools/master_taxonomy.py from config/master-taxonomy/*.json: do not edit by hand.\n'
            '-- schema-taxonomy/: staging and, since khaled approval of 2026-12-12 23:39 Cairo, live. INSERT OR IGNORE: a re-run adds nothing and changes nothing.\n')
    return head + '\n'.join(st) + '\n'


def source_name(rules, path):
    import re
    for pat, ar, en in rules:
        if re.search(pat, path):
            return ar, en
    return 'قائمة داخلية في المنصة', 'Platform internal list'


def review_fixes(t, m, ids, log_start):
    """Owner review 2026-12-12 21:37 (A-F). Adds rows only; the v0.3 rows above stay as they were (history)."""
    import re
    sn = json.load(open(os.path.join(CFG, 'source-names.json'), encoding='utf-8'))
    fx = json.load(open(os.path.join(CFG, 'rfq-review-corrections.json'), encoding='utf-8'))
    C, R = sn['countries'], fx['records']
    st = []
    pairs = sorted({(r['platform'], r['list']) for r in m})
    rows = []
    for pl, lst in pairs:
        ar, en = source_name(sn['rules'], lst.split(':', 1)[0])
        rows.append([pl, lst, C[pl][0], C[pl][1], ar, en])
    st += inserts('tax_source_names', ['platform', 'list', 'country_ar', 'country_en', 'name_ar', 'name_en'], rows)
    sar, sen = source_name(sn['rules'], 'data/oldrfq.js')
    rows, rel = [], []
    for p in t['uae_generic_proposals']:
        x = R.get(p['rfq_id'], {})
        pending = p['status'] == 'PENDING_CLASSIFICATION'
        prim = None if pending else p['proposed_sector']
        related = x['related'] if 'related' in x else (p.get('other_sectors') or [])
        assert prim is None or prim in ids
        for sid in related:
            assert sid in ids and sid != prim
            rel.append(['uae_oldrfq', p['rfq_id'], sid, (x.get('related_basis') or {}).get(sid) or p.get('reasoning') or '', 'related'])
        for sid, why in (x.get('dropped_related') or {}).items():
            rel.append(['uae_oldrfq', p['rfq_id'], sid, why, 'dropped'])
        bv = x.get('buyer_verification') or ('OWNERSHIP_UNVERIFIED' if x.get('named_entity') else 'UNVERIFIED_BUYER')
        basis = x.get('buyer_basis') or ('الاسم مذكور في وصف السجل فقط (%s)؛ لم يُتحقق أنه المشتري ولا من ملكيته' % x['named_role'] if x.get('named_entity')
                                         else 'السجل لا يذكر اسم المشتري')
        conf = x.get('confidence') or p.get('confidence')
        score = x['score'] if 'score' in x else fx['score_by_confidence'].get(p.get('confidence'))
        ev = re.sub(r'\s*\(data/[^)]*\)', '', p.get('evidence') or '')
        ev = re.sub(r'data/oldrfq\.js', sar, ev)
        rows.append(['uae_oldrfq', p['rfq_id'], 'UAE', sar, sen, 'data/oldrfq.js', p.get('source_url'), p['rfq_id'], p.get('title'),
                     p.get('description'), p.get('posted'), p.get('deadline'), p.get('qty'), x.get('buyer_name'), x.get('named_entity'),
                     x.get('named_role'), bv, basis, p.get('procurement_source_category') or 'UNVERIFIED', prim,
                     p['status'], x.get('rationale') or p.get('reasoning'), None if conf in (None, '—') else conf, score, ev, 0, None,
                     fx['read_at'], x.get('data_issue'), '0.3-r1'])
    st += inserts('rfq_classification', ['entity_type', 'entity_id', 'country', 'source_name_ar', 'source_name_en', 'source_file', 'source_url',
                                         'source_record_id', 'title', 'description', 'posted', 'deadline', 'qty', 'buyer_name', 'named_entity',
                                         'named_role', 'buyer_verification', 'buyer_basis', 'procurement_source_category', 'primary_sector_id',
                                         'classification_status', 'rationale', 'confidence_level', 'confidence_score', 'evidence', 'rfq_verified',
                                         'source_verified_at', 'record_read_at', 'data_issue', 'version'], rows)
    st += inserts('rfq_related_sectors', ['entity_type', 'entity_id', 'sector_id', 'basis', 'status'], rel)
    log = [
        ('013781', 'مراجعة طلب', 'S023 + S034, S097', 'S023 أساسي مقترح، بلا قطاعات مرتبطة — لا مواصفات تبرر S034 وS097 (مراجعة خالد F)'),
        ('013687', 'مراجعة طلب', 'S108 + S010, S028', 'S108 أساسي + S010 مرتبط — S028 بلا دليل في الوصف'),
        ('طلبات الإمارات الـ36', 'هيكل التصنيف', 'قطاع مقترح + قطاعات أخرى', 'قطاع أساسي واحد + قطاعات مرتبطة بدليل لكل منها، وسبب ودرجة ثقة ودليل وحالة مراجعة (مراجعة خالد C)'),
        ('طلبات الإمارات الـ36', 'التحقق من المشتري', 'UNVERIFIED', 'سبع حالات منفصلة للمشتري، وحالة الطلب نفسه منفصلة عنها (مراجعة خالد D وE)'),
        ('التصنيفات القديمة', 'شفافية المصدر', 'مسار الملف الداخلي', 'اسم مصدر مفهوم والدولة ورقم السجل؛ المسار للإدارة فقط (مراجعة خالد B)'),
    ]
    st += inserts('tax_changelog', ['id', 'node_id', 'action', 'old_value', 'new_value', 'by_email', 'at', 'version'],
                  [[log_start + i, a, b, c, d, None, '2026-12-12 19:37:30', '0.3-r1'] for i, (a, b, c, d) in enumerate(log)])
    st += inserts('tax_versions', ['version', 'status', 'approved_for', 'approved_by', 'approved_at', 'note'], [[
        '0.3-r1', 'staging_review_fixes', 'staging', None, None,
        'تصحيحات مراجعة خالد 12-12 (A-G) على بيئة التجربة. لا اعتماد تلقائي لأي تصنيف معلق.']])
    return st


if __name__ == '__main__':
    sql = build()
    if '--check' in sys.argv:
        cur = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
        if cur != sql:
            print('seed-master-taxonomy.sql is not current: run python3 tools/master_taxonomy.py'); sys.exit(1)
        print('seed-master-taxonomy.sql: current (%d bytes)' % len(sql.encode('utf-8')))
    else:
        open(OUT, 'w', encoding='utf-8').write(sql)
        print('wrote %s (%d bytes)' % (os.path.relpath(OUT, ROOT), len(sql.encode('utf-8'))))
