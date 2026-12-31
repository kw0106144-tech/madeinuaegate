# «شراكات صناعية» — partners.html (/partners; ported from Made in Egypt Gate, owner 2026-12-31: «ضيفها في منصات المناقصات وميد إن»). The
# members' partnership board: an alliance to bid for a tender (the items one factory cannot cover), production capacity offered or needed,
# an export agent / distributor, an expansion partner. The team reviews every post before it goes live (/admin «شراكات صناعية»); the board
# never shows the company or any contact; a join request is a short message; once the poster accepts, the team introduces the two sides.
# Server: functions/_lib/partners.js (/api/me/partners*, schema/partners.sql). Behind the owner's switch (OFF by default): data/partners-state.js
# shows the page's content only while it is on, else the short notice. Logic: data/partners.js (ES5, T(ar, en) in code; its container is
# translate="no"). noindex (seo.part.py NOINDEX), never in the sitemap, no main-menu item: the member reaches it from his dashboard and from
# the «🤝 ابحث عن شريك لهذه المناقصة» box of an open tender (pages.part.py opportunity). The lists below are the server's lists.
_pt_json = __import__('json')
_pt_sec = [[x['key'], x['ar'], x['en']] for x in _pt_json.load(open(B + 'config/taxonomy.json', encoding='utf-8'))['sectors']]
# the seven emirates: the codes of functions/_lib/inquiries.js EMIRATES (functions/_lib/partners.js BRAND.regions)
_pt_reg = [['AUH', 'أبوظبي', 'Abu Dhabi'], ['DXB', 'دبي', 'Dubai'], ['SHJ', 'الشارقة', 'Sharjah'], ['AJM', 'عجمان', 'Ajman'], ['UAQ', 'أم القيوين', 'Umm Al Quwain'],
           ['RAK', 'رأس الخيمة', 'Ras Al Khaimah'], ['FUJ', 'الفجيرة', 'Fujairah']]
HEROS['partners'] = ('m3.jpg', 'شراكات صناعية', 'شراكات صناعية',
                     'ابحث عن شريك من الشركات الأعضاء: تحالف لدخول مناقصة، أو طاقة إنتاجية متاحة أو مطلوبة، أو وكيل للتصدير، أو شريك توسعة. يراجع فريق المنصة كل إعلان قبل نشره، ويتم التعارف عن طريق المنصة.')
