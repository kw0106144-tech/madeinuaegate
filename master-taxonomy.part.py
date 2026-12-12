# master-taxonomy.html: the Made in master taxonomy v0.3 (owner 2026-12-12, Command 4), STAGING ONLY. Approved by the owner for the
# staging environment (2026-12-12 21:18 Cairo), not for the live platforms. data/master-taxonomy.js reads /api/taxonomy/*
# (functions/_lib/master-taxonomy.js), which answers 404 on any copy that is not staging. noindex, not in the menu.
PAGES['master-taxonomy'] = ('التصنيف الموحد لمنصات Made in – نسخة تجريبية', '', COMMON_CSS + '''
.tx { padding-block: 22px 70px; display: flex; flex-direction: column; gap: 14px; }
.tx-top { background: linear-gradient(135deg, #005A2B, #00843D); color: #fff; border-radius: 18px; padding: 16px 18px; }
.tx-top h1 { margin: 0 0 4px; font-size: 1.3rem; } .tx-top p { margin: 0; opacity: .92; font-size: .9rem; }
.tx-warn { background: #FFF4DB; color: #7A4B00; border-radius: 12px; padding: 10px 12px; font-size: .88rem; font-weight: 700; }
.tx-ts { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; }
.tx-t { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 10px 12px; } .tx-t b { display: block; font-size: 1.3rem; color: #00843D; } .tx-t span { color: var(--muted); font-size: .82rem; }
.tx-tabs { display: flex; gap: 6px; flex-wrap: wrap; } .tx-tabs button { font: inherit; border: 1px solid var(--line); background: var(--surface); color: var(--fg); border-radius: 99px; padding: 6px 14px; cursor: pointer; }
.tx-tabs button[aria-selected="true"] { background: #00843D; color: #fff; border-color: #00843D; }
.tx-bar { display: flex; gap: 8px; flex-wrap: wrap; } .tx-bar input, .tx-bar select { font: inherit; border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; background: var(--surface); color: var(--fg); flex: 1 1 160px; }
.tx-n { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; display: flex; flex-direction: column; gap: 6px; }
.tx-n h3 { margin: 0; font-size: 1rem; } .tx-path { color: var(--muted); font-size: .82rem; } .tx-path a, .tx-l a { color: #00843D; cursor: pointer; text-decoration: underline; }
.tx-l { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; } .tx-l li { border-bottom: 1px dashed var(--line); padding-block: 4px; font-size: .9rem; }
.tx-k { display: inline-block; border-radius: 99px; padding: 0 8px; font-size: .74rem; font-weight: 800; background: var(--sunken); color: var(--muted); margin-inline-start: 4px; }
.tx-k.w { background: #FFF4DB; color: #A16207; } .tx-k.x { background: #FDECEC; color: #B42318; } .tx-k.ok { background: #E3F6EA; color: #00843D; }
.tx-tw { overflow-x: auto; } .tx-tb { border-collapse: collapse; width: 100%; font-size: .84rem; } .tx-tb th, .tx-tb td { border-bottom: 1px solid var(--line); padding: 6px; text-align: start; vertical-align: top; }
.tx-m { color: var(--muted); margin: 0; } .tx-er { color: #B42318; font-weight: 700; margin: 0; }
''', '''
<main class="wrap tx" id="top" translate="no"><div class="tx-top"><h1>التصنيف الموحد لمنصات Made in</h1><p>المرجع الواحد للقطاعات والأنشطة والمنتجات والخدمات، وربط تصنيفات المنصات الست القديمة به.</p></div>
<div class="tx-warn" id="txVer">نسخة تجريبية للمراجعة على بيئة التجربة فقط. كل البنود بحالة «مقترح» حتى الاعتماد النهائي للمنصات الحية.</div>
<div id="txBox" aria-live="polite"><p class="tx-m">…</p></div></main>
<script src="data/master-taxonomy.js" defer></script>
''', '')
