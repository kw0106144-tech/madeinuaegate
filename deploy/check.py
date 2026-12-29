"""Checks a built folder before it is uploaded to Cloudflare Pages.
Refuses: too many files, a file over 25 MiB, a secret-looking value, an empty home page, a hand-typed or disagreeing count."""
import os, re, sys

out = sys.argv[1]
LIMIT_FILES, LIMIT_BYTES = 20000, 25 * 1024 * 1024
SECRET = re.compile(rb'(sk-[A-Za-z0-9_-]{24,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|cfut_[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)')
errors, n = [], 0
for d, _, fs in os.walk(out):
    for f in fs:
        p = os.path.join(d, f); n += 1
        size = os.path.getsize(p)
        if size > LIMIT_BYTES:
            errors.append('too big (%d MiB): %s' % (size // 1048576, os.path.relpath(p, out)))
        if f.endswith(('.html', '.js', '.json', '.txt', '.xml', '.css', '.webmanifest')):
            with open(p, 'rb') as fh:
                if SECRET.search(fh.read()):
                    errors.append('secret-looking value: ' + os.path.relpath(p, out))

# ---- counts (owner 2026-11-28): «every number on the home page and sub-pages is computed from the data and agrees across pages».
# site.py fills every count from the data files ({{N_<KEY>}}) and writes _counts.json; here every built page is read as a visitor
# sees it (a number animated by data-count / data-n is that number) and a number in front of a directory / product / tender /
# opportunity / RFQ / award / project / news word must be one of the computed counts of that kind, or an approved figure of
# COUNT_ALLOW (the owner's registered total, plan limits, a sourced fact about a zone or a programme). The same words with two
# different numbers on two pages is refused too.
import html as _html, json as _json
_COUNT_KIND = [  # (kind, the word after the number), first match wins
    ('rfq', r'طلبات? عروض? (?:ال)?أسعار|طلبات? عرض سعر|طلبات? سعر|طلباً'),
    ('tend', r'مناقصات|مناقصتان|مناقصة|فرصة(?! عمل| وظيف)|فرص(?! عمل| العمل| وظيف)'),
    ('award', r'ترسيات|ترسية'),
    ('proj', r'مشروعات|مشاريع|مشروعاً|مشروع(?! قانون)'),
    ('prod', r'منتجات|منتجاً|منتج'),
    ('news', r'أخبار|خبراً|خبر'),
    ('zones', r'منطقة صناعية وحرة|مناطق صناعية وحرة'),
    ('dir', r'منشآت|منشأة|مصانع|مصنعاً|مصنع|شركات|شركة'),
]
_COUNT_KEYS = {'dir': ('N_DIR', 'N_DIR_FLOOR', 'N_FAC', 'N_PUB'), 'prod': ('N_PROD', 'N_PROD_FLOOR'),
               'tend': ('N_TEND', 'N_TEND_FLOOR', 'N_ALL', 'N_OPEN', 'N_OPPS', 'N_OPPS_OPEN', 'N_TEND_OPEN'), 'rfq': ('N_RFQ', 'N_RFQ_FLOOR', 'N_ALL', 'N_OPEN', 'N_RFQ_OPEN'),
               'award': ('N_AWARDS',), 'proj': ('N_PROJ',), 'news': ('N_NEWS',), 'zones': ('N_ZONES',)}
_CNUM = r'(?<![\w.,/:\-])([0-9٠-٩][0-9٠-٩,٬]*)(\s*ألف)?(\s*\+)?\s*'
_CRX = re.compile(_CNUM + '(' + '|'.join('(?:%s)' % w for _, w in _COUNT_KIND) + r')(?![\u0621-\u0652])((?:\s+(?![0-9\u0660-\u0669])[^\s<>|·،,.:;!؟?()«»"\'\[\]{}]+){0,3})')
_CKIND = [(k, re.compile('^(?:%s)' % w)) for k, w in _COUNT_KIND]
_ANIM = re.compile(r'(<(\w+)\b[^>]*?\bdata-(?:count|n)="([0-9,]+)"[^>]*>)[^<]*(</\2>)')

def _page_text(h):
    h = re.sub(r'<style\b[^>]*>.*?</style>', ' ', h, flags=re.S | re.I)
    h = _ANIM.sub(lambda m: m.group(1) + m.group(3) + m.group(4), h)   # the number the visitor sees once it has counted up
    h = re.sub(r'<[^>]+>', ' ', h)
    return re.sub(r'\s+', ' ', _html.unescape(h))

def check_counts(out, pages, allow, errors):
    """pages: [(relative path, Arabic page html)]; allow: [(page regex, text regex, why)]"""
    cp = os.path.join(out, '_counts.json')
    if not os.path.exists(cp):
        errors.append('counts: _counts.json is missing (site.py writes it: the counts were not computed)'); return
    C = _json.load(open(cp, encoding='utf-8'))
    ok = dict((k, set(C[x] for x in keys if isinstance(C.get(x), int))) for k, keys in _COUNT_KEYS.items())
    seen, used, found = {}, set(), 0
    for rel, h in pages:
        t = _page_text(h)
        for m in _CRX.finditer(t):
            num, thou, word = m.group(1), m.group(2), m.group(4)
            n = int(num.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')).replace(',', '').replace('٬', '') or 0) * (1000 if thou else 1)
            if n == 0 or (1990 <= n <= 2100 and not thou and ',' not in num):
                continue   # a placeholder the page's script fills, or a year
            kind = next(k for k, rx in _CKIND if rx.match(word))
            ctx = t[max(0, m.start() - 40):m.end()]
            found += 1
            hit = [i for i, (pg, rx, _) in enumerate(allow) if re.search(pg, rel) and re.search(rx, ctx)]
            if hit:
                used.update(hit); continue
            if n not in ok[kind]:
                errors.append('counts: %s shows «%s» — not a count computed from the data (%s: %s); compute it in site.py ({{N_…}}) or, for an '
                              'approved figure, add it to COUNT_ALLOW' % (rel, m.group(0).strip(), kind, ', '.join(str(x) for x in sorted(ok[kind])) or 'none'))
                continue
            label = re.sub(r'\s+', ' ', (word + m.group(5)).strip())
            seen.setdefault((kind, label), {}).setdefault(n, set()).add(rel)
    for (kind, label), vals in sorted(seen.items()):
        per = {}
        for v, ps in vals.items():
            for pg in ps: per.setdefault(pg, set()).add(v)
        if len(vals) > 1 and all(len(x) < 3 for x in per.values()):   # a label with 3+ numbers on one page is a table (per region, per sector)
            errors.append('counts: «%s» shows different numbers on different pages: %s' % (label, '; '.join('%s on %s' % (v, ', '.join(sorted(p)[:3])) for v, p in sorted(vals.items()))))
    for i, (pg, rx, why) in enumerate(allow):
        if i not in used:
            print('check: note: COUNT_ALLOW entry %r matches no page today (%s)' % (rx, why))
    print('check: counts: %d numbers next to count words, all computed or approved' % found if not [e for e in errors if e.startswith('counts:')] else 'check: counts: REFUSED')

# approved figures and words that are not platform counts (page regex, text regex, why); a stale entry is reported, never silently kept
COUNT_ALLOW = [
    (r'', r'12 ألف', "the owner's approved registered total («12 ألف»)"),
    (r'^(home|index|register)\.html$', r'(?:حتى |["«] *)\d+ منتج', 'plan limits of the plan cards (data/plan.js), not a count'),
    (r'^(cities|region)\.html$', r'(?:أكثر من|نحو|تستضيف أكثر من|عبر) [\d,]+(?: ألف)? (?:شركة|مصنع)', "a zone's or an emirate's own published figure, not a platform count"),
    (r'^(home|index)\.html$', r'توطين إنتاج أكثر من 5000 منتج', 'the published target of the national localisation programme, not a platform count'),
    (r'^company-[a-z0-9-]+\.html$', r'.', "a company's own figure in its profile (data/factories.js, data/oldfac.js: its description and products), not a platform count"),
]
check_counts(out, [(f, open(os.path.join(out, f), encoding='utf-8', errors='replace').read()) for f in sorted(os.listdir(out)) if f.endswith('.html')], COUNT_ALLOW, errors)
# ---- official contacts of the public-source directory companies (owner decision 2026-11-28): data/factories.js MIGFAC may carry
# official_tel (a switchboard / landline / toll-free number, never a mobile) and official_email (a generic company mailbox on the
# company's own website domain, never a person's address), each with the pages it comes from (sources). Anything else is refused.
_GEN = set("info sales contact contactus contact-us enquiry enquiries inquiry inquiries office export exports marketing procurement purchasing business bd trade orders order customerservice customer.service customercare cs support hello mail admin reception general uae dubai abudhabi sharjah connect".split())
def check_contacts(out, errors):
    p = os.path.join(out, 'data', 'factories.js')
    if not os.path.exists(p):
        return
    s = open(p, encoding='utf-8').read()
    rows = _json.loads(s[s.index('window.MIGFAC=') + len('window.MIGFAC='):s.rindex(';')])
    n = 0
    for f in rows:
        if not f:
            continue
        nm = f.get('name_en') or f.get('name_ar')
        t, e = f.get('official_tel') or '', (f.get('official_email') or '').lower()
        if (t or e) and not [u for u in (f.get('sources') or []) if str(u).startswith('http')]:
            errors.append('contacts: %s has official contacts without the pages they come from (sources)' % nm)
        if t:
            n += 1
            d = re.sub(r'\D', '', t)
            if not re.match(r'^(971[234679]\d{7}|800\d{3,8}|971600\d{6})$', d):
                errors.append('contacts: %s official_tel %r is not a UAE landline, switchboard or toll-free number (mobiles never)' % (nm, t))
        if e:
            n += 1
            m = re.match(r'^([a-z0-9._-]+)@([a-z0-9.-]+\.[a-z]{2,})$', e)
            site = re.sub(r'^www\d*\.', '', re.sub(r'^[a-z]+://', '', (f.get('website') or '').lower())).split('/')[0]
            if not m or m.group(1) not in _GEN:
                errors.append('contacts: %s official_email %r is not a generic company mailbox' % (nm, e))
            elif not site or not (m.group(2) == site or m.group(2).endswith('.' + site) or site.endswith('.' + m.group(2))):
                errors.append("contacts: %s official_email %r is not on the company's own website domain (%s)" % (nm, e, site or 'none'))
    print('check: official contacts: %d values, all landline / generic company mailbox' % n if not [x for x in errors if x.startswith('contacts:')] else 'check: official contacts: REFUSED')
check_contacts(out, errors)
# ---- the official contacts of a project's parties (owner 2026-12-05): data/projects.js PROJECTS_REAL column 17, members only
# (tools/opps_split.mjs locks it): the same rules as above (a landline / switchboard / toll-free number, a generic mailbox on the
# party's own website domain, the https page it comes from); the built (public) copy must carry none of them
def check_project_contacts(out, errors):
    def rows_of(p):
        ls = [l for l in open(p, encoding='utf-8').read().split('\n') if l.startswith('MIG.PROJECTS_REAL = ')]
        return _json.loads(ls[0][len('MIG.PROJECTS_REAL = '):].rstrip().rstrip(';')) if ls else []
    src = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'projects.js')
    if not os.path.exists(src):
        return
    n = 0
    for r in rows_of(src):
        for c in (r[17] if len(r) > 17 and isinstance(r[17], list) else []):
            nm = '%s %s' % (r[0], c.get('name_en') or c.get('name_ar'))
            t, e = c.get('official_tel') or '', (c.get('official_email') or '').lower()
            site = re.sub(r'^www\d*\.', '', re.sub(r'^[a-z]+://', '', (c.get('website') or '').lower())).split('/')[0]
            u = c.get('source_url') or ''
            if not (c.get('name_ar') and c.get('name_en') and c.get('role_ar') and c.get('role_en')):
                errors.append('project contacts: %s needs name_ar / name_en / role_ar / role_en' % nm)
            if not u.startswith('https://') or not site or not (re.sub(r'^www\d*\.', '', u[8:].split('/')[0].lower()) == site or u[8:].split('/')[0].lower().endswith('.' + site)):
                errors.append("project contacts: %s source_url must be an https page of the party's own website (%s)" % (nm, site or 'none'))
            if t:
                n += 1
                if not re.match(r'^(971[234679]\d{7}|800\d{3,8}|971600\d{6}|0[234679]\d{7}|600\d{6})$', re.sub(r'\D', '', t)):
                    errors.append('project contacts: %s official_tel %r is not a UAE landline, switchboard or toll-free number (mobiles never)' % (nm, t))
            if e:
                n += 1
                m = re.match(r'^([a-z0-9._-]+)@([a-z0-9.-]+\.[a-z]{2,})$', e)
                if not m or m.group(1) not in _GEN:
                    errors.append('project contacts: %s official_email %r is not a generic company mailbox' % (nm, e))
                elif not (m.group(2) == site or m.group(2).endswith('.' + site) or site.endswith('.' + m.group(2))):
                    errors.append("project contacts: %s official_email %r is not on the party's own website domain (%s)" % (nm, e, site))
    pub = os.path.join(out, 'data', 'projects.js')
    if os.path.exists(pub) and [r for r in rows_of(pub) if len(r) > 17 and r[17]]:
        errors.append('project contacts: the public data/projects.js still carries the members-only contacts (column 17)')
    print('check: project contacts: %d values, members only' % n if not [x for x in errors if x.startswith('project contacts:')] else 'check: project contacts: REFUSED')
check_project_contacts(out, errors)
# ---- search engines (owner 2026-11-28: «تظهر في جوجل ونسق البيانات زي ما جوجل طالب»): every JSON-LD block parses and has a
# schema.org context, no rating / review is claimed, the sitemap lists each indexable page once at its clean address (never a
# redirecting .html address, a noindex page or a missing one), robots.txt names the sitemap, llms.txt exists.
def check_seo(out, errors):
    ld_rx = re.compile(r'<script type="application/ld\+json">(.*?)</script>', re.S)
    built = {}
    for f in sorted(os.listdir(out)):
        if not f.endswith('.html'): continue
        h = open(os.path.join(out, f), encoding='utf-8', errors='replace').read()
        built[f[:-5]] = h
        for blk in ld_rx.findall(h):
            try:
                j = _json.loads(blk)
            except ValueError as e:
                errors.append('seo: %s: JSON-LD does not parse (%s)' % (f, e)); continue
            if 'schema.org' not in str(j.get('@context', '')):
                errors.append('seo: %s: JSON-LD without the schema.org @context' % f)
            if re.search(r'"(aggregateRating|reviewRating|review)"|"@type": ?"(Review|AggregateRating)"', blk):
                errors.append('seo: %s: a rating or review in JSON-LD (none exists)' % f)
    sm = os.path.join(out, 'sitemap.xml')
    locs = re.findall(r'<loc>([^<]+)</loc>', open(sm, encoding='utf-8').read()) if os.path.exists(sm) else []
    if not locs: errors.append('seo: the sitemap is missing or empty')
    if len(locs) != len(set(locs)): errors.append('seo: the sitemap lists an address twice')
    for u in locs:
        k = re.sub(r'^https://madeinuaegate\.ae/', '', u) or 'home'
        if k.endswith('.html') or '#' in u or '?' in u: errors.append('seo: sitemap address that redirects or carries a fragment: ' + u); continue
        h = built.get(k)
        if h is None: errors.append('seo: sitemap address without a page: ' + u); continue
        if re.search(r'<meta name="robots" content="noindex', h): errors.append('seo: noindex page in the sitemap: ' + u)
        c = re.search(r'<link rel="canonical" href="([^"]+)"', h)
        if not c or c.group(1) != u: errors.append('seo: %s: canonical %s is not its sitemap address' % (k, c.group(1) if c else 'missing'))
    rb = os.path.join(out, 'robots.txt')
    if not os.path.exists(rb) or 'Sitemap: https://madeinuaegate.ae/sitemap.xml' not in open(rb, encoding='utf-8').read(): errors.append('seo: robots.txt without the sitemap line')
    if not os.path.exists(os.path.join(out, 'llms.txt')): errors.append('seo: llms.txt is missing')
    print('check: seo: %d sitemap addresses, %d pages with JSON-LD' % (len(locs), sum(1 for h in built.values() if 'application/ld+json' in h)) if not [e for e in errors if e.startswith('seo:')] else 'check: seo: REFUSED')
check_seo(out, errors)
if n > LIMIT_FILES:
    errors.append('too many files: %d' % n)
# no page address shows a file extension (khaled 2026-12-22, a standing rule): deploy/clean_urls.py cleaned the links of this build
_pg = {f[:-5] for f in os.listdir(out) if f.endswith('.html')}
_ext = re.compile(r'(?:href|action)=\\?["\'](?:https://(?:www\.)?madeinuaegate\.ae)?/?([a-z0-9-]+)\.html?(?=[#?"\'\\])')
for r, _, fs in os.walk(out):
    for f in fs:
        if f.endswith(('.html', '.js')):
            for m in _ext.finditer(open(os.path.join(r, f), encoding='utf-8', errors='replace').read()):
                if m.group(1) in _pg: errors.append('address with a file extension in %s: %s' % (f, m.group(0))); break
idx = os.path.join(out, 'index.html')
if not os.path.exists(idx) or os.path.getsize(idx) < 5000:
    errors.append('index.html is missing or empty')
if errors:
    print('check: REFUSED\n  ' + '\n  '.join(errors)); sys.exit(1)
print('check: OK, %d files' % n)
