/* master-taxonomy.html: the Made in master taxonomy v0.3, staging only (ES5, no dependencies). Reads GET /api/taxonomy/* and writes nothing.
   Six tabs: the tree (groups -> sectors -> ... -> items), search, the six platforms' old categories and where each maps, the RFQ
   proposals waiting for the team with their procurement source category, the classification rules (khaled 2026-12-12 22:31: one primary
   sector per product, supplier activities, end uses; the two disputed records with khaled's staging decision; the review of the names in several sectors)
   and the change log. Every value is escaped. */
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
      var tabs = [["tree", "الشجرة", "Tree"], ["search", "بحث", "Search"], ["legacy", "التصنيفات القديمة", "Legacy categories"], ["review", "طلبات بانتظار المراجعة", "Pending review"], ["rules", "قواعد التصنيف والسجلات المختلف عليها", "Rules and disputed records"], ["changes", "سجل التغييرات", "Change log"]];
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
  var BUYER = { VERIFIED_BUYER: ["مشترٍ متحقق منه", "Verified buyer", "ok"], UNVERIFIED_BUYER: ["المشتري غير متحقق منه", "Buyer not verified", "w"],
    OWNERSHIP_UNVERIFIED: ["ملكية المشتري غير متحقق منها", "Ownership not verified", "w"], GOVERNMENT_ENTITY: ["جهة حكومية", "Government entity", ""],
    STATE_OWNED: ["شركة مملوكة للدولة", "State-owned", ""], SEMI_GOVERNMENT: ["جهة شبه حكومية", "Semi-government", ""], PRIVATE_INDEPENDENT: ["قطاع خاص مستقل", "Private, independent", ""] };
  var RFQ = { CONFIRMED_ACTIVE_RFQ: ["طلب شراء مفتوح مؤكد", "Confirmed active RFQ", "ok"], HISTORICAL_PROCUREMENT_RECORD: ["سجل شراء سابق (بحسب المصدر)", "Historical record (per source)", ""],
    HISTORICAL_CURRENT_STATUS_UNVERIFIED: ["قديم – غير متحقق من الحالة الحالية", "Historical / current status unverified", "w"],
    AWAITING_REVIEW: ["طلب بانتظار المراجعة", "Awaiting review", "w"], UNVERIFIED_PROCUREMENT_LEAD: ["فرصة شراء غير متحقق منها", "Unverified procurement lead", "w"],
    CANCELLED_OR_EXPIRED: ["منتهي أو ملغى (بدليل من المصدر)", "Cancelled or expired (source evidence)", "x"] };
  var BAND = { HIGH: ["عالية", "High", "ok"], MEDIUM: ["متوسطة", "Medium", "w"], LOW: ["منخفضة", "Low", "w"], INSUFFICIENT: ["غير كافية", "Insufficient", "x"] };
  var SRCK = { HISTORICAL_ARCHIVE: ["مصدر سجل تاريخي — ليس بالضرورة طلب شراء نشط", "Source of a historical record — not necessarily an active RFQ"], LIVE_SOURCE: ["مصدر مباشر", "Live source"] };
  function lab(m, k) { var v = m[k] || [k, k, ""]; return kb(esc(T(v[0], v[1])), v[2]); }
  function dt(label, v, none) { return '<span class="tx-sub"><b>' + label + "</b> " + (v ? esc(v) : '<span class="tx-m">' + none + "</span>") + "</span>"; }
  function rq(r) {
    var o = {}, i, x, c = r.confidence || {}, d = r.dates || {};
    o.id = esc(r.entity_id);
    o.title = esc(r.title || T("بلا عنوان في السجل", "No title in the record"));
    o.buyer = (r.buyer_name ? "<b>" + esc(r.buyer_name) + "</b>" : '<span class="tx-m">' + T("غير مذكور في السجل", "Not named in the record") + "</span>") +
      (r.named_entity ? '<span class="tx-sub">' + T("جهة مذكورة في الوصف (ليست مشترياً متحققاً منه): ", "Named in the description (not a verified buyer): ") + esc(r.named_entity) + "</span>" : "") +
      '<span class="tx-bs">' + lab(BUYER, r.buyer_verification) + "</span>" +
      (r.buyer_ownership_final ? '<span class="tx-sub">' + T("تصنيف ملكية بقرار الإدارة", "Ownership class by management decision") + "</span>"
        : '<span class="tx-sub">' + T("حالة تحقق، وليست تصنيفاً نهائياً للملكية: الملكية غير معروفة حتى يُتحقق منها.", "A verification state, not a final ownership class: ownership unknown until verified.") + "</span>");
    o.primary = r.primary_sector_id ? code(r.primary_sector_id, r.primary_ar, r.primary_en) : '<span class="tx-m">' + T("لم يُحدد قطاع أساسي بعد", "No primary sector yet") + "</span>";
    o.related = "";
    for (i = 0; i < r.related.length; i++) { x = r.related[i]; o.related += '<li>' + code(x.sector_id, x.ar, x.en) + '<span class="tx-sub">' + T("السبب: ", "Basis: ") + esc(x.basis) + "</span></li>"; }
    o.related = o.related ? '<ul class="tx-l">' + o.related + "</ul>" : '<span class="tx-m">' + T("لا يوجد", "None") + "</span>";
    o.cls = '<span class="tx-bs">' + kb(esc(STATUS[r.classification_status] ? T(STATUS[r.classification_status][0], STATUS[r.classification_status][1]) : r.classification_status), (STATUS[r.classification_status] || [])[2]) + "</span>";
    if (r.owner_decision) o.cls += '<span class="tx-bs">' + kb(T("قرار خالد: معتمد للتجربة", "khaled's decision: approved for staging"), "ok") + '</span><span class="tx-sub">' + T("القطاع الأساسي ", "Primary sector ") + esc(r.owner_decision.primary_sector) + (r.owner_decision.related_sector ? T("، وعلاقة مرتبطة ", ", related ") + esc(r.owner_decision.related_sector) : "") + (r.owner_decision.not_primary_sector ? T("، وليس ", ", not ") + esc(r.owner_decision.not_primary_sector) + T(" قطاعاً أساسياً", " as primary") : "") + T(". التفاصيل في تبويب القواعد.", ". Details in the rules tab.") + "</span>";
    else if (r.dispute) o.cls += '<span class="tx-bs">' + kb(T("مختلف عليه: بانتظار الموافقة البشرية", "Disputed: pending human approval"), "w") + '</span><span class="tx-sub">' + T("المحرك ", "Engine ") + esc(r.dispute.engine_sector) + T("، المراجع ", ", reviewer ") + esc(r.dispute.reviewer_sector) + T(". التفاصيل في تبويب القواعد.", ". Details in the rules tab.") + "</span>";
    o.conf = '<span class="tx-bs">' + lab(BAND, c.band) + ' <b class="tx-sc">' + esc(c.score) + "/100</b></span>" +
      '<span class="tx-sub">' + (c.proposed_terms && c.proposed_terms.length ? T("الكلمات التي اختارت القطاع: ", "Words naming the sector: ") + esc(c.proposed_terms.map(function (t) { return "«" + t.term + "»"; }).join("، ")) : T("لا كلمة في النص تدعم القطاع المقترح", "No word in the text supports the proposed sector")) + "</span>" +
      (c.agrees ? "" : '<span class="tx-sub tx-wn">' + esc(c.note) + "</span>");
    o.status = '<span class="tx-bs">' + lab(RFQ, r.rfq_status) + "</span>";
    o.dates = dt(T("النشر الأصلي:", "Published:"), d.published, T("غير مذكور", "not given")) + dt(T("الإغلاق في السجل:", "Closing (record):"), d.closing, T("غير مذكور", "not given")) +
      dt(T("حفظ نسخة الأرشيف:", "Archive copy saved:"), d.archive_saved, "—") + dt(T("فحص المصدر الأصلي:", "Original source checked:"), d.source_checked, T("لم يُفحص", "not checked"));
    o.source = esc(T(r.source_name_ar, r.source_name_en)) + '<span class="tx-sub tx-wn">' + esc(T((SRCK[r.source_kind] || ["", ""])[0], (SRCK[r.source_kind] || ["", ""])[1])) + "</span>" +
      '<span class="tx-sub">' + esc(T(r.country === "UAE" ? "الإمارات" : r.country, r.country)) + " · " + T("رقم السجل في المصدر: ", "Source record id: ") + "<code>" + esc(r.source_record_id) + "</code></span>" +
      (r.source_url && /^https:\/\//.test(r.source_url) ? '<a class="tx-sub" href="' + esc(r.source_url) + '" target="_blank" rel="noopener nofollow">' + T("الرابط الأصلي", "Original link") + "</a>" : "") +
      (r.tech_file ? '<span class="tx-tech">' + T("عرض فني للإدارة: ", "Admin technical view: ") + esc(r.tech_file) + "</span>" : "");
    var crit = "";
    for (i = 0; i < (c.criteria || []).length; i++) { x = c.criteria[i]; crit += "<tr><td><code>" + esc(x.code) + "</code></td><td>" + esc(x.ar) + "</td><td>" + (x.met ? "✓ " + x.points : "✗ 0") + "</td><td>" + esc(x.evidence) + "</td></tr>"; }
    o.more = "<p><b>" + T("سبب حالة الطلب: ", "Why this request status: ") + "</b>" + esc(r.status_basis) + "</p>" +
      (r.source_check ? "<p><b>" + T("فحص المصدر الأصلي: ", "Original source check: ") + "</b>" + esc(r.source_check.checked_at) + " — " + esc(r.source_check.evidence) + "</p>" : "") +
      "<p><b>" + T("درجة الثقة ", "Confidence ") + esc(c.score) + "/100 (" + esc(T((BAND[c.band] || ["", ""])[0], (BAND[c.band] || ["", ""])[1])) + "): </b>" + esc(c.band_meaning || "") + "</p>" +
      '<div class="tx-tw"><table class="tx-tb tx-crit"><tr><th>' + T("المعيار", "Criterion") + "</th><th>" + T("ما يُفحص", "What is checked") + "</th><th>" + T("النقاط", "Points") + "</th><th>" + T("ما وُجد في النص", "Found in the text") + "</th></tr>" + crit + "</table></div>" +
      (c.engine_primary && !c.agrees ? "<p><b>" + T("اختيار المحرك: ", "Engine's choice: ") + "</b><code>" + esc(c.engine_primary) + "</code> " + esc(c.engine_names || "") + "</p>" : "") +
      (r.rationale ? "<p><b>" + T("سبب التصنيف (قراءة المراجع): ", "Why this sector (reviewer's reading): ") + "</b>" + esc(r.rationale) + "</p>" : "") + (r.evidence ? "<p><b>" + T("الدليل: ", "Evidence: ") + "</b>" + esc(r.evidence) + "</p>" : "") +
      (r.buyer_basis ? "<p><b>" + T("عن المشتري: ", "About the buyer: ") + "</b>" + esc(r.buyer_basis) + "</p>" : "") +
      "<p><b>" + T("نوع المصدر: ", "Source kind: ") + "</b>" + esc(r.source_kind_note) + "</p>";
    for (i = 0; i < r.dropped_related.length; i++) { x = r.dropped_related[i]; o.more += "<p><b>" + T("استُبعد كقطاع مرتبط: ", "Removed as related: ") + "</b><code>" + esc(x.sector_id) + "</code> " + esc(T(x.ar || "", x.en || "")) + " — " + esc(x.basis) + "</p>"; }
    if (r.previous_estimate && r.previous_estimate.score != null) o.more += '<p class="tx-tech">' + T("تقدير سابق قبل المعايير الثابتة (للإدارة): ", "Earlier estimate before the fixed criteria (admin): ") + esc(r.previous_estimate.level) + " (" + esc(r.previous_estimate.score) + "/100)</p>";
    if (r.data_issue) o.more += '<p class="tx-er">' + T("ملاحظة على البيانات: ", "Data issue: ") + esc(r.data_issue) + "</p>";
    /* what the filters and the search read (attributes only: nothing in the data changes) */
    o.attrs = ' data-st="' + esc(r.rfq_status) + '" data-bv="' + esc(r.buyer_verification) + '" data-band="' + esc(c.band) + '" data-sec="' + esc(r.primary_sector_id || "") + '" data-cls="' + esc(r.classification_status) +
      '" data-q="' + esc([r.entity_id, r.title, r.description, r.buyer_name, r.named_entity, r.primary_sector_id, r.primary_ar, r.primary_en].join(" ").toLowerCase()) + '"';
    return o;
  }
  function opts(id, label, list) {
    var h = '<label class="tx-fl"><span>' + label + '</span><select id="' + id + '"><option value="">' + T("الكل", "All") + "</option>", i;
    for (i = 0; i < list.length; i++) h += '<option value="' + esc(list[i][0]) + '">' + esc(list[i][1]) + " (" + list[i][2] + ")</option>";
    return h + "</select></label>";
  }
  function count(rows, f) { var m = {}, k = [], i, v; for (i = 0; i < rows.length; i++) { v = f(rows[i]) || ""; if (!m[v]) { m[v] = 0; k.push(v); } m[v]++; } return { m: m, k: k }; }
  function review() {
    get("/review", function (e, j) {
      if (e) { inner(err(e)); return; }
      var i, o, r, cards = "", rows = "", sum = "", c, n;
      c = count(j.rows, function (x) { return x.rfq_status; });
      for (i = 0; i < j.statuses.length; i++) if (c.m[j.statuses[i]]) sum += lab(RFQ, j.statuses[i]) + " " + c.m[j.statuses[i]] + " ";
      var h = '<p class="tx-m">' + T("طلبات منصة الإمارات بعد المراجعة: لكل طلب قطاع أساسي واحد، وقطاعات مرتبطة بسبب لكل منها. حالة الطلب محسوبة على تاريخ اليوم ", "UAE requests after review: one primary sector each, related sectors with their basis. Request status worked out on ") + esc(j.today) +
        T("، ولا يُقال «منتهٍ أو ملغى» إلا بدليل من المصدر الأصلي. التصنيفات مقترحة وتنتظر مراجعة الفريق.", "; «expired or cancelled» only with evidence from the original source. Classifications are proposals awaiting the team's review.") + '</p><div class="tx-bs tx-sum">' + j.rows.length + T(" طلب: ", " requests: ") + sum + "</div>";
      var bands = "";
      for (i = 0; i < (j.confidence_bands || []).length; i++) { o = j.confidence_bands[i]; bands += "<li>" + lab(BAND, o.code) + " " + o.min + "–" + o.max + ": " + esc(o.meaning_ar) + "</li>"; }
      var crit = "";
      for (i = 0; i < (j.confidence_criteria || []).length; i++) { o = j.confidence_criteria[i]; crit += "<li><code>" + esc(o.code) + "</code> " + esc(o.ar) + " — " + o.points + T(" نقطة", " points") + "</li>"; }
      h += '<details class="tx-key"><summary>' + T("كيف تُحسب درجة الثقة (معايير ثابتة)", "How the confidence score is worked out (fixed criteria)") + "</summary><p class=\"tx-m\">" +
        T("المحرك قواعد ثابتة وليس نموذج تعلم: يقرأ نص الطلب نفسه، ويجمع نقاط المعايير التي تحققت. الدرجة لا تعتمد أي تصنيف.", "A fixed set of rules, not a learning model: it reads the request's own text and adds the points of the criteria met. The score approves nothing.") + '</p><ul class="tx-l">' + crit + '</ul><ul class="tx-l">' + bands + "</ul></details>";
      var st = count(j.rows, function (x) { return x.rfq_status; }), bv = count(j.rows, function (x) { return x.buyer_verification; }), bd = count(j.rows, function (x) { return (x.confidence || {}).band; }),
        sc = count(j.rows, function (x) { return x.primary_sector_id; }), cl = count(j.rows, function (x) { return x.classification_status; });
      var L2 = function (m, cc) { var out = [], k; for (k = 0; k < cc.k.length; k++) out.push([cc.k[k], m ? T((m[cc.k[k]] || [cc.k[k]])[0], (m[cc.k[k]] || [cc.k[k], cc.k[k]])[1]) : (cc.k[k] || T("بلا قطاع", "No sector")), cc.m[cc.k[k]]]); return out; };
      var secNames = {}; for (i = 0; i < j.rows.length; i++) if (j.rows[i].primary_sector_id) secNames[j.rows[i].primary_sector_id] = [j.rows[i].primary_sector_id + " " + (j.rows[i].primary_ar || ""), j.rows[i].primary_sector_id + " " + (j.rows[i].primary_en || "")];
      h += '<div class="tx-filt" role="search"><label class="tx-fl tx-fq"><span>' + T("بحث", "Search") + '</span><input id="txRq" type="search" placeholder="' + T("رقم السجل أو المنتج أو المشتري أو القطاع", "Record id, product, buyer or sector") + '"></label>' +
        opts("txFs", T("حالة الطلب", "Request status"), L2(RFQ, st)) + opts("txFb", T("التحقق من المشتري", "Buyer verification"), L2(BUYER, bv)) + opts("txFc", T("درجة الثقة", "Confidence"), L2(BAND, bd)) +
        opts("txFsec", T("القطاع الأساسي", "Primary sector"), L2(secNames, sc)) + opts("txFcl", T("حالة التصنيف", "Classification"), L2(STATUS, cl)) +
        '<button type="button" id="txFr" class="tx-btn">' + T("مسح", "Clear") + '</button><span class="tx-m" id="txFn" aria-live="polite"></span></div>';
      for (i = 0; i < j.rows.length; i++) {
        r = j.rows[i]; o = rq(r);
        cards += '<article class="tx-rc" data-rfq="' + o.id + '"' + o.attrs + '><div class="tx-rh"><code class="tx-id">' + o.id + "</code>" + lab(RFQ, r.rfq_status) + "</div><h3>" + o.title + '</h3><dl class="tx-dl"><dt>' + T("التواريخ", "Dates") + "</dt><dd>" + o.dates +
          "</dd><dt>" + T("المشتري", "Buyer") + "</dt><dd>" + o.buyer + "</dd><dt>" + T("القطاع الأساسي", "Primary sector") + "</dt><dd>" + o.primary + "</dd><dt>" + T("قطاعات مرتبطة", "Related sectors") + "</dt><dd>" + o.related + "</dd><dt>" + T("حالة التصنيف", "Classification") + "</dt><dd>" + o.cls +
          "</dd><dt>" + T("درجة الثقة", "Confidence") + "</dt><dd>" + o.conf + "</dd><dt>" + T("المصدر", "Source") + "</dt><dd>" + o.source + "</dd></dl><details><summary>" + T("السبب والدليل والمعايير", "Reason, evidence and criteria") + "</summary>" + o.more + "</details></article>";
        rows += '<tr data-rfq-row="' + o.id + '"' + o.attrs + '><td><code class="tx-id">' + o.id + "</code><span class=\"tx-sub tx-tt\">" + o.title + "</span></td><td>" + o.status + "</td><td>" + o.dates + "</td><td>" + o.primary + o.related + o.cls + "</td><td>" + o.conf + "</td><td>" + o.buyer + "</td><td>" + o.source +
          '</td></tr><tr class="tx-more" data-more="' + o.id + '"><td colspan="7"><details><summary>' + T("السبب والدليل والمعايير", "Reason, evidence and criteria") + "</summary>" + o.more + "</details></td></tr>";
      }
      inner(h + '<div class="tx-cards">' + cards + '</div><div class="tx-desk"><div class="tx-tw tx-tws"><table class="tx-tb tx-rt"><colgroup><col class="c-req"><col class="c-st"><col class="c-dt"><col class="c-sec"><col class="c-cf"><col class="c-by"><col class="c-src"></colgroup><thead><tr><th scope="col">' + T("الطلب", "Request") + '</th><th scope="col">' + T("حالة الطلب", "Request status") + '</th><th scope="col">' + T("التواريخ", "Dates") +
        '</th><th scope="col">' + T("القطاع الأساسي والمرتبط", "Primary and related sectors") + '</th><th scope="col">' + T("درجة الثقة والدليل", "Confidence and evidence") + '</th><th scope="col">' + T("المشتري والتحقق", "Buyer and verification") + '</th><th scope="col">' + T("المصدر", "Source") + "</th></tr></thead><tbody>" + rows + "</tbody></table></div></div>");
      filters(j.rows.length);
    });
  }
  /* search and filters change what is shown, never the data */
  function filters(total) {
    var q = document.getElementById("txRq"), f = { st: "txFs", bv: "txFb", band: "txFc", sec: "txFsec", cls: "txFcl" }, k, i;
    var run = function () {
      var want = {}, s = (q.value || "").toLowerCase().replace(/^\s+|\s+$/g, ""), els = box.querySelectorAll("[data-rfq],[data-rfq-row]"), shown = {}, n = 0, el, ok, id, more;
      for (k in f) if (f.hasOwnProperty(k)) want[k] = document.getElementById(f[k]).value;
      for (i = 0; i < els.length; i++) {
        el = els[i]; ok = true;
        for (k in want) if (want.hasOwnProperty(k) && want[k] && el.getAttribute("data-" + k) !== want[k]) ok = false;
        if (ok && s && (el.getAttribute("data-q") || "").indexOf(s) < 0) ok = false;
        el.style.display = ok ? "" : "none";
        id = el.getAttribute("data-rfq") || el.getAttribute("data-rfq-row");
        if (el.getAttribute("data-rfq-row")) { more = box.querySelector('[data-more="' + id + '"]'); if (more) more.style.display = ok ? "" : "none"; }
        if (ok && !shown[id]) { shown[id] = 1; n++; }
      }
      document.getElementById("txFn").innerHTML = esc(T("يظهر " + n + " من " + total, "Showing " + n + " of " + total));
    };
    var tm = 0; q.oninput = function () { clearTimeout(tm); tm = setTimeout(run, 200); };
    for (k in f) if (f.hasOwnProperty(k)) document.getElementById(f[k]).onchange = run;
    document.getElementById("txFr").onclick = function () { q.value = ""; for (k in f) if (f.hasOwnProperty(k)) document.getElementById(f[k]).value = ""; run(); };
    run();
  }
  function sec(id, ar) { return id ? "<code>" + esc(id) + "</code> " + esc(ar || "") : "—"; }
  function words(a) { return a && a.length ? esc(a.map(function (w) { return "«" + w + "»"; }).join("، ")) : '<span class="tx-m">' + T("لا كلمة في النص", "No word in the text") + "</span>"; }
  function rules() {
    get("/rules", function (e, j) {
      if (e) { inner(err(e)); return; }
      var h = "", i, k, r, d, x, row;
      h += "<h3>" + T("القواعد الدائمة (قرار خالد، 12 ديسمبر 2026)", "Standing rules (khaled, 12 Dec 2026)") + '</h3><ol class="tx-l">';
      for (i = 0; i < j.rules.length; i++) { r = j.rules[i]; h += "<li><b>" + esc(T(r.name_ar, r.name_en)) + ":</b> " + esc(T(r.rule_ar, r.rule_en)) + "</li>"; }
      h += "</ol><h3>" + T("مواسير HDPE: بند أساسي واحد، والبنود الأخرى باقية كعلاقات", "HDPE pipes: one primary item, the others kept as relations") + '</h3><div class="tx-tw"><table class="tx-tb"><tr><th>' +
        T("البند", "Item") + "</th><th>" + T("دوره", "Role") + "</th><th>" + T("يُصنف المنتج في", "Product is filed under") + "</th><th>" + T("السبب", "Basis") + "</th></tr>";
      for (i = 0; i < j.roles.length; i++) { r = j.roles[i]; h += "<tr><td>" + sec(r.node_id, r.ar) + "</td><td>" + esc(r.role_ar) + "</td><td><code>" + esc(r.canonical_node_id) + "</code></td><td>" + esc(r.basis_ar) + "</td></tr>"; }
      h += "</table></div>";
      h += "<h3>" + T("السجلان المختلف عليهما وقرار خالد", "The two disputed records and khaled's decision") + "</h3>" +
        '<p class="tx-sub">' + T("المحرك والمراجع معروضان جنباً إلى جنب مع النص الأصلي. القرار من خالد ومعتمد لبيئة التجربة فقط، وسجل الخلاف نفسه محفوظ كما هو.", "Engine and reviewer side by side with the original text. The decision is khaled's, approved for staging only; the dispute record itself is kept as it was.") + "</p>";
      for (i = 0; i < j.disputes.length; i++) {
        d = j.disputes[i];
        h += '<div class="tx-n"><p><b>' + T("السجل ", "Record ") + "<code>" + esc(d.entity_id) + "</code></b> " + (d.owner_decision ? kb(T("قرار خالد: معتمد للتجربة", "khaled's decision: approved for staging"), "ok") : kb(esc(d.status === "PENDING_HUMAN_APPROVAL" ? T("بانتظار الموافقة البشرية", "Pending human approval") : T("تقرر", "Decided")), d.status === "PENDING_HUMAN_APPROVAL" ? "w" : "")) + "</p>";
        if (d.owner_decision) { x = d.owner_decision;
          h += '<div class="tx-rc"><b>' + T("القرار", "Decision") + "</b><dl class=\"tx-dl\"><dt>" + T("القطاع الأساسي", "Primary sector") + "</dt><dd>" + sec(x.primary_sector, x.primary_ar) + "</dd>" +
            (x.related_sector ? "<dt>" + T("علاقة مرتبطة (ليست قطاعاً أساسياً)", "Related (not a primary sector)") + "</dt><dd>" + sec(x.related_sector, x.related_ar) + "</dd>" : "") +
            (x.not_primary_sector && x.not_primary_sector !== x.related_sector ? "<dt>" + T("ليس قطاعاً أساسياً", "Not the primary sector") + "</dt><dd>" + sec(x.not_primary_sector, x.not_primary_ar) + "</dd>" : "") +
            "<dt>" + T("الأساس", "Basis") + "</dt><dd>" + esc(x.basis_ar) + "</dd><dt>" + T("صاحب القرار والوقت", "Decided by and when") + "</dt><dd>" + esc(x.by) + " · " + esc(x.at) + " · " + T("نطاقه: بيئة التجربة", "scope: staging") + "</dd></dl></div>"; }
        h += "<p><b>" + T("السؤال: ", "Question: ") + "</b>" + esc(d.question_ar) + "</p><p><b>" + T("قاعدة خالد: ", "khaled's rule: ") + "</b>" + esc(d.owner_rule_ar) + "</p>";
        row = function (label, a) { return "<tr><th>" + label + "</th><td>" + a + "</td></tr>"; };
        h += '<div class="tx-tw"><table class="tx-tb"><tr><th colspan="2">' + T("النص الأصلي كما في السجل", "Original text as recorded") + "</th></tr>" +
          row(T("العنوان", "Title"), esc(d.original.title)) +
          row(T("الوصف", "Description"), d.original.description ? esc(d.original.description) : '<span class="tx-m">' + T("لا يوجد وصف في السجل", "No description in the record") + "</span>") +
          row(T("الكمية أو البند", "Quantity or item"), d.original.quantity_or_item ? esc(d.original.quantity_or_item) : '<span class="tx-m">' + T("غير مذكور", "Not given") + "</span>") +
          row(T("النشر والإغلاق", "Posted and closing"), esc(d.original.posted || "—") + " · " + esc(d.original.deadline || T("لا موعد إغلاق في السجل", "no closing date in the record"))) +
          row(T("المصدر", "Source"), esc(d.original.source_name_ar || "") + " · <code>" + esc(d.original.source_record_id || "") + "</code>" + (d.original.source_url && /^https:\/\//.test(d.original.source_url) ? ' · <a href="' + esc(d.original.source_url) + '" target="_blank" rel="noopener nofollow">' + T("الرابط الأصلي", "Original link") + "</a>" : "")) +
          row(T("فحص المصدر الأصلي", "Original source check"), d.source_check ? esc(d.source_check.checked_at) + " — " + esc(d.source_check.evidence) : '<span class="tx-m">' + T("لم يُفحص", "Not checked") + "</span>") +
          row(T("المواصفات المستخرجة", "Specifications found"), (d.specifications.found && d.specifications.found.length ? esc(d.specifications.found.map(function (s2) { return s2.ar || s2.label || s2.value || s2; }).join("، ")) : '<span class="tx-m">' + T("لا مواصفات في النص", "No specifications in the text") + "</span>") +
            (d.specifications.materials.length ? '<span class="tx-sub">' + T("المواد: ", "Materials: ") + esc(d.specifications.materials.join("، ")) + "</span>" : "")) +
          "</table></div>";
        h += '<div class="tx-tw"><table class="tx-tb"><tr><th></th><th>' + T("توصية المحرك", "Engine recommendation") + "</th><th>" + T("توصية المراجع", "Reviewer recommendation") + "</th></tr>" +
          "<tr><th>" + T("القطاع", "Sector") + "</th><td>" + sec(d.engine.sector, d.engine.ar) + "</td><td>" + sec(d.reviewer.sector, d.reviewer.ar) + "</td></tr>" +
          "<tr><th>" + T("الكلمات في النص", "Words in the text") + "</th><td>" + words(d.engine.words) + "</td><td>" + words(d.reviewer.words_in_text) + "</td></tr>" +
          "<tr><th>" + T("الأساس", "Basis") + "</th><td>" + esc(d.engine.score) + "/100 " + esc(d.engine.band_ar || "") + '<span class="tx-sub">' + esc(d.engine.reason || "") + "</span></td><td>" + esc(d.reviewer.rationale || "") + (d.reviewer.evidence ? '<span class="tx-sub">' + esc(d.reviewer.evidence) + "</span>" : "") + "</td></tr>" +
          "</table></div>";
        h += '<p class="tx-wn"><b>' + T("ما ينقص لاتخاذ القرار: ", "Missing for a decision: ") + "</b>" + esc(d.missing_ar) + "</p></div>";
      }
      x = j.duplicates;
      h += "<h3>" + T("أسماء منتجات موجودة في أكثر من قطاع", "Product names in more than one sector") + "</h3><p>" +
        T("الإجمالي ", "Total ") + "<b>" + esc(x.total) + "</b> · " + T("تقرر ", "decided ") + "<b>" + esc(x.decided) + "</b> · " + T("بانتظار قرارك ", "pending your decision ") + "<b>" + esc(x.pending) + "</b></p>" +
        '<p class="tx-sub">' + T("لم يُحسم أي منها آلياً. كل بند باقٍ في مكانه حتى تقرر قطاعه الأساسي.", "None was resolved automatically. Every item stays where it is until its primary sector is decided.") + "</p>" +
        '<div class="tx-tw"><table class="tx-tb"><tr><th>' + T("المنتج", "Product") + "</th><th>" + T("القطاعات", "Sectors") + "</th><th>" + T("الحالة", "State") + "</th></tr>";
      for (i = 0; i < x.groups.length && i < 60; i++) {
        r = x.groups[i];
        h += "<tr><td>" + esc(T(r.name_ar || r.name_en, r.name_en)) + "</td><td>" + esc(r.sectors.join("، ")) + "</td><td>" + (r.decided ? T("تقرر: ", "Decided: ") + "<code>" + esc(r.canonical) + "</code>" : '<span class="tx-m">' + T("بانتظار قرارك", "Pending your decision") + "</span>") + "</td></tr>";
      }
      h += "</table></div>" + (x.groups.length > 60 ? '<p class="tx-sub">' + T("يُعرض أول 60 من ", "Showing the first 60 of ") + esc(x.groups.length) + "</p>" : "");
      h += review167(j.review);
      h += "<p>" + (j.violations.length ? '<span class="tx-er">' + T("منتجات لها أكثر من قطاع أساسي: ", "Products with more than one primary: ") + esc(j.violations.length) + "</span>" : T("لا يوجد منتج له أكثر من قطاع أساسي.", "No product has more than one primary sector.")) + "</p>";
      inner(h);
      var rs = document.getElementById("txRvS");
      if (rs) rs.onchange = function () { RVF = rs.value; var l = document.getElementById("txRvL"), w = document.createElement("div"); w.innerHTML = review167(j.review); l.parentNode.replaceChild(w.querySelector("#txRvL"), l); };
    });
  }
  /* the review of the names in more than one sector (owner 22:43): original sectors, recommendation, rationale, status; nothing applied */
  var RVF = "";
  function review167(v) {
    if (!v || !v.available) return '<p class="tx-m">' + T("مراجعة الأسماء المكررة غير متاحة على هذه النسخة.", "The duplicate-name review is not available on this copy.") + "</p>";
    var h = "<h3>" + T("مراجعة الأسماء الموجودة في أكثر من قطاع: توصيات بانتظار اعتمادك", "Review of names in more than one sector: recommendations pending your approval") + "</h3>", k, i, r, n;
    h += '<p class="tx-sub">' + T("لكل اسم: القطاعات الأصلية، والقطاع الأساسي المقترح، والسبب، والحالة. لم يُطبق أي شيء على الشجرة: لا حذف ولا دمج ولا نقل، والأسماء العامة باقية للمراجعة البشرية.", "For each name: the original sectors, the recommended primary sector, the rationale and the status. Nothing is applied to the tree: no deletion, merge or move; generic names stay for human review.") + "</p>";
    h += '<div class="tx-bs">' + kb(T("الإجمالي ", "Total ") + esc(v.total), "");
    for (k in v.counts) if (v.counts.hasOwnProperty(k)) h += kb(esc(T((v.statuses[k] || {}).ar || k, (v.statuses[k] || {}).en || k)) + " " + esc(v.counts[k]), k === "PENDING_HUMAN_REVIEW" ? "w" : (k === "APPROVED" ? "ok" : ""));
    h += '</div><div class="tx-filt"><label class="tx-fl">' + T("الحالة", "Status") + '<select id="txRvS"><option value="">' + T("الكل", "All") + "</option>";
    for (k in v.statuses) if (v.statuses.hasOwnProperty(k) && v.counts[k]) h += '<option value="' + esc(k) + '"' + (RVF === k ? " selected" : "") + ">" + esc(T(v.statuses[k].ar, v.statuses[k].en)) + "</option>";
    h += '</select></label></div><div class="tx-cards" id="txRvL" style="display:flex">';
    for (i = 0; i < v.rows.length; i++) {
      r = v.rows[i];
      if (RVF && r.status !== RVF) continue;
      h += '<div class="tx-rc"><div class="tx-rh"><h3>' + esc(r.n) + ". " + esc(T(r.name_ar || r.name_en, r.name_en)) + (r.name_ar ? '<span class="tx-sub">' + esc(r.name_en) + "</span>" : "") + "</h3>" +
        kb(esc(T(r.status_ar, (v.statuses[r.status] || {}).en || r.status)), r.status === "PENDING_HUMAN_REVIEW" ? "w" : (r.status === "APPROVED" ? "ok" : "")) + '</div><dl class="tx-dl">' +
        "<dt>" + T("القطاعات الأصلية", "Original sectors") + "</dt><dd>" + esc(r.original_sectors.join("، ")) + "</dd>" +
        "<dt>" + T("القطاع الأساسي المقترح", "Recommended primary sector") + "</dt><dd>" + (r.recommended_sector_id ? sec(r.recommended_sector_id, r.sector_ar) + (r.recommended_node_id ? '<span class="tx-sub">' + T("البند: ", "Item: ") + "<code>" + esc(r.recommended_node_id) + "</code></span>" : "") : '<span class="tx-m">' + T("لا توصية: ", "No recommendation: ") + esc(T(r.status_ar, r.status)) + "</span>") + "</dd>" +
        "<dt>" + T("السبب", "Rationale") + "</dt><dd>" + esc(r.rationale_ar) + (r.policy ? '<span class="tx-sub tx-wn">' + T("سؤال سياسة: ", "Policy question: ") + esc(r.policy) + "</span>" : "") + "</dd>" +
        "<dt>" + T("دور كل بند", "Role of each item") + "</dt><dd><ul class=\"tx-l\">";
      for (k = 0; k < r.nodes.length; k++) { n = r.nodes[k]; h += "<li><code>" + esc(n.node_id) + "</code> " + esc(n.sector_ar || n.sector_id) + " · " + esc(n.role_ar) + "</li>"; }
      h += "</ul></dd></dl></div>";
    }
    return h + "</div>";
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
    if (tab === "tree") tree(); else if (tab === "search") search(); else if (tab === "legacy") legacy(); else if (tab === "review") review(); else if (tab === "rules") rules(); else changes();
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
