/* master-taxonomy.html: the Made in master taxonomy v0.3, staging only (ES5, no dependencies). Reads GET /api/taxonomy/* and writes nothing.
   Four tabs: the tree (groups -> sectors -> ... -> items), search, the six platforms' old categories and where each maps, and the RFQ
   proposals waiting for the team with their procurement source category. Every value is escaped. */
(function () {
  "use strict";
  var box = document.getElementById("txBox");
  if (!box) return;
  var EN = function () { return (document.documentElement.getAttribute("lang") || "").indexOf("en") === 0; };
  var T = function (ar, en) { return EN() ? en : ar; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var NM = function (o) { return o ? esc(T(o.ar || o.en || o.id, o.en || o.ar || o.id)) : ""; };
  var LEVEL = { 0: ["مجموعة", "Group"], 1: ["قطاع رئيسي", "Sector"], 2: ["قطاع فرعي", "Subsector"], 3: ["نشاط", "Activity"], 4: ["فئة", "Category"], 5: ["منتج / خدمة", "Product / service"] };
  var MATCH = { exact: ["مطابق", "Exact"], broader: ["أوسع", "Broader"], narrower: ["أضيق", "Narrower"], partial: ["جزئي", "Partial"], none: ["بدون قطاع واحد", "No single sector"], excluded: ["بُعد جهات الترسية", "Awarding-authority dimension"] };
  var KIND = { related: ["قطاع مرتبط", "Related sector"], related_node: ["بند مرتبط", "Related item"], boundary: ["حد عدم تكرار", "Boundary"], secondary_group: ["مجموعة ثانوية", "Secondary group"], also_replaced_by: ["بديل إضافي", "Also replaced by"] };
  var STATUS = { PROPOSED_PENDING_REVIEW: ["مقترح بانتظار المراجعة", "Proposed, pending review", "w"], PENDING_CLASSIFICATION: ["بانتظار التصنيف", "Pending classification", "x"] };
  var tab = "tree", st = { page: 1 };
  var L = function (m, k) { var v = m[k]; return v ? T(v[0], v[1]) : esc(k); };

  function get(path, cb) {
    var x = new XMLHttpRequest();
    x.open("GET", "/api/taxonomy" + path, true);
    var tok = ""; try { tok = window.localStorage.getItem("mig-tok") || ""; } catch (e2) { tok = ""; }
    if (tok) x.setRequestHeader("Authorization", "Bearer " + tok);
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var j = null; try { j = JSON.parse(x.responseText); } catch (e) { j = null; }
      if (x.status === 200 && j) cb(null, j); else cb((j && j.error) || T("تعذر التحميل", "Could not load"), null);
    };
    x.send();
  }
  function badge(n) {
    var s = n.status === "deprecated" ? '<span class="tx-k x">' + T("موقوف", "Deprecated") + "</span>" : '<span class="tx-k w">' + T("مقترح", "Proposed") + "</span>";
    return '<span class="tx-k">' + esc(n.id) + "</span>" + '<span class="tx-k">' + L(LEVEL, n.level) + "</span>" + s;
  }
  function link(n) { return '<a data-id="' + esc(n.id) + '">' + NM(n) + "</a>"; }
  function err(m) { return '<p class="tx-er">' + esc(m) + "</p>"; }
  /* a readable source, never an internal file (owner review B); the file shows only in the admin's technical view */
  function src(r) {
    var h = esc(T(r.source_ar || r.source_en || "قائمة داخلية في المنصة", r.source_en || r.source_ar || "Platform internal list"));
    if (r.country_ar) h += '<span class="tx-m"> · ' + esc(T(r.country_ar, r.country_en)) + "</span>";
    if (r.tech_file) h += '<span class="tx-tech">' + T("عرض فني للإدارة: ", "Admin technical view: ") + esc(r.tech_file) + "</span>";
    return h;
  }
  function code(id, ar, en) { return id ? '<a class="tx-code" data-id="' + esc(id) + '"><code>' + esc(id) + "</code><span>" + esc(T(ar || en || "", en || ar || "")) + "</span></a>" : "—"; }
  function kb(lbl, cls) { return '<span class="tx-k ' + (cls || "") + '">' + lbl + "</span>"; }

  function header(cb) {
    get("/stats", function (e, j) {
      if (e) { box.innerHTML = err(e); return; }
      var c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, dep = 0, leg = 0, i;
      for (i = 0; i < j.levels.length; i++) { if (j.levels[i].status === "deprecated") dep += j.levels[i].n; else c[j.levels[i].level] += j.levels[i].n; }
      for (i = 0; i < j.legacy.length; i++) leg += j.legacy[i].n;
      var v = j.version || {};
      document.getElementById("txVer").textContent = T("النسخة ", "Version ") + (v.version || "?") + T(": معتمدة لبيئة التجربة فقط، وكل البنود «مقترح» حتى الاعتماد النهائي للمنصات الحية.", ": approved for staging only; every item stays proposed until final approval for the live platforms.") +
        (j.revision ? T(" تصحيحات المراجعة (" + j.revision.version + ") على بيئة التجربة وتنتظر مراجعتك.", " Review fixes (" + j.revision.version + ") are on staging and await your review.") : "");
      var tiles = [[c[1], T("قطاع رئيسي", "sectors")], [c[2], T("قطاع فرعي", "subsectors")], [c[3], T("نشاط", "activities")], [c[4], T("فئة", "categories")],
        [c[5], T("منتج وخدمة", "products & services")], [dep, T("كود موقوف محفوظ", "deprecated codes kept")], [leg, T("ربط تصنيف قديم", "legacy mappings")], [j.awarding_authority, T("جهة ترسية (بُعد منفصل)", "awarding authorities")]];
      var h = '<div class="tx-ts">';
      for (i = 0; i < tiles.length; i++) h += '<div class="tx-t"><b>' + esc(tiles[i][0]) + "</b><span>" + esc(tiles[i][1]) + "</span></div>";
      h += '</div><div class="tx-tabs" role="tablist">';
      var tabs = [["tree", "الشجرة", "Tree"], ["search", "بحث", "Search"], ["legacy", "التصنيفات القديمة", "Legacy categories"], ["review", "طلبات بانتظار المراجعة", "Pending review"], ["changes", "سجل التغييرات", "Change log"]];
      for (i = 0; i < tabs.length; i++) h += '<button type="button" role="tab" data-tab="' + tabs[i][0] + '" aria-selected="' + (tab === tabs[i][0]) + '">' + esc(T(tabs[i][1], tabs[i][2])) + "</button>";
      h += '</div><div id="txIn"></div>';
      box.innerHTML = h;
      cb();
    });
  }
  function inner(h) { var el = document.getElementById("txIn"); if (el) el.innerHTML = h; }

  function tree() {
    get("/groups", function (e, j) {
      if (e) { inner(err(e)); return; }
      var h = "", i, k, g;
      for (i = 0; i < j.groups.length; i++) {
        g = j.groups[i];
        h += '<div class="tx-n"><h3>' + esc(g.id) + " · " + NM(g) + ' <span class="tx-k">' + g.sectors.length + T(" قطاع", " sectors") + '</span></h3><ul class="tx-l">';
        for (k = 0; k < g.sectors.length; k++) h += "<li>" + link(g.sectors[k]) + " " + badge(g.sectors[k]) + "</li>";
        h += "</ul></div>";
      }
      inner(h);
    });
  }
  function node(id) {
    inner('<p class="tx-m">…</p>');
    get("/node?id=" + encodeURIComponent(id), function (e, j) {
      if (e) { inner(err(e)); return; }
      var n = j.node, h = '<div class="tx-n"><div class="tx-path"><a data-tab-go="tree">' + T("المجموعات", "Groups") + "</a>", i;
      for (i = 0; i < j.path.length; i++) h += " › " + link(j.path[i]);
      h += "</div><h3>" + NM(n) + " " + badge(n) + "</h3>";
      if (n.ar && n.en) h += '<p class="tx-m">' + esc(T(n.en, n.ar)) + "</p>";
      var d = T(n.description_ar, n.description_en); if (d) h += "<p>" + esc(d) + "</p>";
      if (n.approval_note) h += '<p class="tx-m">' + esc(n.approval_note) + "</p>";
      if (n.replaced_by) h += "<p>" + T("حل محله: ", "Replaced by: ") + '<a data-id="' + esc(n.replaced_by) + '">' + esc(n.replaced_by) + "</a></p>";
      if (n.hs) h += '<p class="tx-m">HS: ' + esc(n.hs) + (n.isic ? " · ISIC: " + esc(n.isic) : "") + T(" (اقتراح بانتظار المراجعة)", " (suggestion, pending review)") + "</p>";
      if (j.children.length) {
        h += "<h4>" + T("ما تحته", "Children") + " (" + j.children.length + ')</h4><ul class="tx-l">';
        for (i = 0; i < j.children.length; i++) h += "<li>" + link(j.children[i]) + " " + badge(j.children[i]) + "</li>";
        h += "</ul>";
      }
      if (j.related.length) {
        h += "<h4>" + T("روابط", "Links") + '</h4><ul class="tx-l">';
        for (i = 0; i < j.related.length; i++) h += "<li>" + L(KIND, j.related[i].kind) + ": " + (/^G\d/.test(j.related[i].id) ? esc(j.related[i].id) : link(j.related[i])) + "</li>";
        h += "</ul>";
      }
      if (j.replaces && j.replaces.length) {
        h += "<h4>" + T("أكواد موقوفة تحولت إليه", "Deprecated codes moved here") + '</h4><ul class="tx-l">';
        for (i = 0; i < j.replaces.length; i++) h += "<li>" + link(j.replaces[i]) + " " + badge(j.replaces[i]) + "</li>";
        h += "</ul>";
      }
      if (j.legacy.length) {
        h += "<h4>" + T("تصنيفات قديمة مربوطة به", "Legacy categories mapped here") + '</h4><div class="tx-tw"><table class="tx-tb"><tr><th>' + T("المنصة", "Platform") + "</th><th>" + T("القيمة الأصلية", "Original value") + "</th><th>" + T("المصدر", "Source") + "</th><th>" + T("الربط", "Match") + "</th></tr>";
        for (i = 0; i < j.legacy.length; i++) { var r = j.legacy[i]; h += "<tr><td>" + esc(r.platform) + "</td><td>" + esc(r.legacy_key) + (r.legacy_label_en ? " / " + esc(r.legacy_label_en) : "") + "</td><td>" + src(r) + "</td><td>" + L(MATCH, r.match) + "</td></tr>"; }
        h += "</table></div>";
      }
      inner(h + "</div>");
    });
  }
  function search() {
    inner('<div class="tx-bar"><input type="search" id="txQ" placeholder="' + esc(T("ابحث باسم قطاع أو منتج أو خدمة", "Search a sector, product or service")) + '"></div><div id="txR"></div>');
    var q = document.getElementById("txQ"), tm = 0;
    q.oninput = function () {
      clearTimeout(tm);
      tm = setTimeout(function () {
        var v = q.value.replace(/^\s+|\s+$/g, ""), out = document.getElementById("txR");
        if (v.length < 2) { out.innerHTML = ""; return; }
        get("/search?q=" + encodeURIComponent(v), function (e, j) {
          if (e) { out.innerHTML = err(e); return; }
          var h = '<ul class="tx-l">', i;
          for (i = 0; i < j.results.length; i++) h += "<li>" + link(j.results[i]) + " " + badge(j.results[i]) + "</li>";
          out.innerHTML = j.results.length ? h + "</ul>" : '<p class="tx-m">' + T("لا نتائج", "No results") + "</p>";
        });
      }, 250);
    };
    q.focus();
  }
  function legacy() {
    var o = '<div class="tx-bar"><select id="txP"><option value="">' + T("كل المنصات", "All platforms") + "</option>";
    var P = [["UAE", "الإمارات", "UAE"], ["SA", "السعودية", "Saudi Arabia"], ["QA", "قطر", "Qatar"], ["OM", "عُمان", "Oman"], ["KW", "الكويت", "Kuwait"], ["EG", "مصر", "Egypt"]], i;
    for (i = 0; i < P.length; i++) o += '<option value="' + P[i][0] + '"' + (st.platform === P[i][0] ? " selected" : "") + ">" + esc(T(P[i][1], P[i][2])) + "</option>";
    o += '</select><select id="txMt"><option value="">' + T("كل أنواع الربط", "All matches") + "</option>";
    for (var k in MATCH) if (MATCH.hasOwnProperty(k)) o += '<option value="' + k + '"' + (st.match === k ? " selected" : "") + ">" + L(MATCH, k) + "</option>";
    o += '</select><input type="search" id="txLq" value="' + esc(st.q || "") + '" placeholder="' + esc(T("القيمة الأصلية", "Original value")) + '"></div><div id="txLr"></div>';
    inner(o);
    var run = function () {
      st.platform = document.getElementById("txP").value; st.match = document.getElementById("txMt").value; st.q = document.getElementById("txLq").value;
      get("/legacy?platform=" + encodeURIComponent(st.platform) + "&match=" + encodeURIComponent(st.match) + "&q=" + encodeURIComponent(st.q) + "&page=" + st.page, function (e, j) {
        var out = document.getElementById("txLr");
        if (e) { out.innerHTML = err(e); return; }
        var h = '<p class="tx-m">' + j.total + T(" قيمة", " values") + '</p><div class="tx-cards">', d = "", r, node;
        for (i = 0; i < j.rows.length; i++) {
          r = j.rows[i];
          node = r.node_id ? code(r.node_id, r.node_ar, r.node_en) : (r.awarding_authority_code ? esc(r.awarding_authority_code) + ' <span class="tx-m">' + T("(جهة ترسية)", "(awarding authority)") + "</span>" : "—");
          h += '<article class="tx-rc"><div class="tx-rh"><b>' + esc(r.legacy_key) + "</b>" + kb(L(MATCH, r.match), r.match === "none" || r.match === "excluded" ? "w" : "") + "</div>" +
            (r.legacy_label_en ? '<p class="tx-m">' + esc(r.legacy_label_en) + "</p>" : "") + '<dl class="tx-dl"><dt>' + T("القطاع الموحد", "Master node") + "</dt><dd>" + node + "</dd><dt>" + T("المصدر", "Source") + "</dt><dd>" + src(r) + "</dd>" +
            (r.legacy_ref ? "<dt>" + T("رقم القيمة في المصدر", "Source record id") + "</dt><dd><code>" + esc(r.legacy_ref) + "</code></dd>" : "") + (r.note ? "<dt>" + T("ملاحظة", "Note") + "</dt><dd>" + esc(r.note) + "</dd>" : "") + "</dl></article>";
          d += "<tr><td>" + esc(T(r.country_ar || r.platform, r.country_en || r.platform)) + "</td><td>" + esc(r.legacy_key) + (r.legacy_label_en ? '<br><span class="tx-m">' + esc(r.legacy_label_en) + "</span>" : "") + (r.legacy_ref ? '<br><code class="tx-m">' + esc(r.legacy_ref) + "</code>" : "") + "</td><td>" + src(r) + "</td><td>" + node + "</td><td>" + kb(L(MATCH, r.match), "") + "</td></tr>";
        }
        h += '</div><div class="tx-desk tx-tw"><table class="tx-tb"><tr><th>' + T("الدولة", "Country") + "</th><th>" + T("القيمة الأصلية", "Original value") + "</th><th>" + T("المصدر", "Source") + "</th><th>" + T("القطاع الموحد", "Master node") + "</th><th>" + T("الربط", "Match") + "</th></tr>" + d;
        h += '</table></div><div class="tx-bar">' + (j.page > 1 ? '<button type="button" data-pg="-1">' + T("السابق", "Previous") + "</button>" : "") + (j.page * j.per < j.total ? '<button type="button" data-pg="1">' + T("التالي", "Next") + "</button>" : "") + "</div>";
        out.innerHTML = h;
      });
    };
    document.getElementById("txP").onchange = document.getElementById("txMt").onchange = function () { st.page = 1; run(); };
    var tm = 0; document.getElementById("txLq").oninput = function () { clearTimeout(tm); tm = setTimeout(function () { st.page = 1; run(); }, 300); };
    st.run = run; run();
  }
  var BUYER = { VERIFIED_BUYER: ["مشترٍ متحقق منه", "Verified buyer", "ok"], UNVERIFIED_BUYER: ["المشتري غير متحقق منه", "Unverified buyer", "w"],
    OWNERSHIP_UNVERIFIED: ["ملكية المشتري غير متحقق منها", "Ownership unverified", "w"], GOVERNMENT_ENTITY: ["جهة حكومية", "Government entity", ""],
    STATE_OWNED: ["شركة مملوكة للدولة", "State-owned", ""], SEMI_GOVERNMENT: ["جهة شبه حكومية", "Semi-government", ""], PRIVATE_INDEPENDENT: ["قطاع خاص مستقل", "Private, independent", ""] };
  var RFQ = { CONFIRMED_ACTIVE_RFQ: ["طلب شراء مفتوح مؤكد", "Confirmed active RFQ", "ok"], HISTORICAL_PROCUREMENT_RECORD: ["سجل شراء سابق", "Historical procurement record", ""],
    AWAITING_REVIEW: ["طلب بانتظار المراجعة", "Awaiting review", "w"], UNVERIFIED_PROCUREMENT_LEAD: ["فرصة شراء غير متحقق منها", "Unverified procurement lead", "w"],
    CANCELLED_OR_EXPIRED: ["منتهي أو ملغى", "Cancelled or expired", "x"] };
  function lab(m, k) { var v = m[k] || [k, k, ""]; return kb(esc(T(v[0], v[1])), v[2]); }
  function rq(r) {
    var o = {}, i, x;
    o.id = esc(r.entity_id);
    o.title = esc(r.title || T("بلا عنوان في السجل", "No title in the record"));
    o.buyer = (r.buyer_name ? "<b>" + esc(r.buyer_name) + "</b>" : '<span class="tx-m">' + T("غير مذكور في السجل", "Not named in the record") + "</span>") +
      (r.named_entity ? '<span class="tx-sub">' + T("جهة مذكورة في الوصف (ليست مشترياً متحققاً منه): ", "Named in the description (not a verified buyer): ") + esc(r.named_entity) + "</span>" : "") +
      '<span class="tx-bs">' + lab(BUYER, r.buyer_verification) + "</span>";
    o.primary = r.primary_sector_id ? code(r.primary_sector_id, r.primary_ar, r.primary_en) : '<span class="tx-m">' + T("لم يُحدد قطاع أساسي بعد", "No primary sector yet") + "</span>";
    o.related = "";
    for (i = 0; i < r.related.length; i++) { x = r.related[i]; o.related += '<li>' + code(x.sector_id, x.ar, x.en) + '<span class="tx-sub">' + T("السبب: ", "Basis: ") + esc(x.basis) + "</span></li>"; }
    o.related = o.related ? '<ul class="tx-l">' + o.related + "</ul>" : '<span class="tx-m">' + T("لا يوجد", "None") + "</span>";
    o.cls = '<span class="tx-bs">' + kb(esc(STATUS[r.classification_status] ? T(STATUS[r.classification_status][0], STATUS[r.classification_status][1]) : r.classification_status), (STATUS[r.classification_status] || [])[2]) + "</span>" +
      (r.confidence_level ? '<span class="tx-sub">' + T("الثقة: ", "Confidence: ") + esc(r.confidence_level) + (r.confidence_score != null ? " (" + r.confidence_score + "/100)" : "") + "</span>" : '<span class="tx-sub">' + T("الثقة: غير محددة", "Confidence: not set") + "</span>");
    o.status = '<span class="tx-bs">' + lab(RFQ, r.rfq_status) + "</span>" + (r.deadline ? '<span class="tx-sub">' + T("الإغلاق: ", "Closes: ") + esc(r.deadline) + "</span>" : '<span class="tx-sub">' + T("بلا موعد إغلاق في السجل", "No closing date in the record") + "</span>") +
      (r.posted ? '<span class="tx-sub">' + T("النشر: ", "Posted: ") + esc(r.posted) + "</span>" : "");
    o.source = esc(T(r.source_name_ar, r.source_name_en)) + '<span class="tx-sub">' + esc(T(r.country === "UAE" ? "الإمارات" : r.country, r.country)) + " · " + T("رقم السجل في المصدر: ", "Source record id: ") + "<code>" + esc(r.source_record_id) + "</code></span>" +
      (r.source_url && /^https:\/\//.test(r.source_url) ? '<a class="tx-sub" href="' + esc(r.source_url) + '" target="_blank" rel="noopener nofollow">' + T("الرابط الأصلي", "Original link") + "</a>" : "") +
      (r.tech_file ? '<span class="tx-tech">' + T("عرض فني للإدارة: ", "Admin technical view: ") + esc(r.tech_file) + "</span>" : "");
    o.checked = r.source_verified_at ? T("تحقق من المصدر الأصلي: ", "Checked at the original source: ") + esc(r.source_verified_at) : T("لم يُتحقق منه في المصدر الأصلي. قُرئ سجل المنصة في ", "Not checked at the original source. Platform record read ") + esc(r.record_read_at || "—");
    o.more = (r.rationale ? "<p><b>" + T("سبب التصنيف: ", "Why this sector: ") + "</b>" + esc(r.rationale) + "</p>" : "") + (r.evidence ? "<p><b>" + T("الدليل: ", "Evidence: ") + "</b>" + esc(r.evidence) + "</p>" : "") +
      (r.buyer_basis ? "<p><b>" + T("عن المشتري: ", "About the buyer: ") + "</b>" + esc(r.buyer_basis) + "</p>" : "");
    for (i = 0; i < r.dropped_related.length; i++) { x = r.dropped_related[i]; o.more += "<p><b>" + T("استُبعد كقطاع مرتبط: ", "Removed as related: ") + "</b><code>" + esc(x.sector_id) + "</code> " + esc(T(x.ar || "", x.en || "")) + " — " + esc(x.basis) + "</p>"; }
    if (r.data_issue) o.more += '<p class="tx-er">' + T("ملاحظة على البيانات: ", "Data issue: ") + esc(r.data_issue) + "</p>";
    return o;
  }
  function review() {
    get("/review", function (e, j) {
      if (e) { inner(err(e)); return; }
      var i, o, r, c = {}, cards = "", rows = "", sum = "";
      for (i = 0; i < j.rows.length; i++) { c[j.rows[i].rfq_status] = (c[j.rows[i].rfq_status] || 0) + 1; }
      for (i = 0; i < j.statuses.length; i++) if (c[j.statuses[i]]) sum += lab(RFQ, j.statuses[i]) + " " + c[j.statuses[i]] + " ";
      var h = '<p class="tx-m">' + T("طلبات منصة الإمارات بعد المراجعة: لكل طلب قطاع أساسي واحد، وقطاعات مرتبطة بسبب لكل منها. حالة الطلب محسوبة على تاريخ اليوم ", "UAE requests after review: one primary sector each, related sectors with their basis. Request status worked out on ") + esc(j.today) +
        T("، ولا يُعرض طلب منتهٍ أو قديم كفرصة مفتوحة. التصنيفات مقترحة وتنتظر مراجعة الفريق.", "; an expired or old request is never shown as open. Classifications are proposals awaiting the team's review.") + '</p><div class="tx-bs tx-sum">' + j.rows.length + T(" طلب: ", " requests: ") + sum + "</div>";
      for (i = 0; i < j.rows.length; i++) {
        r = j.rows[i]; o = rq(r);
        cards += '<article class="tx-rc" data-rfq="' + o.id + '"><div class="tx-rh"><code class="tx-id">' + o.id + "</code>" + lab(RFQ, r.rfq_status) + "</div><h3>" + o.title + '</h3><dl class="tx-dl"><dt>' + T("المشتري", "Buyer") + "</dt><dd>" + o.buyer +
          "</dd><dt>" + T("القطاع الأساسي", "Primary sector") + "</dt><dd>" + o.primary + "</dd><dt>" + T("قطاعات مرتبطة", "Related sectors") + "</dt><dd>" + o.related + "</dd><dt>" + T("حالة التصنيف", "Classification") + "</dt><dd>" + o.cls +
          "</dd><dt>" + T("المصدر", "Source") + "</dt><dd>" + o.source + "</dd><dt>" + T("آخر تحقق", "Last verification") + "</dt><dd>" + o.checked + "</dd></dl><details><summary>" + T("السبب والدليل", "Reason and evidence") + "</summary>" + o.more + "</details></article>";
        rows += '<tr data-rfq-row="' + o.id + '"><td><code class="tx-id">' + o.id + "</code><span class=\"tx-sub\">" + o.title + "</span></td><td>" + o.buyer + "</td><td>" + o.primary + "</td><td>" + o.related + "</td><td>" + o.cls + "</td><td>" + o.status + "</td><td>" + o.source +
          '<span class="tx-sub">' + o.checked + "</span></td></tr>" + '<tr class="tx-more"><td colspan="7"><details><summary>' + T("السبب والدليل", "Reason and evidence") + "</summary>" + o.more + "</details></td></tr>";
      }
      inner(h + '<div class="tx-cards">' + cards + '</div><div class="tx-desk tx-tw"><table class="tx-tb tx-rt"><tr><th>' + T("الطلب", "Request") + "</th><th>" + T("المشتري", "Buyer") + "</th><th>" + T("القطاع الأساسي", "Primary sector") + "</th><th>" + T("قطاعات مرتبطة", "Related sectors") +
        "</th><th>" + T("التصنيف", "Classification") + "</th><th>" + T("حالة الطلب", "Request status") + "</th><th>" + T("المصدر وآخر تحقق", "Source and last check") + "</th></tr>" + rows + "</table></div>");
    });
  }
  function changes() {
    get("/changes", function (e, j) {
      if (e) { inner(err(e)); return; }
      var h = '<div class="tx-tw"><table class="tx-tb"><tr><th>#</th><th>' + T("النوع", "Kind") + "</th><th>" + T("البند", "Item") + "</th><th>" + T("التغيير", "Change") + "</th></tr>", i, r;
      for (i = 0; i < j.rows.length; i++) { r = j.rows[i]; h += "<tr><td>" + r.id + "</td><td>" + esc(r.action) + "</td><td>" + esc(r.node_id) + "</td><td>" + (r.old_value ? esc(r.old_value) + " ← " : "") + esc(r.new_value) + "</td></tr>"; }
      inner(h + "</table></div>");
    });
  }
  function show() {
    var b = box.querySelectorAll("[data-tab]"), i;
    for (i = 0; i < b.length; i++) b[i].setAttribute("aria-selected", String(b[i].getAttribute("data-tab") === tab));
    if (tab === "tree") tree(); else if (tab === "search") search(); else if (tab === "legacy") legacy(); else if (tab === "review") review(); else changes();
  }
  box.onclick = function (ev) {
    var t = ev.target;
    while (t && t !== box && !t.getAttribute("data-tab") && !t.getAttribute("data-id") && !t.getAttribute("data-pg") && !t.getAttribute("data-tab-go")) t = t.parentNode;
    if (!t || t === box) return;
    if (t.getAttribute("data-tab")) { tab = t.getAttribute("data-tab"); show(); }
    else if (t.getAttribute("data-tab-go")) { tab = "tree"; show(); }
    else if (t.getAttribute("data-id")) node(t.getAttribute("data-id"));
    else if (t.getAttribute("data-pg")) { st.page += parseInt(t.getAttribute("data-pg"), 10); if (st.run) st.run(); }
  };
  header(show);
})();
