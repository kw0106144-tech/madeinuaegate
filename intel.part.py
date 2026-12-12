# intel.html: the Industrial Intelligence Center (owner 2026-12-12): visitors see the overview of GET /api/intel/public (government
# tenders in full, the other sections by name, details ask to register); members see their plan's full view (/api/intel/opps). A shell in the
# site's frame, noindex (seo.part.py NOINDEX) and not in the menu until the owner decides where it goes. data/intel.js signs the member in
# with the usual e-mail code (data/mig-api.js) and draws the list from GET /api/intel/opps (functions/_lib/intel-opps.js), which decides
# on the server what the member's plan may see: premium the GCC, partner the GCC and Africa, strategic the world.
PAGES['intel'] = ('مركز المعلومات الصناعية – صنع في الإمارات', '', COMMON_CSS + '''
.itl { padding-block: 22px 70px; display: flex; flex-direction: column; gap: 14px; }
.it-top { background: linear-gradient(135deg, #005A2B, #00843D); color: #fff; border-radius: 18px; padding: 16px 18px; }
.it-top h1 { margin: 0 0 4px; font-size: 1.3rem; } .it-top p { margin: 0; opacity: .9; font-size: .9rem; }
.it-bar { display: flex; gap: 8px; flex-wrap: wrap; } .it-bar input, .it-bar select { font: inherit; border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; background: var(--surface); color: var(--fg); flex: 1 1 160px; min-width: 0; }
.it-bar input { flex: 2 1 220px; }
.it-m { color: var(--muted); margin: 0; } .it-er { color: #B42318; font-weight: 700; margin: 0; }
.it-l { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
.it-c { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 6px; }
.it-c h3 { margin: 0; font-size: 1rem; line-height: 1.5; } .it-c small { color: var(--muted); }
.it-b { display: flex; gap: 6px; flex-wrap: wrap; } .it-k { display: inline-block; border-radius: 99px; padding: 1px 9px; font-size: .74rem; font-weight: 800; background: var(--sunken); color: var(--muted); }
.it-k.ok { background: #E3F6EA; color: #00843D; } .it-k.w { background: #FFF4DB; color: #A16207; } .it-k.x { background: #FDECEC; color: #B42318; }
.it-f { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; font-size: .84rem; margin: 0; } .it-f dt { color: var(--muted); } .it-f dd { margin: 0; overflow-wrap: anywhere; }
.it-pg { display: flex; gap: 8px; justify-content: center; }
.it-tab[aria-selected="true"] { background: #00843D; color: #fff; border-color: #00843D; }
''', '''
<main class="wrap itl" id="top" translate="no"><div class="it-top"><h1>مركز المعلومات الصناعية</h1><p>مناقصات حكومية وشبه حكومية، مشاريع، طلبات عروض أسعار، أخبار مشتريات وترسيات من مصادرها الرسمية.</p></div>
<div id="itBox" aria-live="polite"><p class="it-m">…</p></div></main>
<script src="data/intel.js" defer></script>
''', '')
