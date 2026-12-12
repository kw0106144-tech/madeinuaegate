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

  function header(cb) {
    get("/stats", function (e, j) {
      if (e) { box.innerHTML = err(e); return; }
      var c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, dep = 0, leg = 0, i;
      for (i = 0; i < j.levels.length; i++) { if (j.levels[i].status === "deprecated") dep += j.levels[i].n; else c[j.levels[i].level] += j.levels[i].n; }
      for (i = 0; i < j.legacy.length; i++) leg += j.legacy[i].n;
      var v = j.version || {};
      document.getElementById("txVer").textContent = T("النسخة ", "Version ") + (v.version || "?") + T(": معتمدة لبيئة التجربة فقط، وكل البنود «مقترح» حتى الاعتماد النهائي للمنصات الحية.", ": approved for staging only; every item stays proposed until final approval for the live platforms.");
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
        for (i = 0; i < j.legacy.length; i++) { var r = j.legacy[i]; h += "<tr><td>" + esc(r.platform) + "</td><td>" + esc(r.legacy_key) + (r.legacy_label_en ? " / " + esc(r.legacy_label_en) : "") + "</td><td>" + esc(r.list) + "</td><td>" + L(MATCH, r.match) + "</td></tr>"; }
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
        var h = '<p class="tx-m">' + j.total + T(" قيمة", " values") + '</p><div class="tx-tw"><table class="tx-tb"><tr><th>' + T("المنصة", "Platform") + "</th><th>" + T("القيمة الأصلية", "Original value") + "</th><th>" + T("الملف", "File") + "</th><th>" + T("القطاع الموحد", "Master node") + "</th><th>" + T("الربط", "Match") + "</th></tr>", r;
        for (i = 0; i < j.rows.length; i++) {
          r = j.rows[i];
          h += "<tr><td>" + esc(r.platform) + "</td><td>" + esc(r.legacy_key) + (r.legacy_label_en ? " / " + esc(r.legacy_label_en) : "") + (r.legacy_ref ? ' <span class="tx-k">' + esc(r.legacy_ref) + "</span>" : "") + "</td><td>" + esc(r.list) + "</td><td>" +
            (r.node_id ? '<a data-id="' + esc(r.node_id) + '">' + esc(r.node_id) + " " + esc(T(r.node_ar, r.node_en)) + "</a>" : (r.awarding_authority_code ? esc(r.awarding_authority_code) : "—")) + "</td><td>" + L(MATCH, r.match) + "</td></tr>";
        }
        h += '</table></div><div class="tx-bar">' + (j.page > 1 ? '<button type="button" data-pg="-1">' + T("السابق", "Previous") + "</button>" : "") + (j.page * j.per < j.total ? '<button type="button" data-pg="1">' + T("التالي", "Next") + "</button>" : "") + "</div>";
        out.innerHTML = h;
      });
    };
    document.getElementById("txP").onchange = document.getElementById("txMt").onchange = function () { st.page = 1; run(); };
    var tm = 0; document.getElementById("txLq").oninput = function () { clearTimeout(tm); tm = setTimeout(function () { st.page = 1; run(); }, 300); };
    st.run = run; run();
  }
  function review() {
    get("/review", function (e, j) {
      if (e) { inner(err(e)); return; }
      var CAT = {}, i, r, s;
      for (i = 0; i < j.categories.length; i++) CAT[j.categories[i].code] = [j.categories[i].name_ar, j.categories[i].name_en];
      var h = '<p class="tx-m">' + T("اقتراحات تصنيف لكل طلب على حدة، لا تُعرض كتصنيف مؤكد قبل مراجعة الفريق.", "Per-record proposals; never shown as a confirmed class before the team reviews them.") + '</p><div class="tx-tw"><table class="tx-tb"><tr><th>' + T("الطلب", "Request") + "</th><th>" + T("القطاع المقترح", "Proposed node") + "</th><th>" + T("الحالة", "Status") + "</th><th>" + T("مصدر الشراء", "Procurement source") + "</th><th>" + T("الدليل", "Evidence") + "</th></tr>";
      for (i = 0; i < j.rows.length; i++) {
        r = j.rows[i]; s = STATUS[r.status] || [r.status, r.status, ""];
        h += "<tr><td>" + esc(r.entity_id) + "<br>" + esc(r.title) + "</td><td>" + (r.proposed_node_id ? '<a data-id="' + esc(r.proposed_node_id) + '">' + esc(r.proposed_node_id) + " " + esc(r.node_ar || "") + "</a>" : "—") + (r.related_ids ? '<br><span class="tx-m">+ ' + esc(r.related_ids) + "</span>" : "") +
          '</td><td><span class="tx-k ' + s[2] + '">' + esc(T(s[0], s[1])) + "</span>" + (r.confidence ? '<br><span class="tx-m">' + esc(r.confidence) + "</span>" : "") + '</td><td><span class="tx-k' + (r.source_category === "UNVERIFIED" ? " w" : "") + '">' + esc(CAT[r.source_category] ? T(CAT[r.source_category][0], CAT[r.source_category][1]) : r.source_category === "UNVERIFIED" ? T("ملكية المشتري غير موثقة", "Buyer ownership unverified") : r.source_category) + "</span>" + (r.source_status === "management_decision" ? '<br><span class="tx-k ok">' + T("قرار الإدارة", "Management decision") + "</span>" : "") + "</td><td>" + esc(r.evidence) + "</td></tr>";
      }
      inner(h + "</table></div>");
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
