# intel-center.html: the Business & Procurement Intelligence Center (owner 2026-12-12, COMMAND 1): private-sector buyers, their RFQs, projects,
# potential supply needs, supplier-registration portals, procurement platforms and buyer-supplier introductions for the six Made in countries.
# A shell in the site's frame, noindex (seo.part.py NOINDEX), not in the menu until the owner approves. data/intel-center.js draws everything
# from /api/intel/center/* (functions/_lib/intel-center.js), which decides on the server what each plan may see.
PAGES['intel-center'] = ('مركز معلومات الأعمال والمشتريات – صنع في الإمارات', '', COMMON_CSS + '''
.itl { padding-block: 22px 70px; display: flex; flex-direction: column; gap: 14px; }
.it-top { background: linear-gradient(135deg, #005A2B, #00843D); color: #fff; border-radius: 18px; padding: 16px 18px; }
.it-top h1 { margin: 0 0 4px; font-size: 1.3rem; } .it-top p { margin: 0; opacity: .9; font-size: .9rem; }
.it-bar { display: flex; gap: 8px; flex-wrap: wrap; } .it-bar input, .it-bar select { font: inherit; border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; background: var(--surface); color: var(--fg); flex: 1 1 150px; min-width: 0; }
.it-bar input[type=search] { flex: 2 1 220px; }
.it-m { color: var(--muted); margin: 0; } .it-er { color: #B42318; font-weight: 700; margin: 0; }
.it-l { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
.it-c { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 6px; }
.it-c h3 { margin: 0; font-size: 1rem; line-height: 1.5; } .it-c small { color: var(--muted); }
.it-b { display: flex; gap: 6px; flex-wrap: wrap; } .it-k { display: inline-block; border: 0; border-radius: 99px; padding: 1px 9px; font: inherit; font-size: .74rem; font-weight: 800; background: var(--sunken); color: var(--muted); }
button.it-k { cursor: pointer; text-decoration: underline; }
.it-k.ok { background: #E3F6EA; color: #00843D; } .it-k.w { background: #FFF4DB; color: #A16207; } .it-k.x { background: #FDECEC; color: #B42318; }
.it-f { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; font-size: .84rem; margin: 0; } .it-f dt { color: var(--muted); } .it-f dd { margin: 0; overflow-wrap: anywhere; }
.it-pg { display: flex; gap: 8px; justify-content: center; align-items: center; }
.it-tab[aria-selected="true"] { background: #00843D; color: #fff; border-color: #00843D; }
.ic-ts { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.ic-t { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 2px; }
.ic-t b { font-size: 1.4rem; color: #00843D; } .ic-t span { color: var(--muted); font-size: .84rem; }
.ic-dlg { border: 2px solid #00843D; border-radius: 18px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.ic-dlg label { display: flex; flex-direction: column; gap: 4px; font-size: .9rem; } .ic-dlg input, .ic-dlg textarea { font: inherit; border: 1px solid var(--line); border-radius: 10px; padding: 8px; }
.ic-team { border-top: 1px dashed var(--line); padding-top: 6px; font-size: .84rem; } .ic-team summary { cursor: pointer; color: #A16207; font-weight: 800; }
.ic-team input { font: inherit; width: 100%; border: 1px solid var(--line); border-radius: 8px; padding: 6px; margin-block: 6px; }
.ic-tw { overflow-x: auto; } .ic-tb { border-collapse: collapse; width: 100%; font-size: .84rem; } .ic-tb th, .ic-tb td { border-bottom: 1px solid var(--line); padding: 6px; text-align: start; }
''', '''
<main class="wrap itl" id="top" translate="no"><div class="it-top"><h1>مركز معلومات الأعمال والمشتريات</h1><p>مشترون من القطاع الخاص، طلبات شراء، مشروعات، فرص توريد، بوابات تسجيل الموردين ومنصات المشتريات في مصر والسعودية والإمارات وقطر وعُمان والكويت.</p></div>
<div id="icBox" aria-live="polite"><p class="it-m">…</p></div></main>
<script src="data/intel-center.js" defer></script>
''', '')
