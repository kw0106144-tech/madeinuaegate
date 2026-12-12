/* intel-center.html — «مركز معلومات الأعمال والمشتريات», the Business & Procurement Intelligence Center (ES5, no dependencies).
   Everything is decided on the server (functions/_lib/intel-center.js): a visitor sees the counts of GET /api/intel/center/public;
   a member sees the seven sections his plan opens; an admin also sees the management tab (dashboard, review, outreach, requests).
   Every value is escaped. Labels follow the page language. Nothing here sends anything to a buyer. */
(function () {
  "use strict";
  var box = document.getElementById("icBox");
  if (!box || !window.MIGAPI) return;
  var EN = function () { return (document.documentElement.getAttribute("lang") || "").indexOf("en") === 0; };
  var T = function (ar, en) { return EN() ? en : ar; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var N = function (o) { return o ? T(o.ar || o.en, o.en || o.ar) : ""; };
  var SECTIONS = [
    ["buyers", "دليل المشترين", "Buyers directory"], ["rfqs", "طلبات الشراء", "RFQs & purchase requests"], ["projects", "المشروعات", "Projects"],
    ["supply", "فرص التوريد", "Supply opportunities"], ["portals", "بوابات تسجيل الموردين", "Supplier registration"], ["platforms", "منصات المشتريات", "Procurement platforms"],
    ["connections", "طلبات التواصل", "Connections"]
  ];
  var STAGE = { announced: ["معلن", "Announced"], design: ["تصميم", "Design"], tender: ["طرح", "Tender"], awarded: ["تمت الترسية", "Awarded"], construction: ["تحت الإنشاء", "Under construction"], completed: ["مكتمل", "Completed"] };
  var ACCESS = { yes_stated: ["تقبل موردين جدد (منشور)", "Accepts new suppliers (stated)"], invitation_only: ["بالدعوة فقط", "By invitation only"], not_stated: ["غير مذكور", "Not stated"], not_checked: ["لم يُفحص بعد", "Not checked yet"] };
  var CONN = { "new": ["جديد", "New"], under_review: ["قيد المراجعة", "Under review"], approved_to_contact: ["موافقة على التواصل", "Approved to contact"], forwarded: ["تم التحويل", "Forwarded"],
    buyer_replied: ["رد المشتري", "Buyer replied"], declined: ["مرفوض", "Declined"], closed: ["مغلق", "Closed"] };
  var OUT = { not_contacted: ["لم يتم التواصل", "Not contacted"], offer_ready: ["تم تجهيز العرض", "Offer ready"], contacted: ["تم التواصل", "Contacted"], replied: ["ردت الشركة", "Replied"],
    interested: ["مهتمة", "Interested"], negotiating: ["شراكة قيد التفاوض", "Negotiating"], partner: ["شريك معتمد", "Approved partner"] };
  var TONE = { verified_buyer: "ok", potential_buyer: "", active_rfq: "ok", closed_rfq: "x", project: "", supply: "w", registration: "", invitation: "w", ownership_review: "w" };
  var me = null, sec = "buyers", st = {}, tm = 0, asPlan = "";

  function L(m, k) { var v = m[k]; return v ? T(v[0], v[1]) : esc(k); }
  function row(k, v) { return v ? "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>" : ""; }
  function link(k, u) { return u ? "<dt>" + esc(k) + '</dt><dd><a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">' + esc(u.replace(/^https:\/\//, "").slice(0, 60)) + "</a></dd>" : ""; }
  function badge(l) { return '<span class="it-k ' + (TONE[l.key] || "") + '">' + esc(N(l)) + "</span>"; }
  function opts(list, val, all) {
    return '<option value="">' + esc(all) + "</option>" + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === val ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("");
  }
  function qs(o) { var a = []; for (var k in o) if (o[k] && Object.prototype.hasOwnProperty.call(o, k)) a.push(k + "=" + encodeURIComponent(o[k])); if (asPlan) a.push("as=" + asPlan); return a.length ? "?" + a.join("&") : ""; }
  function errBox(e) { return '<p class="it-er">' + esc(MIGAPI.errText ? MIGAPI.errText(e) : T("تعذّر التحميل.", "Could not load.")) + "</p>"; }

  /* ---------- the visitor's counts ---------- */
  function visitor(note) {
    MIGAPI.request("/intel/center/public", { auth: false }).then(function (j) {
      var c = j.counts || {};
      var tile = function (n, ar, en) { return '<div class="ic-t"><b>' + esc(n) + "</b><span>" + esc(T(ar, en)) + "</span></div>"; };
      box.innerHTML = (note ? '<p class="it-m">' + esc(note) + "</p>" : "")
        + '<div class="ic-ts">' + tile(c.buyers, "مشترٍ من القطاع الخاص", "private buyers") + tile(c.active_rfqs, "طلب شراء مفتوح ومؤكد", "open, checked RFQs") + tile(c.projects, "مشروع", "projects")
        + tile(c.supply_needs, "احتياج توريد محتمل", "potential supply needs") + tile(c.portals, "بوابة تسجيل موردين", "supplier portals") + tile(c.platforms, "منصة مشتريات", "procurement platforms") + "</div>"
        + '<div class="it-c"><h3>' + esc(T("المشترون حسب الدولة", "Buyers by country")) + '</h3><div class="it-b">' + (j.by_country || []).map(function (x) { return '<span class="it-k">' + esc(N(x)) + " " + esc(x.buyers) + "</span>"; }).join("") + "</div>"
        + '<h3>' + esc(T("حسب القطاع", "By sector")) + '</h3><div class="it-b">' + (j.by_sector || []).map(function (x) { return '<span class="it-k">' + esc(N(x)) + " " + esc(x.buyers) + "</span>"; }).join("") + "</div></div>"
        + '<p class="it-m">' + esc(T("التفاصيل للشركات والمصانع المسجلة. طلبات الشراء والتواصل مع المشترين للأعضاء المؤهلين.", "Details are for registered companies and factories. Purchase requests and buyer introductions are for qualified members.")) + "</p>"
        + '<p><button type="button" class="btn" id="icIn">' + esc(T("دخول الأعضاء", "Members sign in")) + '</button> <a class="btn" href="register.html#plans">' + esc(T("سجّل شركتك", "Register your company")) + "</a></p>"
        + '<p class="it-m"><small>' + esc(T("آخر تحديث: ", "Last update: ") + (j.updated || "")) + "</small></p>";
      document.getElementById("icIn").onclick = function () { MIGAPI.open({ why: T("مركز معلومات الأعمال والمشتريات للأعضاء", "The center is for members") }).then(start, function () {}); };
    }, function (e) { box.innerHTML = errBox(e); });
  }

  /* ---------- the frame: tabs, the staging preview, the results ---------- */
  function frame() {
    if (sec === "admin" && !me.tier.admin) { sec = "buyers"; st = {}; }
    var tabs = SECTIONS.map(function (s) { return '<button type="button" class="btn it-tab" data-s="' + s[0] + '">' + esc(T(s[1], s[2])) + "</button>"; }).join("")
      + (me.tier.admin ? '<button type="button" class="btn it-tab" data-s="admin">' + esc(T("الإدارة", "Management")) + "</button>" : "");
    var pv = me.staging && (me.tier.admin || me.tier.preview) ? '<label class="it-m">' + esc(T("نسخة تجريبية — اعرض كـ: ", "Staging — view as: ")) + '<select id="icAs">'
      + opts(["visitor", "profile", "basic", "premium", "partner", "strategic"].map(function (p) { return [p, p]; }), asPlan, T("الإدارة", "admin")) + "</select></label>" : "";
    box.innerHTML = pv + '<div class="it-b" role="tablist">' + tabs + '</div><div id="icBar"></div><div id="icRes" aria-live="polite"></div><div id="icDlg"></div>';
    var tb = box.querySelectorAll(".it-tab");
    for (var i = 0; i < tb.length; i++) tb[i].onclick = function () { sec = this.getAttribute("data-s"); st = {}; show(); };
    var a = document.getElementById("icAs"); if (a) a.onchange = function () { asPlan = a.value; start(); };
    show();
  }
  function show() {
    var tb = box.querySelectorAll(".it-tab");
    for (var i = 0; i < tb.length; i++) tb[i].setAttribute("aria-selected", tb[i].getAttribute("data-s") === sec ? "true" : "false");
    document.getElementById("icDlg").innerHTML = "";
    document.getElementById("icBar").innerHTML = bar();
    var inp = document.getElementById("icBar").querySelectorAll("select,input");
    for (var k = 0; k < inp.length; k++) (function (e) {
      if (e.type === "search") e.oninput = function () { clearTimeout(tm); tm = setTimeout(function () { st.q = e.value; st.page = 1; load(); }, 400); };
      else if (e.type === "checkbox") e.onchange = function () { st[e.name] = e.checked ? "1" : ""; st.page = 1; load(); };
      else e.onchange = function () { st[e.name] = e.value; st.page = 1; load(); };
    })(inp[k]);
    load();
  }
  function bar() {
    var L2 = me.lists, cs = L2.countries.map(function (c) { return [c.code, N(c)]; });
    var q = function (ph) { return '<input type="search" name="q" value="' + esc(st.q || "") + '" placeholder="' + esc(ph) + '" aria-label="' + esc(T("بحث", "Search")) + '">'; };
    var sel = function (name, list, all) { return '<select name="' + name + '" aria-label="' + esc(all) + '">' + opts(list, st[name] || "", all) + "</select>"; };
    var country = sel("country", cs, T("كل الدول", "All countries")), city = '<input type="text" name="city" placeholder="' + esc(T("المدينة", "City")) + '" value="' + esc(st.city || "") + '">';
    var fits = me.sectors && me.sectors.length ? '<label class="it-m"><input type="checkbox" name="fits"' + (st.fits ? " checked" : "") + "> " + esc(T("يناسب نشاطي", "Fits my activity")) + "</label>" : "";
    if (sec === "buyers") return '<div class="it-bar">' + q(T("اسم الشركة أو النشاط أو المنتج…", "Company, activity or product…")) + country + city
      + sel("sector", L2.buyer_sectors.map(function (s) { return [s.key, N(s)]; }), T("كل القطاعات", "All sectors"))
      + sel("supply", L2.supply_sectors.map(function (s) { return [s.key, N(s)]; }), T("ما يشتريه (تقديري)", "What it buys (estimate)"))
      + sel("status", [["verified", T("موثّق", "Verified")], ["potential", T("محتمل", "Potential")]], T("كل الحالات", "All statuses"))
      + sel("access", [["registration", T("له تسجيل موردين", "Has supplier registration")], ["contact", T("له تواصل مشتريات منشور", "Has published procurement contact")]], T("طريقة الوصول", "Access"))
      + '<input type="text" name="product" placeholder="' + esc(T("منتج", "Product")) + '" value="' + esc(st.product || "") + '">' + fits + "</div>";
    if (sec === "rfqs") return '<div class="it-bar">' + q(T("عنوان الطلب أو المشتري…", "Request or buyer…")) + country + sel("status", [["active", T("مفتوح ومؤكد", "Open, checked")], ["closed", T("مغلق", "Closed")]], T("كل الحالات", "All statuses")) + "</div>";
    if (sec === "projects") return '<div class="it-bar">' + q(T("المشروع أو المالك أو المقاول…", "Project, owner or contractor…")) + country + city
      + sel("stage", L2.stages.map(function (s) { return [s, L(STAGE, s)]; }), T("كل المراحل", "All stages")) + '<input type="text" name="type" placeholder="' + esc(T("نوع المشروع", "Project type")) + '" value="' + esc(st.type || "") + '"></div>';
    if (sec === "supply") return '<div class="it-bar">' + q(T("البند أو المشروع…", "Item or project…")) + country
      + sel("sector", L2.supply_sectors.map(function (s) { return [s.key, N(s)]; }), T("كل القطاعات", "All sectors"))
      + sel("basis", [["named", T("ذكره المصدر", "Named by the source")], ["estimate", T("تقديري", "Estimate")]], T("المصدر والتقدير", "Named and estimated")) + fits + "</div>";
    if (sec === "portals") return '<div class="it-bar">' + q(T("الشركة أو نظام المشتريات…", "Company or procurement system…")) + country + sel("sector", L2.buyer_sectors.map(function (s) { return [s.key, N(s)]; }), T("كل القطاعات", "All sectors")) + "</div>";
    if (sec === "platforms") return '<div class="it-bar">' + country + "</div>";
    if (sec === "admin") return '<div class="it-b"><button type="button" class="btn" data-a="dash">' + esc(T("لوحة المؤشرات", "Dashboard")) + '</button><button type="button" class="btn" data-a="review">' + esc(T("سجلات للمراجعة", "Records to review"))
      + '</button><button type="button" class="btn" data-a="outreach">' + esc(T("متابعة أفضل 50 شركة", "Top 50 outreach")) + '</button><button type="button" class="btn" data-a="conn">' + esc(T("طلبات التواصل", "Connection requests")) + "</button></div>";
    return "";
  }

  /* ---------- loading and drawing ---------- */
  function load() {
    var res = document.getElementById("icRes");
    res.innerHTML = '<p class="it-m">…</p>';
    if (sec === "admin") return admin(st.a || "dash");
    MIGAPI.request("/intel/center/" + sec + qs(st)).then(function (j) { draw(j); }, function (e) {
      if (e && (e.code === "plan" || e.code === "unauthorized")) res.innerHTML = '<p class="it-m">' + esc(e.error || "") + '</p><p><a class="btn" href="register.html#plans">' + esc(T("الباقات", "Plans")) + "</a></p>";
      else res.innerHTML = errBox(e);
    });
  }
  function pager(j) {
    var pages = Math.max(1, Math.ceil((j.total || 0) / (j.per || 25))), p = st.page || 1;
    if (pages <= 1) return "";
    return '<div class="it-pg"><button type="button" class="btn" data-pg="-1"' + (p <= 1 ? " disabled" : "") + ">" + esc(T("السابق", "Previous")) + '</button><span class="it-m">' + p + " / " + pages
      + '</span><button type="button" class="btn" data-pg="1"' + (p >= pages ? " disabled" : "") + ">" + esc(T("التالي", "Next")) + "</button></div>";
  }
  function draw(j) {
    var res = document.getElementById("icRes"), items = j.items || [], html = "";
    var card = { buyers: buyerCard, rfqs: rfqCard, projects: projectCard, supply: supplyCard, portals: portalCard, platforms: platformCard, connections: connCard }[sec];
    if (j.note_ar) html += '<p class="it-m">' + esc(T(j.note_ar, j.note_en)) + "</p>";
    if (sec === "rfqs") html += '<p class="it-m">' + esc(T("نعرض الطلب مفتوحاً فقط إذا كان موعده لم ينتهِ وتحقق منه الفريق من مصدره. الطلبات المغلقة للاطلاع على نشاط المشتري.", "A request shows as open only while its deadline is ahead and the team has checked it at the source. Closed ones show the buyer's activity.")) + "</p>";
    if (sec === "supply") html += '<p class="it-m">' + esc(T("احتياجات التوريد المحتملة مستنتجة من المشروعات وليست طلبات شراء. «ذكره المصدر» يعني أن البند مذكور في مصدر المشروع، و«تقديري» استنتاج من نوع المشروع.", "Potential supply needs come from the projects and are not purchase requests. «Named by the source» means the project's source names the item; «estimate» is inferred from the type of project.")) + "</p>";
    html += '<p class="it-m">' + esc(T("النتائج: ", "Results: ") + (j.total != null ? j.total : items.length)) + "</p>";
    html += items.length ? '<div class="it-l">' + items.map(card).join("") + "</div>" : '<p class="it-m">' + esc(T("لا توجد نتائج.", "No results.")) + "</p>";
    res.innerHTML = html + pager(j);
    wire(res);
  }
  function wire(res) {
    var b = res.querySelectorAll("[data-pg]");
    for (var i = 0; i < b.length; i++) b[i].onclick = function () { st.page = (st.page || 1) + Number(this.getAttribute("data-pg")); load(); };
    var o = res.querySelectorAll("[data-open]");
    for (var k = 0; k < o.length; k++) o[k].onclick = function () { detail(this.getAttribute("data-open"), this.getAttribute("data-id")); };
    var c = res.querySelectorAll("[data-ask]");
    for (var m = 0; m < c.length; m++) c[m].onclick = function () { ask(this.getAttribute("data-ask"), this.getAttribute("data-id"), this.getAttribute("data-name")); };
    if (me && me.tier.admin) wireTeam(res);
  }
  function fitsBadge(o) { return o.fits_you ? '<span class="it-k ok">' + esc(T("يناسب نشاطك", "Fits your activity")) + "</span>" : ""; }
  function askBtn(kind, id, name) {
    if (!me.tier.qualified) return '<small class="it-m">' + esc(T("طلب التعريف بالمشتري للأعضاء المؤهلين (الباقة الأساسية فأعلى)", "Buyer introductions are for qualified members (Basic and above)")) + "</small>";
    return '<button type="button" class="btn" data-ask="' + kind + '" data-id="' + esc(id) + '" data-name="' + esc(name) + '">' + esc(kind === "offer" ? T("قدّم عرضك لهذا الاحتياج", "Offer for this need") : T("اطلب التعريف بالمشتري", "Ask for an introduction")) + "</button>";
  }
  function buyerCard(o) {
    var acc = o.access || {};
    var f = '<dl class="it-f">' + row(T("الدولة", "Country"), [N(o.country), o.city].filter(Boolean).join(" · ")) + row(T("القطاع", "Sector"), N(o.sector)) + row(T("النشاط", "Activity"), o.activity)
      + row(T("ما تشتريه (من الشركة)", "What it buys (stated)"), o.products_bought)
      + row(T("قطاعات توريد محتملة (تقدير)", "Likely supply sectors (estimate)"), (o.supply_sectors || []).map(N).join("، "))
      + row(T("موردون جدد", "New suppliers"), L(ACCESS, acc.accepts_new_suppliers || "not_checked")) + row(T("نظام المشتريات", "Procurement system"), acc.procurement_system)
      + link(T("الموقع", "Website"), o.website) + link(T("تسجيل الموردين", "Supplier registration"), acc.registration_url) + link(T("صفحة المشتريات", "Procurement page"), acc.procurement_url)
      + row(T("آخر تحقق", "Last checked"), o.verified_on);
    if (o.contact) f += row(T("تواصل المشتريات (منشور من الشركة)", "Procurement contact (published by the company)"), [o.contact.email, o.contact.phone].filter(Boolean).join(" · "));
    f += "</dl>";
    var lock = o.contact_locked ? '<small class="it-m">' + esc(T("تواصل المشتريات المنشور متاح في الباقة المميزة فأعلى", "The published procurement contact is in Premium and above")) + "</small>" : "";
    return '<article class="it-c"><h3>' + esc(o.name_ar ? T(o.name_ar, o.name_en) : o.name_en) + '</h3><div class="it-b">' + (o.labels || []).map(badge).join("") + fitsBadge(o) + "</div>" + f + lock
      + (o.group_note ? "<small>" + esc(o.group_note) + "</small>" : "")
      + '<div class="it-b"><button type="button" class="btn" data-open="buyers" data-id="' + esc(o.id) + '">' + esc(T("التفاصيل والمشروعات", "Details and projects")) + "</button>" + askBtn("intro", o.id, o.name_en) + "</div>"
      + (o.team ? teamBox("buyer", o) : "") + "</article>";
  }
  function rfqCard(o) {
    return '<article class="it-c"><h3>' + esc(o.title) + '</h3><div class="it-b">' + badge(o.label) + '</div><dl class="it-f">' + row(T("المشتري", "Buyer"), o.buyer) + row(T("الدولة", "Country"), N(o.country))
      + row(T("النشر", "Published"), o.published) + row(T("آخر موعد", "Deadline"), o.closing || T("غير منشور", "Not published")) + row(T("آخر تحقق", "Last checked"), o.verified_on) + "</dl>"
      + (o.details ? '<p class="it-m">' + esc(o.details) + "</p>" : '<small class="it-m">' + esc(T("تفاصيل الطلب للأعضاء المؤهلين (الباقة الأساسية فأعلى)", "Request details are for qualified members (Basic and above)")) + "</small>")
      + (o.team ? teamBox("rfq", o) : "") + "</article>";
  }
  function projectCard(o) {
    return '<article class="it-c"><h3>' + esc(o.name) + '</h3><div class="it-b">' + badge(o.label) + '<span class="it-k ' + (o.stage_confirmed ? "ok" : "w") + '">' + esc(L(STAGE, o.stage) + (o.stage_confirmed ? "" : T(" (غير مؤكد)", " (not confirmed)"))) + "</span></div>"
      + '<dl class="it-f">' + row(T("المالك", "Owner"), o.owner) + row(T("المكان", "Place"), [N(o.country), o.city].filter(Boolean).join(" · ")) + row(T("النوع", "Type"), o.type)
      + row(T("المقاول الرئيسي", "Main contractor"), o.contractor ? o.contractor + (o.contractor_confirmed ? "" : T(" (غير موثق)", " (not documented)")) : "")
      + row(T("القيمة المنشورة", "Published value"), o.value_from_source ? o.value : "") + row(T("المرحلة كما في المصدر", "Stage as the source says"), o.stage_text)
      + row(T("احتياجات توريد محتملة", "Potential supply needs"), o.supply_needs ? String(o.supply_needs) : "") + row(T("آخر تحقق", "Last checked"), o.verified_on) + "</dl>"
      + '<div class="it-b"><button type="button" class="btn" data-open="projects" data-id="' + esc(o.id) + '">' + esc(T("احتياجات التوريد", "Supply needs")) + "</button></div>" + (o.team ? teamBox("project", o) : "") + "</article>";
  }
  function supplyCard(o) {
    return '<article class="it-c"><h3>' + esc(o.item) + '</h3><div class="it-b">' + badge(o.label) + '<span class="it-k ' + (o.certainty === "named_by_source" ? "ok" : "w") + '">' + esc(o.certainty === "named_by_source" ? T("ذكره المصدر", "Named by the source") : T("تقديري", "Estimate")) + "</span>" + fitsBadge(o) + "</div>"
      + '<dl class="it-f">' + row(T("المشروع", "Project"), o.project) + row(T("المالك", "Owner"), o.owner) + row(T("الدولة", "Country"), N(o.country)) + row(T("الفئة", "Category"), o.category)
      + row(T("القطاعات", "Sectors"), (o.sectors || []).map(N).join("، ")) + "</dl><small>" + esc(T("احتياج محتمل وليس طلب شراء.", "A potential need, not a purchase request.")) + "</small>"
      + '<div class="it-b">' + askBtn("offer", o.id, o.item) + "</div>" + (o.team ? teamBox("supply", o) : "") + "</article>";
  }
  function portalCard(o) {
    var a = o.access || {};
    return '<article class="it-c"><h3>' + esc(o.name_en) + '</h3><div class="it-b">' + (o.labels || []).map(badge).join("") + '</div><dl class="it-f">' + row(T("الدولة", "Country"), N(o.country)) + row(T("القطاع", "Sector"), N(o.sector))
      + link(T("تسجيل الموردين", "Supplier registration"), a.registration_url) + link(T("صفحة المشتريات", "Procurement page"), a.procurement_url) + link(T("صفحة الطلبات", "Requests page"), a.rfq_page_url)
      + row(T("نظام المشتريات", "Procurement system"), a.procurement_system) + row(T("موردون جدد", "New suppliers"), L(ACCESS, a.accepts_new_suppliers || "not_checked")) + row(T("آخر تحقق", "Last checked"), o.verified_on) + "</dl></article>";
  }
  function platformCard(o) {
    var us = (o.users || []).map(function (u) { return u.buyer_id ? '<button type="button" class="it-k" data-open="buyers" data-id="' + esc(u.buyer_id) + '">' + esc(u.company) + "</button>" : '<span class="it-k">' + esc(u.company) + "</span>"; }).join("");
    return '<article class="it-c"><h3>' + esc(o.name) + '</h3><dl class="it-f">' + link(T("الموقع", "Site"), o.url) + row(T("الدول", "Countries"), o.countries) + row(T("أنواع الطلبات", "Request types"), o.request_types)
      + row(T("طلبات حقيقية", "Real RFQs"), o.real_rfqs) + row(T("التسجيل", "Registration"), o.registration) + link(T("رابط التسجيل", "Registration link"), o.registration_url) + row(T("شروط الدخول", "Access conditions"), o.access_conditions)
      + row(T("الرسوم", "Fee"), o.fee) + row(T("آخر تحقق", "Last checked"), o.verified_on) + "</dl>" + (us ? "<small>" + esc(T("مشترون يستخدمونها:", "Buyers using it:")) + '</small><div class="it-b">' + us + "</div>" : "") + "</article>";
  }
  function connCard(o) {
    return '<article class="it-c"><h3>' + esc(o.buyer || o.need || o.id) + '</h3><div class="it-b"><span class="it-k">' + esc(o.kind === "offer" ? T("عرض لاحتياج", "Offer for a need") : T("طلب تعريف", "Introduction"))
      + '</span><span class="it-k">' + esc(L(CONN, o.status)) + '</span></div><dl class="it-f">' + row(T("المنتجات", "Products"), o.products) + row(T("أُرسل", "Sent"), String(o.created_at || "").slice(0, 10)) + "</dl></article>";
  }

  /* ---------- a record's details ---------- */
  function detail(kind, id) {
    var dlg = document.getElementById("icDlg");
    dlg.innerHTML = '<p class="it-m">…</p>';
    MIGAPI.request("/intel/center/" + kind + "/" + encodeURIComponent(id) + qs({})).then(function (j) {
      var o = j.item, html = '<div class="ic-dlg"><button type="button" class="btn" id="icX">' + esc(T("إغلاق", "Close")) + "</button>";
      if (kind === "buyers") {
        html += buyerCard(o);
        html += "<h3>" + esc(T("مشروعات مرتبطة", "Related projects")) + "</h3>" + ((o.projects || []).length ? '<div class="it-l">' + o.projects.map(projectCard).join("") + "</div>" : '<p class="it-m">' + esc(T("لا توجد مشروعات مرتبطة في قاعدة البيانات.", "No related projects in the database.")) + "</p>");
        if ((o.platforms || []).length) html += "<h3>" + esc(T("منصات يستخدمها", "Platforms it uses")) + '</h3><div class="it-b">' + o.platforms.map(function (p) { return '<span class="it-k">' + esc(p.name) + "</span>"; }).join("") + "</div>";
        if (o.team && o.team.matches) html += "<h3>" + esc(T("مصانع مسجلة مناسبة (للإدارة)", "Matching registered factories (team)")) + '</h3><div class="it-b">' + (o.team.matches.length ? o.team.matches.map(function (m) { return '<span class="it-k">' + esc(m.company + " · " + m.plan) + "</span>"; }).join("") : esc(T("لا يوجد بعد", "None yet"))) + "</div>";
        if (o.team && o.team.history) html += "<h3>" + esc(T("سجل التغييرات", "History")) + '</h3><ul class="it-m">' + o.team.history.map(function (h) { return "<li>" + esc(String(h.created_at).slice(0, 16) + " · " + h.action + " · " + h.actor) + "</li>"; }).join("") + "</ul>";
      } else {
        html += projectCard(o) + "<h3>" + esc(T("احتياجات التوريد المحتملة", "Potential supply needs")) + "</h3>" + ((o.supply || []).length ? '<div class="it-l">' + o.supply.map(supplyCard).join("") + "</div>" : "");
      }
      dlg.innerHTML = html + "</div>";
      document.getElementById("icX").onclick = function () { dlg.innerHTML = ""; };
      wire(dlg);
      if (dlg.scrollIntoView) dlg.scrollIntoView();
    }, function (e) { dlg.innerHTML = errBox(e); });
  }

  /* ---------- a member asks the team ---------- */
  function ask(kind, id, name) {
    var dlg = document.getElementById("icDlg");
    dlg.innerHTML = '<div class="ic-dlg it-c"><h3>' + esc(kind === "offer" ? T("عرض لاحتياج: ", "Offer for: ") : T("طلب تعريف بـ: ", "Introduction to: ")) + esc(name) + "</h3>"
      + '<p class="it-m">' + esc(T("يصل طلبك لفريق المنصة، وهو يقرر ويتواصل مع المشتري. لا يُرسل شيء للمشتري تلقائياً. لا تكتب بيانات تواصل في الرسالة.", "Your request goes to the platform's team, which decides and contacts the buyer. Nothing is sent to the buyer automatically. Do not write contact details in the message.")) + "</p>"
      + '<label>' + esc(T("منتجاتك المناسبة", "Your relevant products")) + '<input type="text" id="icP" maxlength="300"></label>'
      + '<label>' + esc(T("رسالة للفريق", "Message to the team")) + '<textarea id="icM" rows="4" maxlength="1000"></textarea></label>'
      + '<div class="it-b"><button type="button" class="btn" id="icSend">' + esc(T("أرسل للفريق", "Send to the team")) + '</button><button type="button" class="btn" id="icX">' + esc(T("إلغاء", "Cancel")) + '</button></div><p id="icAns" class="it-m"></p></div>';
    document.getElementById("icX").onclick = function () { dlg.innerHTML = ""; };
    document.getElementById("icSend").onclick = function () {
      var body = { kind: kind, products: document.getElementById("icP").value, message: document.getElementById("icM").value };
      if (kind === "offer") body.opp_id = id; else body.buyer_id = id;
      MIGAPI.request("/intel/center/connections", { method: "POST", body: body }).then(function (j) {
        document.getElementById("icAns").textContent = j.duplicate ? T("طلبك السابق لنفس الجهة ما زال قيد المتابعة.", "Your earlier request for this is still open.") : T("وصل طلبك للفريق. تتابع حالته في «طلبات التواصل».", "The team has your request. Follow it under «Connections».");
      }, function (e) { document.getElementById("icAns").textContent = e && e.error ? e.error : T("تعذّر الإرسال.", "Could not send."); });
    };
    if (dlg.scrollIntoView) dlg.scrollIntoView();
  }

  /* ---------- the management ---------- */
  function teamBox(type, o) {
    var t = o.team || {}, id = o.id;
    var acts = [["publish", T("نشر", "Publish")], ["refuse", T("رفض", "Refuse")], ["hide", T("إخفاء", "Hide")]];
    if (type === "buyer") acts = acts.concat([["verify", T("توثيق كمشترٍ", "Verify buyer")], ["ownership_private", T("قرار: خاص", "Decide: private")], ["ownership_state", T("قرار: حكومي", "Decide: state-linked")]]);
    if (type === "rfq") acts = acts.concat([["mark_closed", T("سجّل مغلق", "Mark closed")], ["mark_checked_open", T("سجّل مفتوح بعد التحقق", "Mark checked open")]]);
    var src = t.source_url || t.stage_source_url;
    return '<details class="ic-team"><summary>' + esc(T("للإدارة", "Team")) + " · " + esc(t.review || "") + (t.ownership_list ? " · " + esc(t.ownership_list) : "") + "</summary>"
      + '<dl class="it-f">' + link(T("المصدر", "Source"), src) + row(T("الدليل", "Evidence"), t.evidence_quote) + row(T("الملكية", "Ownership"), t.ownership) + row(T("ملاحظة الملكية", "Ownership note"), t.ownership_note)
      + link(T("دليل الملكية", "Ownership evidence"), t.ownership_evidence_url) + row(T("الترتيب", "Rank"), t.priority_rank ? String(t.priority_rank) : "") + row(T("ملاحظات", "Notes"), t.notes) + "</dl>"
      + '<input type="text" class="ic-note" placeholder="' + esc(T("ملاحظة / سبب القرار", "Note / reason")) + '"><div class="it-b">'
      + acts.map(function (a) { return '<button type="button" class="btn" data-do="' + a[0] + '" data-type="' + type + '" data-id="' + esc(id) + '">' + esc(a[1]) + "</button>"; }).join("") + '</div><small class="ic-ans"></small></details>';
  }
  function wireTeam(root) {
    var b = root.querySelectorAll("[data-do]");
    for (var i = 0; i < b.length; i++) b[i].onclick = function () {
      var el = this, d = el.parentNode.parentNode, note = d.querySelector(".ic-note"), ans = d.querySelector(".ic-ans");
      MIGAPI.request("/intel/center/admin/records/" + el.getAttribute("data-type") + "/" + encodeURIComponent(el.getAttribute("data-id")), { method: "POST", body: { action: el.getAttribute("data-do"), note: note ? note.value : "" } })
        .then(function () { ans.textContent = T("تم الحفظ وسُجل في السجل.", "Saved and logged."); }, function (e) { ans.textContent = e && e.error ? e.error : T("تعذّر الحفظ.", "Could not save."); });
    };
  }
  function admin(a) {
    st.a = a;
    var res = document.getElementById("icRes");
    var btn = document.getElementById("icBar").querySelectorAll("[data-a]");
    for (var i = 0; i < btn.length; i++) btn[i].onclick = function () { admin(this.getAttribute("data-a")); };
    if (a === "dash") return MIGAPI.request("/intel/center/admin/dashboard").then(function (j) {
      var t = j.totals || {}, r = j.needs_review || {};
      var tile = function (n, ar, en) { return '<div class="ic-t"><b>' + esc(n) + "</b><span>" + esc(T(ar, en)) + "</span></div>"; };
      res.innerHTML = '<div class="ic-ts">' + tile(t.buyers, "مشترٍ في القاعدة", "buyers in the database") + tile(t.verified_buyers, "مشترٍ موثّق", "verified buyers") + tile(t.potential_buyers, "مشترٍ محتمل", "potential buyers")
        + tile(t.open_rfqs, "طلب مفتوح ومؤكد", "open, checked RFQs") + tile(t.closed_rfqs, "طلب مغلق", "closed RFQs") + tile(t.active_projects, "مشروع نشط", "active projects")
        + tile(t.supply_named + " / " + t.supply_estimated, "توريد: من المصدر / تقديري", "supply: named / estimate") + tile(t.connections_new, "طلب تواصل جديد", "new connection requests") + "</div>"
        + '<div class="it-c"><h3>' + esc(T("تحتاج مراجعة", "Needs review")) + '</h3><dl class="it-f">' + row(T("شركات (ملكية أو نشر)", "Companies (ownership or publishing)"), String(r.buyers_ownership)) + row(T("طلبات لم تثبت حالتها", "Requests with unproven state"), String(r.rfqs))
        + row(T("مشروعات", "Projects"), String(r.projects)) + row(T("احتياجات توريد", "Supply needs"), String(r.supply)) + row(T("طلبات تواصل", "Connection requests"), String(r.connections)) + "</dl></div>"
        + '<div class="it-c"><h3>' + esc(T("حسب الدولة", "By country")) + '</h3><dl class="it-f">' + (j.by_country || []).map(function (x) { return row(x.country, x.buyers + " · " + T("موثّق ", "verified ") + (x.verified || 0) + " · " + T("مراجعة ", "review ") + (x.under_review || 0)); }).join("") + "</dl>"
        + "<h3>" + esc(T("حسب القطاع", "By sector")) + '</h3><dl class="it-f">' + (j.by_sector || []).map(function (x) { return row(x.sector, x.buyers + " · " + T("منشور ", "published ") + (x.published || 0)); }).join("") + "</dl>"
        + "<h3>" + esc(T("آخر تحديث لكل مصدر", "Last update per source")) + '</h3><dl class="it-f">' + (j.sources || []).map(function (x) { return row(x.record_type + " · " + x.actor, String(x.last_update).slice(0, 16) + " · " + x.records); }).join("") + "</dl></div>";
    }, function (e) { res.innerHTML = errBox(e); });
    if (a === "review") return MIGAPI.request("/intel/center/buyers?review=pending" + (st.page ? "&page=" + st.page : "")).then(function (j) {
      res.innerHTML = '<p class="it-m">' + esc(T("شركات قيد مراجعة الملكية أو النشر: ", "Companies under ownership or publishing review: ") + j.total) + '</p><div class="it-l">' + (j.items || []).map(buyerCard).join("") + "</div>" + pager(j);
      wire(res);
    }, function (e) { res.innerHTML = errBox(e); });
    if (a === "outreach") return MIGAPI.request("/intel/center/admin/outreach?top50=1").then(function (j) {
      res.innerHTML = '<p class="it-m">' + esc(T("متابعة فقط: لا يُرسل أي بريد من هنا.", "Tracking only: no e-mail is sent from here.")) + '</p><div class="ic-tw"><table class="ic-tb"><thead><tr><th>#</th><th>' + esc(T("الشركة", "Company")) + "</th><th>" + esc(T("الدولة", "Country")) + "</th><th>" + esc(T("بريد المشتريات", "Procurement e-mail")) + "</th><th>" + esc(T("الحالة", "Status")) + "</th><th>" + esc(T("المتابعة", "Follow-up")) + "</th><th></th></tr></thead><tbody>"
        + (j.items || []).map(function (x) {
          return "<tr><td>" + esc(x.priority_rank) + "</td><td>" + esc(x.name_en) + (x.ownership_review === "pending" ? ' <span class="it-k w">' + esc(T("ملكية قيد المراجعة", "ownership review")) + "</span>" : "") + "</td><td>" + esc(x.country) + "</td><td>" + esc(x.procurement_email || "—") + "</td><td>"
            + '<select data-o="' + esc(x.id) + '">' + Object.keys(OUT).map(function (k) { return '<option value="' + k + '"' + (k === x.status ? " selected" : "") + ">" + esc(L(OUT, k)) + "</option>"; }).join("") + "</select></td>"
            + '<td><input type="date" data-f="' + esc(x.id) + '" value="' + esc(x.follow_up_on || "") + '"></td><td><button type="button" class="btn" data-save="' + esc(x.id) + '">' + esc(T("حفظ", "Save")) + "</button></td></tr>";
        }).join("") + "</tbody></table></div>";
      var sv = res.querySelectorAll("[data-save]");
      for (var k = 0; k < sv.length; k++) sv[k].onclick = function () {
        var id = this.getAttribute("data-save"), el = this;
        MIGAPI.request("/intel/center/admin/outreach/" + encodeURIComponent(id), { method: "POST", body: { status: res.querySelector('[data-o="' + id + '"]').value, follow_up_on: res.querySelector('[data-f="' + id + '"]').value } })
          .then(function () { el.textContent = "✓"; }, function (e) { el.textContent = "!"; el.title = e && e.error || ""; });
      };
    }, function (e) { res.innerHTML = errBox(e); });
    if (a === "conn") return MIGAPI.request("/intel/center/admin/connections").then(function (j) {
      res.innerHTML = (j.items || []).length ? '<div class="it-l">' + j.items.map(function (x) {
        return '<article class="it-c"><h3>' + esc((x.company || x.email || "") + " → " + (x.buyer || x.need || "")) + '</h3><dl class="it-f">' + row(T("النوع", "Kind"), x.kind) + row(T("المنتجات", "Products"), x.products) + row(T("الرسالة", "Message"), x.message) + row(T("أُرسل", "Sent"), String(x.created_at).slice(0, 16)) + "</dl>"
          + '<select data-c="' + esc(x.id) + '">' + Object.keys(CONN).map(function (k) { return '<option value="' + k + '"' + (k === x.status ? " selected" : "") + ">" + esc(L(CONN, k)) + "</option>"; }).join("") + "</select></article>";
      }).join("") + "</div>" : '<p class="it-m">' + esc(T("لا توجد طلبات.", "No requests.")) + "</p>";
      var cs = res.querySelectorAll("[data-c]");
      for (var k = 0; k < cs.length; k++) cs[k].onchange = function () { var id = this.getAttribute("data-c"); MIGAPI.request("/intel/center/admin/connections/" + id, { method: "POST", body: { status: this.value } }); };
    }, function (e) { res.innerHTML = errBox(e); });
  }

  function start() {
    if (!MIGAPI.token()) return visitor("");
    MIGAPI.request("/intel/center/me" + qs({})).then(function (j) {
      me = j;
      if (!j.tier || !j.tier.registered) {
        if (j.tier && j.tier.preview) { frame(); return; }
        return visitor(T("باقتك الحالية لا تشمل أقسام المركز. سجّل شركتك أو رقِّ باقتك.", "Your current plan does not include the center's sections. Register your company or upgrade your plan."));
      }
      frame();
    }, function () { visitor(""); });
  }
  start();
})();
