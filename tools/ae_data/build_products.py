# -*- coding: utf-8 -*-
"""Adds the researched public-source products to the market (data/oldprod.js MIGOLDP), after the members' own products
(owner 2026-12-05: a full update «including products»; the pattern of madeinkuwaitgate tools/kw_data/build_products.py).

products-public.tsv, one product per line, tab-separated, UTF-8 (lines starting with # are comments):
  slug       the maker's row in data/factories.js (MIGFAC slug): every product belongs to a company of the directory
  cat        the market department: food build plastic elec glass metal petro med furn cosm other
  name_en    the product as the maker names it on its own public page
  name_ar    its faithful Arabic translation
  src        the maker's own public page that shows the product (each row was opened when it was researched, 2026-12-05)
  desc_en    optional: a fact from that page (grade, standard, use), nothing added
  desc_ar    its Arabic
No price, rating, stock, photo or contact is kept: none is shown. The rows are public-source data (the maker is not a registered
member), labelled in the market as «بيانات من مصادر عامة – غير مسجّل في المنصة».

data/oldprod.js keeps every member row (and its slot: market#p<1000+i> and MIGOLDP_TO stay valid); the public-source rows
(MIGOLDP[i][6].x set, MIGP2F[i] "") are rebuilt from the TSV after them, in the TSV order:
  [name_ar, description_ar, cat, -1, 0, source url, {en, d_en, x: maker slug}]   (-1 = no photo of its own; the url is unique)
English → tools/ae_data/products-en.json (merged into data/i18n-en.js by tools/i18n_add.py, adds only).
Usage (repo root): python3 -I tools/ae_data/build_products.py && python3 -I tools/i18n_add.py tools/ae_data/products-en.json"""
import json, os, re, sys, urllib.parse

B = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
TSV, OUT, EN_OUT = B + 'tools/ae_data/products-public.tsv', B + 'data/oldprod.js', B + 'tools/ae_data/products-en.json'
CATS = {'food', 'build', 'plastic', 'elec', 'glass', 'metal', 'petro', 'med', 'furn', 'cosm', 'other'}
AR = re.compile(r'[؀-ۿ]')
CONTACT = re.compile(r'@|\+?\d[\d\s\-]{7,}\d|wa\.me|whatsapp', re.I)

def js_value(s, k):
    return json.JSONDecoder().raw_decode(s[s.index(k) + len(k):])[0]
FAC = dict((f['slug'], f) for f in js_value(open(B + 'data/factories.js', encoding='utf-8').read(), 'window.MIGFAC=') if f and f.get('slug'))
host = lambda u: re.sub(r'^www\.', '', urllib.parse.urlsplit(u if '//' in u else 'https://' + u).hostname or '')

rows, en, seen, errors = [], {}, {}, []
for n, line in enumerate(open(TSV, encoding='utf-8'), 1):
    line = line.rstrip('\n')
    if not line.strip() or line.startswith('#'): continue
    slug, cat, name_en, name_ar, src, d_en, d_ar = [x.strip() for x in (line.split('\t') + [''] * 7)[:7]]
    where = 'line %d (%s)' % (n, name_en)
    co = FAC.get(slug)
    if not co: errors.append(where + ': no company %r in data/factories.js' % slug); continue
    if cat not in CATS: errors.append(where + ': department %r' % cat)
    if not (name_ar and AR.search(name_ar)) or not name_en or AR.search(name_en): errors.append(where + ': the Arabic and English names')
    if not src.startswith('https://'): errors.append(where + ': source must be an https page')
    if co.get('website') and host(src) != host(co['website']) and not host(src).endswith('.' + host(co['website'])):
        errors.append(where + ': the source %s is not on the company\'s own site %s' % (host(src), co['website']))
    if bool(d_en) != bool(d_ar): errors.append(where + ': a description needs both languages')
    for t in (name_ar, name_en, d_ar, d_en):
        if CONTACT.search(t): errors.append(where + ': a contact-like text: ' + t)
    if (slug, name_ar) in seen: errors.append(where + ': listed twice'); continue
    seen[(slug, name_ar)] = 1
    c_ar, c_en = co['name_ar'], co.get('name_en') or co['name_ar']
    desc_ar = (d_ar + ' ' if d_ar else '') + 'من منتجات %s كما وردت في الموقع الرسمي للشركة.' % c_ar
    desc_en = (d_en + ' ' if d_en else '') + 'A product of %s, as listed on the company\'s official website.' % c_en
    rows.append([name_ar, desc_ar, cat, -1, 0, src, {'en': name_en, 'd_en': desc_en, 'x': slug}])
    en[name_ar] = name_en; en[desc_ar] = desc_en
    if d_ar: en[d_ar] = d_en
if errors:
    sys.exit('products-public.tsv:\n  ' + '\n  '.join(errors))

lines = open(OUT, encoding='utf-8').read().split('\n')
LP = [i for i, l in enumerate(lines) if l.startswith('window.MIGOLDP=')][0]
LF = [i for i, l in enumerate(lines) if l.startswith('window.MIGP2F=')][0]
P = json.loads(lines[LP][len('window.MIGOLDP='):].rstrip().rstrip(';'))
F = json.loads(lines[LF][len('window.MIGP2F='):].rstrip().rstrip(';'))
assert len(P) == len(F), 'MIGOLDP and MIGP2F differ in length'
# the members' rows stay as they are; earlier public-source rows (always after them) are replaced
keep = len(P)
while keep and P[keep - 1] and len(P[keep - 1]) > 6 and isinstance(P[keep - 1][6], dict) and P[keep - 1][6].get('x') and not F[keep - 1]: keep -= 1
P, F = P[:keep], F[:keep]
used = set(p[5] for p in P if p)
for r in rows:
    u = r[5]
    if u in used:
        u = u + '#' + re.sub(r'[^a-z0-9]+', '-', r[6]['en'].lower()).strip('-')[:60]
        while u in used: u += '-2'
    used.add(u); r[5] = u
P += rows; F += [''] * len(rows)
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
lines[LP] = 'window.MIGOLDP=' + J(P) + ';'
lines[LF] = 'window.MIGP2F=' + J(F) + ';'
if not lines[0].startswith('/* Products listed by members on the platform') and not lines[0].startswith('/* The market'):
    sys.exit('unexpected header of data/oldprod.js')
end = [i for i, l in enumerate(lines) if l.rstrip().endswith('*/')][0]   # the header comment (one line before the first run, three after)
assert end < LP
del lines[1:end + 1]
lines[0] = ('/* The market\'s products: the products members listed on the platform (Arabic name, description, category, image sheet, image cell, url),\n'
            '   then real products of directory companies (data/factories.js) as each maker lists them on its own public page (tools/ae_data/build_products.py;\n'
            '   public-source data, the makers are not registered members: MIGOLDP[i][6] = {en, d_en, x: maker slug}, MIGP2F[i] = ""). */')
open(OUT, 'w', encoding='utf-8').write('\n'.join(lines))
json.dump(en, open(EN_OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
open(EN_OUT, 'a', encoding='utf-8').write('\n')
print('members:', keep, '· public-source products:', len(rows), 'from', len(set(r[6]['x'] for r in rows)), 'companies;',
      ', '.join('%s %d' % (c, sum(1 for r in rows if r[2] == c)) for c in sorted(CATS) if any(r[2] == c for r in rows)))
