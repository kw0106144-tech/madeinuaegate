/* intel.html — the Industrial Intelligence Center (ES5, no dependencies). Two views, both decided on the server:
   - a visitor (or a member whose plan does not include the center) sees GET /api/intel/public (functions/_lib/intel-public.js):
     government tenders in full country by country, the other sections by name only; every details button goes to the plans
     (owner 2026-12-12);
   - a member whose plan includes the center sees GET /api/intel/opps (functions/_lib/intel-opps.js) for the plan's countries.
   Every value is escaped; no source address is ever in an answer. Arabic and English labels follow the page language. */
(function () {
  "use strict";
  var box = document.getElementById("itBox");
  if (!box || !window.MIGAPI) return;
  var EN = function () { return (document.documentElement.getAttribute("lang") || "").indexOf("en") === 0; };
  var T = function (ar, en) { return EN() ? en : ar; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var KIND = { "gov-tender": ["مناقصة حكومية", "Government tender"], "semi-gov-tender": ["مناقصة شبه حكومية", "Semi-government tender"],
    "private-rfq": ["طلب سعر", "RFQ"], "supply": ["طلب توريد", "Supply request"], "project": ["مشروع", "Project"], "award": ["ترسية", "Award"], "intl": ["مناقصة دولية", "International tender"], "news": ["خبر مشتريات", "Procurement news"] };
  var SUPPLY = { confirmed: ["توريد مؤكد", "Confirmed supply"], potential: ["توريد محتمل (تقديري)", "Potential supply (estimate)"], verified: ["توريد تم التحقق منه", "Verified supply"] };
  var STATUS = { open: ["مفتوحة", "Open", "ok"], closing_soon: ["تغلق قريباً", "Closing soon", "w"], closed: ["مغلقة", "Closed", "x"],
    no_deadline: ["بدون موعد منشور", "No published deadline", ""], awarded: ["تمت الترسية", "Awarded", ""], cancelled: ["ملغاة", "Cancelled", "x"] };
  var VERIFY = { "new": ["جديدة، لم تُراجع مع المصدر بعد", "New, not yet checked with the source", ""], checking: ["قيد التحقق", "Under verification", "w"], verified: ["تم التحقق", "Verified", "ok"] };
  var L = function (m, k) { var v = m[k]; return v ? T(v[0], v[1]) : esc(k); };
  var st = { region: "", country: "", kind: "", status: "", q: "", page: 1 }, meta = null, tm = 0;


  /* ---------- the visitor's view (GET /api/intel/public) ---------- */
  var ps = { section: "gov", region: "", country: "", status: "", q: "", page: 1 }, ptm = 0, pnote = "";
  function money(v, c) { return v != null ? Number(v).toLocaleString() + (c ? " " + c : "") : ""; }
  function pcard(o) {
    var s = STATUS[o.status] || ["", "", ""], v = VERIFY[o.verify] || VERIFY["new"];
    var b = '<div class="it-b"><span class="it-k">' + esc(T(o.country_ar || o.country_en, o.country_en)) + '</span><span class="it-k ' + s[2] + '">' + esc(L(STATUS, o.status)) + '</span><span class="it-k ' + v[2] + '">' + esc(L(VERIFY, o.verify)) + "</span></div>";
    var f = "";
    if (o.section === "gov" || o.section === "semi") {
      f = '<dl class="it-f">' + row(o.section === "gov" ? T("الجهة", "Entity") : T("الشركة", "Company"), T(o.entity_ar || o.entity_en, o.entity_en || o.entity_ar))
        + row(T("المبلغ", "Amount"), money(o.value, o.currency)) + row(T("تاريخ الطرح", "Offered on"), o.published)
        + (o.section === "gov" ? row(T("آخر موعد", "Closing date"), o.closing) : "") + "</dl>";
    } else if (o.section === "projects" && o.supply_level) {
      f = '<dl class="it-f">' + row(T("مرحلة التوريد", "Supply stage"), L(SUPPLY, o.supply_level)) + "</dl>";
    }
    var lockTxt = o.section === "gov" ? T("بيانات إضافية للأعضاء — سجّل واختر باقتك", "More details for members — register and pick a plan")
      : T("التفاصيل للأعضاء — سجّل واختر باقتك", "Details are for members — register and pick a plan");
    return '<article class="it-c"><h3>' + esc(T(o.title_ar || o.title_en, o.title_en || o.title_ar)) + "</h3>" + b + f
      + (o.credit ? "<small>" + esc(T("المصدر: ", "Source: ") + o.credit) + "</small>" : "")
      + '<p><a class="btn" href="register.html#plans">' + esc(lockTxt) + "</a></p></article>";
  }
  function pdraw(j) {
    var pages = Math.max(1, Math.ceil((j.total || 0) / (j.per || 25)));
    if (!document.getElementById("itPRes")) {
      var tabs = (j.sections || []).map(function (x) { return '<button type="button" class="btn it-tab" data-sec="' + esc(x.key) + '">' + esc(T(x.name_ar, x.name_en)) + "</button>"; }).join("");
      var r = (j.regions || []).map(function (x) { return [x.key, T(x.name_ar, x.name_en)]; });
      var s = Object.keys(STATUS).map(function (x) { return [x, L(STATUS, x)]; });
      box.innerHTML = (pnote ? '<p class="it-m">' + esc(pnote) + "</p>" : "")
        + '<p class="it-m">' + esc(T("هذه نظرة عامة للزوار. الأعضاء يرون التفاصيل الكاملة حسب باقتهم.", "This is the visitors' overview. Members see the full details their plan includes.")) + ' <button type="button" class="btn" id="itIn">' + esc(T("دخول الأعضاء", "Members sign in")) + "</button></p>"
        + '<div class="it-b" role="tablist">' + tabs + "</div>"
        + '<div class="it-bar"><input type="search" id="itPQ" value="' + esc(ps.q) + '" placeholder="' + esc(T("ابحث بالاسم…", "Search by name…")) + '" aria-label="' + esc(T("بحث", "Search")) + '">'
        + '<select id="itPR" aria-label="' + esc(T("المنطقة", "Region")) + '">' + opts(r, ps.region, T("كل المناطق", "All regions")) + "</select>"
        + '<select id="itPC" aria-label="' + esc(T("الدولة", "Country")) + '"></select>'
        + '<select id="itPS" aria-label="' + esc(T("الحالة", "Status")) + '">' + opts(s, ps.status, T("كل الحالات", "All statuses")) + "</select></div>"
        + '<div id="itPRes"></div>';
      document.getElementById("itIn").onclick = function () { MIGAPI.open({ why: T("مركز المعلومات الصناعية للأعضاء", "The intelligence center is for members") }).then(load, function () {}); };
      var tb = box.querySelectorAll(".it-tab");
      for (var i = 0; i < tb.length; i++) tb[i].onclick = function () { ps.section = this.getAttribute("data-sec"); ps.country = ""; ps.page = 1; pload(); };
      var on = function (id, k) { var e = document.getElementById(id); if (e) e.onchange = function () { ps[k] = e.value; ps.page = 1; if (k === "region") ps.country = ""; pload(); }; };
      on("itPR", "region"); on("itPC", "country"); on("itPS", "status");
      var q = document.getElementById("itPQ"); if (q) q.oninput = function () { clearTimeout(ptm); ptm = setTimeout(function () { ps.q = q.value; ps.page = 1; pload(); }, 400); };
    }
    var tb2 = box.querySelectorAll(".it-tab");
    for (var k = 0; k < tb2.length; k++) tb2[k].setAttribute("aria-selected", tb2[k].getAttribute("data-sec") === j.section ? "true" : "false");
    var c = (j.by_country || []).map(function (x) { return [x.code, T(x.name_ar || x.name_en, x.name_en) + " (" + x.n + ")"]; });
    document.getElementById("itPC").innerHTML = opts(c, ps.country, T("كل الدول", "All countries"));
    var list = (j.items || []).length ? '<div class="it-l">' + j.items.map(pcard).join("") + "</div>"
      : '<p class="it-m">' + esc(T("لا توجد عناصر منشورة في هذا القسم حالياً.", "Nothing is published in this section yet.")) + "</p>";
    var pg = pages > 1 ? '<div class="it-pg"><button type="button" class="btn" id="itPP"' + (ps.page <= 1 ? " disabled" : "") + ">" + esc(T("السابق", "Previous")) + "</button><span class=\"it-m\">" + ps.page + " / " + pages + '</span><button type="button" class="btn" id="itPN"' + (ps.page >= pages ? " disabled" : "") + ">" + esc(T("التالي", "Next")) + "</button></div>" : "";
    document.getElementById("itPRes").innerHTML = '<p class="it-m">' + esc(T("النتائج: ", "Results: ") + (j.total || 0)) + "</p>" + list + pg;
    var p = document.getElementById("itPP"), n = document.getElementById("itPN");
    if (p) p.onclick = function () { ps.page--; pload(); }; if (n) n.onclick = function () { ps.page++; pload(); };
  }
  function pload() {
    var qs = [];
    for (var k in ps) if (ps[k] && Object.prototype.hasOwnProperty.call(ps, k)) qs.push(k + "=" + encodeURIComponent(ps[k]));
    MIGAPI.request("/intel/public" + (qs.length ? "?" + qs.join("&") : ""), { auth: false }).then(pdraw, function (e) {
      box.innerHTML = '<p class="it-er">' + esc(MIGAPI.errText ? MIGAPI.errText(e) : T("تعذّر التحميل.", "Could not load.")) + "</p>";
    });
  }

  function signin(why) {
    box.innerHTML = '<p class="it-m">' + esc(why) + '</p><p><button type="button" class="btn" id="itIn">' + esc(T("الدخول", "Sign in")) + "</button></p>";
    document.getElementById("itIn").onclick = function () { MIGAPI.open({ why: T("مركز المعلومات الصناعية للأعضاء", "The intelligence center is for members") }).then(load, function () {}); };
  }
  function fail(e) {
    var c = e && e.code;
    if (c === "unauthorized") { pnote = ""; return pload(); }
    if (c === "plan" || c === "plan_expired") {
      pnote = c === "plan_expired" ? T("انتهى اشتراكك. جدّد باقتك لترى التفاصيل.", "Your plan has ended. Renew it to see the details.") : T("باقتك الحالية لا تشمل تفاصيل المركز.", "Your current plan does not include the center's details.");
      return pload();
    }
    box.innerHTML = '<p class="it-er">' + esc(MIGAPI.errText ? MIGAPI.errText(e) : T("تعذّر التحميل.", "Could not load.")) + "</p>";
  }
  function opts(list, val, all) {
    return '<option value="">' + esc(all) + "</option>" + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === val ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("");
  }
  function bar() {
    var r = (meta.regions || []).map(function (x) { return [x.key, T(x.name_ar, x.name_en)]; });
    var c = (meta.countries || []).map(function (x) { return [x.code, T(x.name_ar || x.name_en, x.name_en)]; });
    var k = Object.keys(KIND).map(function (x) { return [x, L(KIND, x)]; });
    var s = Object.keys(STATUS).map(function (x) { return [x, L(STATUS, x)]; });
    return '<div class="it-bar"><input type="search" id="itQ" value="' + esc(st.q) + '" placeholder="' + esc(T("ابحث بالعنوان أو الجهة…", "Search by title or entity…")) + '" aria-label="' + esc(T("بحث", "Search")) + '">'
      + '<select id="itR" aria-label="' + esc(T("المنطقة", "Region")) + '">' + opts(r, st.region, T("كل المناطق", "All regions")) + "</select>"
      + '<select id="itC" aria-label="' + esc(T("الدولة", "Country")) + '">' + opts(c, st.country, T("كل الدول", "All countries")) + "</select>"
      + '<select id="itK" aria-label="' + esc(T("النوع", "Type")) + '">' + opts(k, st.kind, T("كل الأنواع", "All types")) + "</select>"
      + '<select id="itS" aria-label="' + esc(T("الحالة", "Status")) + '">' + opts(s, st.status, T("كل الحالات", "All statuses")) + "</select></div>";
  }
  function row(k, v) { return v ? "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>" : ""; }
  function card(o) {
    var s = STATUS[o.status] || ["", "", ""], v = VERIFY[o.verify] || VERIFY["new"];
    var est = o.certainty === "estimated";
    var b = '<div class="it-b"><span class="it-k">' + esc(L(KIND, o.kind)) + '</span><span class="it-k ' + s[2] + '">' + esc(L(STATUS, o.status)) + '</span>'
      + '<span class="it-k ' + (est ? "w" : "ok") + '">' + esc(est ? T("تقديري", "Estimated") + (o.confidence ? " " + o.confidence + "%" : "") : T("مؤكد من المصدر", "Confirmed by source")) + "</span>"
      + '<span class="it-k ' + v[2] + '">' + esc(L(VERIFY, o.verify)) + "</span></div>";
    var place = [T(o.country_ar || o.country_en, o.country_en), o.city].filter(Boolean).join(" · ");
    var qty = [o.quantity, o.unit].filter(Boolean).join(" ");
    var val = o.value != null ? o.value.toLocaleString() + (o.currency ? " " + o.currency : "") : "";
    var f = '<dl class="it-f">' + row(T("الجهة", "Entity"), T(o.entity_ar || o.entity_en, o.entity_en || o.entity_ar)) + row(T("المكان", "Place"), place)
      + row(T("المرجع", "Reference"), o.ref) + row(T("المنتج", "Product"), T(o.product_ar || o.product_en, o.product_en || o.product_ar))
      + row(T("المواصفات", "Specifications"), T(o.specs_ar || o.specs_en, o.specs_en || o.specs_ar)) + row(T("الكمية", "Quantity"), qty)
      + row(T("التسليم", "Delivery"), T(o.delivery_ar || o.delivery_en, o.delivery_en || o.delivery_ar)) + row(T("القيمة", "Value"), val)
      + row(T("النشر", "Published"), o.published) + row(T("آخر موعد", "Deadline"), o.closing)
      + row(T("تاريخ الجمع", "Collected"), o.collected_on) + row(T("آخر تحقق", "Last checked"), o.verified_on);
    if (o.contact) f += row(T("التواصل الرسمي", "Official contact"), [o.contact.name, o.contact.email, o.contact.phone].filter(Boolean).join(" · "));
    f += "</dl>";
    if (o.credit) f += "<small>" + esc(T("المصدر: ", "Source: ") + o.credit) + "</small>";
    var note = est ? '<small>' + esc(T("هذا تقدير وليس أمر شراء فعلي.", "This is an estimate, not an actual purchase order.")) + "</small>" : "";
    return '<article class="it-c"><h3>' + esc(T(o.title_ar || o.title_en, o.title_en || o.title_ar)) + "</h3>" + b + (T(o.summary_ar, o.summary_en) ? "<p class=\"it-m\">" + esc(T(o.summary_ar || o.summary_en, o.summary_en || o.summary_ar)) + "</p>" : "") + f + note + "</article>";
  }
  function draw(j) {
    meta = j;
    var pages = Math.max(1, Math.ceil((j.total || 0) / (j.per || 25)));
    var list = (j.items || []).length ? '<div class="it-l">' + j.items.map(card).join("") + "</div>"
      : '<p class="it-m">' + esc(T("لا توجد فرص منشورة حالياً في الدول التي تشملها باقتك. ننشر الفرص بعد مراجعتها مع مصادرها الرسمية.", "No opportunities are published yet in the countries your plan includes. We publish them after checking them with their official sources.")) + "</p>";
    var pg = pages > 1 ? '<div class="it-pg"><button type="button" class="btn" id="itP"' + (st.page <= 1 ? " disabled" : "") + ">" + esc(T("السابق", "Previous")) + "</button><span class=\"it-m\">" + st.page + " / " + pages + '</span><button type="button" class="btn" id="itN"' + (st.page >= pages ? " disabled" : "") + ">" + esc(T("التالي", "Next")) + "</button></div>" : "";
    /* the filters are drawn once, so typing in the search box keeps its focus; only the results are redrawn */
    if (!document.getElementById("itRes")) {
      box.innerHTML = bar() + '<div id="itRes"></div>';
      var on = function (id, k) { var e = document.getElementById(id); if (e) e.onchange = function () { st[k] = e.value; st.page = 1; load(); }; };
      on("itR", "region"); on("itC", "country"); on("itK", "kind"); on("itS", "status");
      var q = document.getElementById("itQ"); if (q) q.oninput = function () { clearTimeout(tm); tm = setTimeout(function () { st.q = q.value; st.page = 1; load(); }, 400); };
    }
    document.getElementById("itRes").innerHTML = '<p class="it-m">' + esc(T("النتائج: ", "Results: ") + (j.total || 0)) + "</p>" + list + pg;
    var p = document.getElementById("itP"), n = document.getElementById("itN");
    if (p) p.onclick = function () { st.page--; load(); }; if (n) n.onclick = function () { st.page++; load(); };
  }
  function load() {
    if (!MIGAPI.token()) return pload();
    var qs = [];
    for (var k in st) if (st[k] && Object.prototype.hasOwnProperty.call(st, k)) qs.push(k + "=" + encodeURIComponent(st[k]));
    MIGAPI.request("/intel/opps" + (qs.length ? "?" + qs.join("&") : "")).then(draw, fail);
  }
  load();
})();
