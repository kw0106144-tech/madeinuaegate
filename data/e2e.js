/* e2e.html: the end-to-end staging test report (ES5, no dependencies). Reads GET /api/e2e/report and writes nothing.
   The key comes from the address after # (#k=…&run=…), so it never reaches a server log; an admin session (mig-tok) works too.
   Every value is escaped. Each stage is its own section (#st-2 … #st-8) so it can be read, linked and pictured alone. */
(function () {
  "use strict";
  var box = document.getElementById("eeBox");
  if (!box) return;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var K = function (cls, t) { return '<span class="ee-k ' + cls + '">' + esc(t) + "</span>"; };
  var ID = function (s) { return '<code class="ee-id">' + esc(s) + "</code>"; };
  var OK = function (p) { return p ? K("ok", "نجح") : K("x", "فشل"); };
  var hp = {}; (function () { var h = String(window.location.hash || "").replace(/^#/, "").split("&"); for (var i = 0; i < h.length; i++) { var kv = h[i].split("="); if (kv[0]) hp[kv[0]] = decodeURIComponent(kv.slice(1).join("=") || ""); } })();
  var FIELD = { buyer_identity: "هوية المشتري", buyer_ownership: "ملكية المشتري", product: "المنتج", quantity: "الكمية", specifications: "المواصفات", delivery_location: "مكان التسليم",
    required_delivery_date: "تاريخ التسليم المطلوب", submission_deadline: "آخر موعد للعروض", original_source: "المصدر الأصلي", attachments: "المرفقات", budget: "الميزانية", delivery_terms: "شروط التسليم" };
  var STATE = { FOUND: ["موجود", "ok"], MISSING: ["ناقص", "x"], UNCERTAIN: ["غير مؤكد", "w"] };
  var GRP = { REGISTERED_MEMBER: "أعضاء مسجلون في المنصة", EXTERNAL_POTENTIAL_SUPPLIER: "موردون محتملون من مصادر عامة (ليسوا أعضاء)", UNVERIFIED_SUPPLIER: "موردون غير متحقق منهم (قوائم الموقع القديم)" };
  var VERD = { MATCH: ["مطابق", "ok"], PARTIAL_MATCH: ["مطابقة جزئية", "w"], NO_MATCH: ["غير مطابق", "x"], POTENTIAL_UNVERIFIED: ["محتمل، غير متحقق", "b"] };
  var CRIT = { product: "المنتج", specs: "المواصفات", capacity: "الطاقة", certs: "الشهادات", geo: "الموقع", delivery: "مدة التوريد" };
  var PLAN = { basic: "الأساسية", profile: "الملف التعريفي", premium: "المميزة" };
  var COUNT = { members: "الأعضاء الحقيقيون", inquiries: "الطلبات الحقيقية", rfq_routes: "دعوات حقيقية", rfq_quotes: "عروض حقيقية", purchase_orders: "أوامر شراء حقيقية", member_profiles: "ملفات أعضاء حقيقية",
    tax_nodes: "بنود التصنيف", tax_names: "أسماء البنود", "tax_assignments (non-member)": "ربط التصنيف (غير الأعضاء)", tax_changelog: "سجل تغييرات التصنيف", rfq_classification: "تصنيفات الطلبات الـ36", "tax_assignment_review (approved)": "اعتمادات تصنيف" };

  function tbl(head, rows) {
    var h = '<div class="ee-tw"><table class="ee-t"><thead><tr>';
    for (var i = 0; i < head.length; i++) h += "<th>" + esc(head[i]) + "</th>";
    h += "</tr></thead><tbody>";
    for (var r = 0; r < rows.length; r++) { h += "<tr>"; for (var c = 0; c < rows[r].length; c++) h += "<td>" + rows[r][c] + "</td>"; h += "</tr>"; }
    return h + "</tbody></table></div>";
  }
  function checks(s) {
    var rows = [];
    for (var i = 0; i < s.checks.length; i++) { var c = s.checks[i]; rows.push([esc(c.ar), OK(c.pass), esc(c.actual), esc(c.expected)]); }
    return "<h3>نقاط الفحص</h3>" + tbl(["الفحص", "النتيجة", "الفعلي", "المتوقع"], rows);
  }
  function head(s) {
    var pc = 0; for (var i = 0; i < s.checks.length; i++) if (s.checks[i].pass) pc++;
    return '<section class="ee-s" id="st-' + s.n + '"><h2>' + esc("المرحلة " + s.n + ": " + s.ar) + " " + OK(s.pass) + " " + K("", pc + " من " + s.checks.length + " فحص") + " " + K("", (s.ms || 0) + " ms") + "</h2>";
  }
  function st3(s) {
    var rows = [], x = s.extract || [];
    for (var i = 0; i < x.length; i++) { var st = STATE[x[i].state] || [x[i].state, ""]; rows.push([esc(FIELD[x[i].field] || x[i].field), esc(x[i].value || "—"), K(st[1], st[0]), esc(x[i].source), esc(x[i].note)]); }
    return (s.ids ? '<p class="ee-m">رقم الطلب التجريبي ' + ID(s.ids.ref) + " ومشتريه " + ID(s.ids.buyer) + "</p>" : "") + "<h3>البيانات المستخرجة من الطلب</h3>" + tbl(["الحقل", "القيمة", "الحالة", "المصدر", "ملاحظة"], rows);
  }
  function st4(s) {
    var r = s.result || {}, h = "<h3>نتيجة التصنيف</h3>";
    h += '<div class="ee-g"><div class="ee-c"><b>' + esc(r.primary || "—") + "</b><span>القطاع الأساسي</span></div><div class=\"ee-c\"><b>" + esc(r.score) + "/100</b><span>درجة الثقة: " + esc(r.band_ar || r.band) + '</span></div><div class="ee-c"><b>' + esc((r.related || []).length) + '</b><span>قطاعات مرتبطة</span></div><div class="ee-c"><b style="font-size:.9rem">مقترح</b><span>بانتظار المراجعة البشرية</span></div></div>';
    h += '<p class="ee-m">' + esc(r.reason) + "</p>";
    var ap = r.application;
    if (ap && ap.stated) { var as = []; for (var a = 0; a < (ap.sectors || []).length; a++) as.push(ap.sectors[a].id + " (" + ap.sectors[a].term + ")"); h += '<p class="ee-m">الاستخدام ومكان التوريد كما في الطلب: «' + esc(ap.text) + "»" + (as.length ? "، ويشير إلى " + esc(as.join("، ")) + " كمجال استخدام فقط، لا كقطاع للمنتج" : "") + ".</p>"; }
    var cr = [], c = r.criteria || [];
    for (var i = 0; i < c.length; i++) cr.push([ID(c[i].code), esc(c[i].ar), c[i].met ? K("ok", "+" + c[i].points) : K("", "0 من " + c[i].points), esc(c[i].evidence || "—")]);
    h += "<h3>المعايير الثابتة ودليل كل معيار</h3>" + tbl(["المعيار", "الوصف", "النقاط", "الدليل من النص"], cr);
    if (s.vague) h += "<h3>اختبار العنوان المبهم</h3><p class=\"ee-m\">«" + esc(s.vague.title) + "» ← " + K("w", s.vague.decision) + " " + esc(s.vague.score) + "/100. " + esc(s.vague.reason) + "</p>";
    return h;
  }
  function st5(s) {
    var m = s.matches || [], order = ["REGISTERED_MEMBER", "EXTERNAL_POTENTIAL_SUPPLIER", "UNVERIFIED_SUPPLIER"], h = "";
    h += '<p class="ee-m">في الدليل العام ' + esc(s.external_total) + " مورداً محتملاً و" + esc(s.unverified_total) + " من قوائم الموقع القديم تذكر المنتج؛ تظهر أعلاها هنا. لا يُدعى إلا الأعضاء المسجلون المطابقون.</p>";
    for (var g = 0; g < order.length; g++) {
      var items = []; for (var i = 0; i < m.length; i++) if (m[i].grp === order[g]) items.push(m[i]);
      if (!items.length) continue;
      h += "<h3>" + esc(GRP[order[g]]) + " (" + items.length + ")</h3><ul class=\"ee-ml\">";
      for (var j = 0; j < items.length; j++) {
        var it = items[j], v = VERD[it.verdict] || [it.verdict, ""];
        h += "<li><b>" + esc(it.name) + "</b> " + K(v[1], v[0]) + (it.plan ? " " + K("", "باقة " + (PLAN[it.plan] || it.plan)) : "") + " " + (it.invited ? K("ok", it.invitation || "دُعي (محاكاة)") : K("", it.synthetic === 0 && order[g] === "REGISTERED_MEMBER" ? "عضو حقيقي: لم يُدعَ في الاختبار" : "لم يُدعَ"));
        var rs = it.reasons || [];
        if (rs.length) { h += '<ul class="ee-rs">'; for (var k = 0; k < rs.length; k++) { var r = rs[k]; h += "<li>" + (r.c ? esc(CRIT[r.c] || r.c) + ": " : "") + (r.ok === false ? "✗ " : r.ok ? "✓ " : "") + esc(r.ar || r) + "</li>"; } h += "</ul>"; }
        h += "</li>";
      }
      h += "</ul>";
    }
    return h;
  }
  function st6(s) {
    var h = "", f = s.member_view_full, t = s.member_view_teaser;
    if (f) h += "<h3>ما يراه عضو الباقة الأساسية (دعوة كاملة)</h3>" + tbl(["الطلب", "المنتج", "الكمية", "المدينة", "آخر موعد"], [[ID(f.ref), esc(f.product), esc(f.quantity), esc(f.city), esc(f.deadline)]]);
    if (t) h += "<h3>ما يراه عضو باقة الملف التعريفي (ملخص مقفل)</h3>" + tbl(["الطلب", "العنوان المختصر", "الإمارة", "مقفل", "للاطلاع الكامل"], [[ID(t.ref), esc(t.title), esc(t.emirate), t.locked ? K("w", "نعم") : K("", "لا"), esc(t.register)]]);
    var rows = [], c = s.comparison || [];
    for (var i = 0; i < c.length; i++) rows.push([esc(c[i].key), esc(c[i].supplier), "<b>" + esc(c[i].price + " " + c[i].currency) + "</b> للمتر", esc(c[i].moq), esc(c[i].lead_time), esc(c[i].validity), esc((VERD[c[i].match] || [c[i].match])[0])]);
    if (rows.length) h += "<h3>مقارنة عروض الأسعار كما يراها المشتري</h3>" + tbl(["", "المورد", "السعر", "أقل كمية", "مدة التوريد", "صالح حتى", "المطابقة"], rows);
    var b = s.buyer_view;
    if (b) h += '<p class="ee-m">قرار المشتري التجريبي: قبول عرض ' + esc(b.accepted) + " ورفض عرض " + esc(b.declined) + "، وحالة الطلب الآن " + K("ok", b.status) + " برقم أمر شراء " + ID(b.po_no) + ".</p>";
    return h;
  }
  function st7(s) {
    var rows = [], p = s.permissions || [];
    for (var i = 0; i < p.length; i++) rows.push([esc(p[i].n), esc(p[i].actor), esc(p[i].action), esc(p[i].expected), esc(p[i].actual), OK(p[i].pass)]);
    return "<h3>من يرى ماذا، ومن يغيّر ماذا</h3>" + tbl(["#", "المستخدم", "المحاولة", "المتوقع", "الفعلي", "النتيجة"], rows);
  }
  function st8(s, j) {
    var rows = [], b = j.before || {}, a = j.after || {};
    for (var k in b) if (Object.prototype.hasOwnProperty.call(b, k)) rows.push([esc(COUNT[k] || k), esc(b[k]), esc(a[k]), b[k] === a[k] ? K("ok", "لم يتغير") : K("x", "تغيّر")]);
    return "<h3>البيانات القائمة قبل الاختبار وبعده</h3>" + tbl(["الجدول", "قبل", "بعد", ""], rows);
  }
  function render(j) {
    var h = '<section class="ee-s" id="st-0"><h2>النتيجة العامة ' + OK(j.pass) + " " + K(j.status === "cleaned" ? "w" : "", j.status === "cleaned" ? "حُذفت بياناته التجريبية" : "بياناته التجريبية موجودة للمعاينة") + "</h2>";
    h += '<p class="ee-m">رقم الاختبار ' + ID(j.run) + "، بدأ " + ID(j.started_at) + " وانتهى " + ID(j.finished_at) + ".</p>";
    var fr = [], F = (j.ids && j.ids.factories) || {};
    for (var k in F) if (Object.prototype.hasOwnProperty.call(F, k)) fr.push([esc(k), ID(F[k].member_id), esc(PLAN[F[k].plan] || F[k].plan)]);
    h += tbl(["المصنع التجريبي", "رقم العضو", "الباقة"], fr);
    h += '<p class="ee-m">المشتري ' + ID(j.ids && j.ids.buyer) + " والطلب " + ID(j.ids && j.ids.rfq) + ". " + esc(j.note) + "</p>";
    h += '<nav class="ee-nav">'; for (var n = 0; n < (j.stages || []).length; n++) h += '<a href="#st-' + j.stages[n].n + '" onclick="document.getElementById(\'st-' + j.stages[n].n + '\').scrollIntoView();return false;">' + esc("المرحلة " + j.stages[n].n) + " " + (j.stages[n].pass ? "✓" : "✗") + "</a>"; h += "</nav></section>";
    var X = { 3: st3, 4: st4, 5: st5, 6: st6, 7: st7, 8: st8 };
    for (var i = 0; i < (j.stages || []).length; i++) { var s = j.stages[i]; h += head(s) + (X[s.n] ? X[s.n](s, j) : "") + checks(s) + "</section>"; }
    box.innerHTML = h;
    try { document.documentElement.setAttribute("data-e2e", "ready"); } catch (e) { /* ignore */ }
  }
  var x = new XMLHttpRequest();
  x.open("GET", "/api/e2e/report" + (hp.run ? "?run=" + encodeURIComponent(hp.run) : ""), true);
  if (hp.k) x.setRequestHeader("X-E2E-Key", hp.k);
  else { var tok = ""; try { tok = window.localStorage.getItem("mig-tok") || ""; } catch (e2) { tok = ""; } if (tok) x.setRequestHeader("Authorization", "Bearer " + tok); }
  x.onreadystatechange = function () {
    if (x.readyState !== 4) return;
    var j = null; try { j = JSON.parse(x.responseText); } catch (e) { j = null; }
    if (x.status === 200 && j) render(j);
    else box.innerHTML = '<p class="ee-er">' + esc(x.status === 401 || x.status === 403 ? "هذه الصفحة للإدارة فقط على بيئة التجربة." : x.status === 404 ? ((j && j.code === "no_run") ? "لا يوجد اختبار بعد." : "هذه الصفحة متاحة على بيئة التجربة فقط.") : "تعذر التحميل") + "</p>";
  };
  x.send();
})();
