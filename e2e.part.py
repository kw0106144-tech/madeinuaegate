# e2e.html: the end-to-end staging test report (owner 2026-12-12 22:07), STAGING ONLY. data/e2e.js reads GET /api/e2e/report
# (functions/_lib/e2e.js), which answers 404 on any copy that is not staging and needs the per-deploy key (#k=… in the address,
# never sent to the server in the URL) or an admin session. noindex, not in the menu. Every row it shows is SYNTHETIC.
PAGES['e2e'] = ('اختبار الدورة الكاملة على بيئة التجربة – بيانات تجريبية', '', COMMON_CSS + '''
.ee { padding-block: 22px 70px; display: flex; flex-direction: column; gap: 14px; }
.ee-top { background: linear-gradient(135deg, #005A2B, #00843D); color: #fff; border-radius: 18px; padding: 16px 18px; }
.ee-top h1 { margin: 0 0 4px; font-size: 1.25rem; } .ee-top p { margin: 0; opacity: .92; font-size: .88rem; }
.ee-warn { background: #FFF4DB; color: #7A4B00; border-radius: 12px; padding: 10px 12px; font-size: .88rem; font-weight: 700; }
.ee-s { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; min-width: 0; overflow-wrap: anywhere; scroll-margin-top: 10px; }
.ee-s h2 { margin: 0; font-size: 1.02rem; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; } .ee-s h3 { margin: 6px 0 0; font-size: .92rem; }
.ee-k { display: inline-block; border-radius: 99px; padding: 1px 9px; font-size: .76rem; font-weight: 800; background: var(--sunken); color: var(--muted); white-space: nowrap; }
.ee-k.ok { background: #E3F6EA; color: #00843D; } .ee-k.x { background: #FDECEC; color: #B42318; } .ee-k.w { background: #FFF4DB; color: #A16207; } .ee-k.b { background: #E8F0FE; color: #1D4ED8; }
.ee-tw { overflow-x: auto; -webkit-overflow-scrolling: touch; } .ee-t { border-collapse: collapse; width: 100%; font-size: .84rem; min-width: 520px; }
.ee-t th, .ee-t td { border-bottom: 1px solid var(--line); padding: 6px; text-align: start; vertical-align: top; } .ee-t th { font-size: .78rem; color: var(--muted); background: var(--sunken); }
.ee-m { color: var(--muted); margin: 0; font-size: .86rem; } .ee-er { color: #B42318; font-weight: 700; margin: 0; }
.ee-g { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; } .ee-c { border: 1px solid var(--line); border-radius: 12px; padding: 8px 10px; } .ee-c b { display: block; font-size: 1.15rem; color: #00843D; } .ee-c span { color: var(--muted); font-size: .8rem; }
.ee-ml { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; } .ee-ml > li { border: 1px solid var(--line); border-radius: 12px; padding: 8px 10px; }
.ee-rs { margin: 4px 0 0; padding-inline-start: 18px; font-size: .84rem; } .ee-rs li { margin-block: 2px; }
code.ee-id { direction: ltr; unicode-bidi: isolate; font-size: .8rem; background: var(--sunken); border-radius: 6px; padding: 0 6px; color: var(--fg); }
.ee-nav { display: flex; gap: 6px; flex-wrap: wrap; } .ee-nav a { font-size: .82rem; border: 1px solid var(--line); border-radius: 99px; padding: 3px 10px; color: var(--fg); text-decoration: none; background: var(--surface); }
''', '''
<main class="wrap ee" id="top" translate="no"><div class="ee-top"><h1>اختبار الدورة الكاملة لطلب الشراء</h1><p>من تسجيل المصنع حتى أمر الشراء، على بيئة التجربة فقط، ببيانات تجريبية واضحة.</p></div>
<div class="ee-warn">كل الشركات والطلبات والعروض هنا تجريبية (SYNTHETIC) وعناوينها من نطاق محجوز لا يستقبل بريداً. لم تُرسل أي رسالة، ولا شيء من هذا على المواقع الحية.</div>
<div id="eeBox" aria-live="polite"><p class="ee-m">…</p></div></main>
<script src="data/e2e.js" defer></script>
''', '')