PAGES['partners'] = ('شراكات صناعية – صنع في الإمارات', 'rfq', COMMON_CSS + '''
.ptw { padding-block: 22px 70px; display: flex; flex-direction: column; gap: 16px; }
.pt4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.pt4 div { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.pt4 b { font-weight: 800; } .pt4 span { font-size: .88rem; line-height: 1.8; color: var(--muted); }
.ptc { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 18px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.ptc h2 { font-size: 1.1rem; font-weight: 800; margin: 0; } .ptc h3 { font-size: 1rem; font-weight: 800; margin: 0; }
.ptc p { margin: 0; line-height: 1.9; }
.ptst { border-radius: 14px; padding: 12px 14px; font-weight: 700; line-height: 1.8; margin: 0; }
.ptst.warn { background: #FFF4D6; color: #7A5A00; } .ptst.err { background: #FDECEC; color: #B42318; } .ptst.ok { background: var(--green-soft); color: var(--green); } .ptst.info { background: #E8F1FB; color: #0B3B66; }
.ptst a { color: inherit; }
.pttabs { display: flex; flex-wrap: wrap; gap: 6px; }
.pttabs button { font: inherit; font-weight: 800; border: 1px solid var(--line); background: var(--sunken); color: var(--fg); border-radius: 999px; padding: 8px 14px; cursor: pointer; min-height: 40px; }
.pttabs button[aria-selected="true"] { background: var(--green); color: #fff; border-color: var(--green); }
.ptbtn { font: inherit; font-weight: 800; border: 0; border-radius: 12px; padding: 10px 16px; min-height: 44px; cursor: pointer; background: var(--green); color: #fff; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.ptbtn.l { background: var(--sunken); color: var(--fg); border: 1px solid var(--line); }
.ptbtn[disabled] { opacity: .6; cursor: not-allowed; }
.pta { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.ptf { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.ptf label { display: flex; flex-direction: column; gap: 4px; font-weight: 800; font-size: .9rem; min-width: 0; }
.ptf input, .ptf select, .ptf textarea { font: inherit; font-weight: 400; border: 1px solid var(--line); border-radius: 10px; padding: 10px; background: var(--bg); color: var(--fg); min-height: 44px; min-width: 0; }
.ptf textarea { min-height: 110px; resize: vertical; }
.ptf .full { grid-column: 1 / -1; }
.ptflt { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 8px; }
.ptflt input, .ptflt select { font: inherit; border: 1px solid var(--line); border-radius: 10px; padding: 9px; min-height: 44px; min-width: 0; background: var(--bg); color: var(--fg); }
.ptl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ptp { border: 1px solid var(--line); border-radius: 14px; padding: 14px; display: flex; flex-direction: column; gap: 8px; min-width: 0; background: var(--bg); }
.ptp h3 { overflow-wrap: anywhere; } .ptp p { overflow-wrap: anywhere; font-size: .93rem; }
.ptchip { display: inline-block; border-radius: 999px; padding: 2px 10px; font-size: .78rem; font-weight: 800; background: var(--sunken); white-space: nowrap; }
.ptchip.k { background: #FDECEC; color: #B42318; } .ptchip.ok { background: var(--green-soft); color: var(--green); } .ptchip.w { background: #FFF4D6; color: #7A5A00; }
.ptmeta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: .82rem; color: var(--muted); }
.ptmeta a { color: var(--green); font-weight: 700; }
.ptkv { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 4px 12px; font-size: .9rem; margin: 0; }
.ptkv dt { font-weight: 800; color: var(--muted); } .ptkv dd { margin: 0; overflow-wrap: anywhere; }
.ptreq { border-top: 1px dashed var(--line); padding-top: 8px; display: flex; flex-direction: column; gap: 6px; }
.ptnote { font-size: .85rem; color: var(--muted); line-height: 1.8; margin: 0; }
@media (max-width: 860px) { .pt4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ptl { grid-template-columns: minmax(0, 1fr); } .ptflt { grid-template-columns: 1fr 1fr; } }
@media (max-width: 560px) { .ptf, .ptflt { grid-template-columns: minmax(0, 1fr); } .pt4 { gap: 8px; } .pt4 div { padding: 10px; } .pt4 span { display: none; } .ptbtn { flex: 1 1 auto; } }
''', '''%HERO%
<main class="wrap ptw" id="top">
  <section class="ptc" data-pt-off hidden><h2>شراكات صناعية</h2><p class="ptst info">الخدمة غير متاحة حالياً.</p></section>
  <noscript><p class="ptst info">الخدمة غير متاحة حالياً.</p></noscript>
  <div class="pt4" data-pt-on hidden>
    <div><b>🤝 تحالف لدخول مناقصة</b><span>مناقصة كبيرة فيها بنود لا تنتجها؟ ابحث عن مصنع يغطيها وادخلا المناقصة معاً.</span></div>
    <div><b>🏭 طاقة إنتاجية</b><span>لديك خطوط إنتاج متاحة تصنّع عليها لغيرك، أو تحتاج مصنعاً ينتج لك.</span></div>
    <div><b>🌍 وكيل للتصدير</b><span>ابحث عن وكيل أو موزّع يفتح لك سوقاً خارج الإمارات.</span></div>
    <div><b>📈 شريك توسعة</b><span>خط إنتاج جديد أو توسعة مصنع قائم مع شريك صناعي.</span></div>
  </div>
  <div id="ptApp" data-pt-on hidden translate="no" aria-live="polite"></div>
</main>
<script src="data/partners-state.js" defer></script>
<script src="data/partners.js" defer></script>
''', 'window.PT_SECT = %s; window.PT_REG = %s;' % (_pt_json.dumps(_pt_sec, ensure_ascii=False, separators=(',', ':')), _pt_json.dumps(_pt_reg, ensure_ascii=False, separators=(',', ':'))))
