/* data/admin-partners.js — «🤝 شراكات صناعية» in /admin (data/admin.js W.MIGADM_EXT; server functions/_lib/partners.js through
   functions/_lib/admin.js, admin mailboxes only, every write in «سجل العمليات»): the owner's switch of the service (OFF by default), and the
   review of every post before members see it — publish, reject with a reason the member reads, or close. Only here does a post show its
   company, its e-mail and its plan (the board never does). Every server string escaped; Arabic first with the English twin. ES5. */
(function () {
  "use strict";
  var W = window;
  var KIND = { tender_alliance: ["تحالف لدخول مناقصة", "Tender alliance"], capacity_offer: ["طاقة إنتاجية متاحة", "Capacity available"], capacity_need: ["مطلوب طاقة إنتاجية", "Capacity needed"],
    export_agent: ["وكيل أو موزّع للتصدير", "Export agent / distributor"], expansion: ["شريك توسعة", "Expansion partner"] };
  var ST = { pending: ["بانتظار المراجعة", "Waiting for review", "w"], live: ["منشور", "Live", "ok"], rejected: ["مرفوض", "Rejected", "x"], closed: ["مغلق", "Closed", "g"] };
  (W.MIGADM_EXT = W.MIGADM_EXT || []).push(function (K) {
    var T = K.T, esc = K.esc, S = K.state;
    function L(p) { return p ? T(p[0], p[1]) : ""; }
    function view(j) {
      if (!j.available) return '<p class="ad-er">' + esc(T("جداول الشراكات (schema/partners.sql) لم تُطبّق بعد؛ تُطبّق مع النشر التالي.", "The partnership tables (schema/partners.sql) are not applied yet; they are applied with the next deploy.")) + "</p>";
      var st = S.ptst || "pending", items = j.items || [];
      var h = '<div class="ad-form"><h3>' + esc(T("مفتاح الخدمة", "The service's switch")) + " " + (j.on ? K.chip("ok", "مفعّلة", "On") : K.chip("x", "متوقفة", "Off")) + "</h3>"
        + '<p class="ad-m">' + esc(j.on ? T("الأعضاء يرون «شراكات صناعية» الآن: الصفحة، ورابطها في لوحة العضو، وصندوق «ابحث عن شريك» في المناقصات المفتوحة.", "Members see «Industrial partnerships» now: the page, its link in the member's dashboard, and the «find a partner» box on open tenders.")
          : T("الخدمة متوقفة: لا يرى الأعضاء الصفحة ولا روابطها. شغّلها عندما تكون جاهزاً للمراجعة.", "The service is off: members see neither the page nor its links. Turn it on when you are ready to review posts.")) + "</p>"
        + '<div class="ad-bar"><button class="btn btn-sm' + (j.on ? " btn-line" : " btn-green") + '" type="button" data-pts="' + (j.on ? "0" : "1") + '">' + esc(j.on ? T("⏸️ أوقف الخدمة", "⏸️ Turn the service off") : T("▶️ شغّل الخدمة", "▶️ Turn the service on")) + "</button></div></div>";
      h += '<div class="ad-bar">' + [["pending", "بانتظار المراجعة", "Waiting for review"], ["live", "منشورة", "Live"], ["rejected", "مرفوضة", "Rejected"], ["closed", "مغلقة", "Closed"], ["all", "الكل", "All"]].map(function (x) {
        return '<button type="button" class="btn btn-sm' + (x[0] === st ? "" : " btn-line") + '" data-ptf="' + x[0] + '">' + esc(T(x[1], x[2])) + "</button>";
      }).join("") + "</div>";
      if (!items.length) return h + '<p class="ad-m">' + esc(T("لا توجد إعلانات هنا.", "No posts here.")) + "</p>";
      return h + items.map(function (p) {
        var s = ST[p.status] || [p.status, p.status, "g"], m = p.member || {};
        return '<div class="ad-form"><h3><bdi dir="auto">' + esc(p.title) + "</bdi></h3>"
          + '<p class="ad-m">' + K.chip(s[2], s[0], s[1]) + (p.expired ? " " + K.chip("g", "انتهى موعده", "Expired") : "") + " · " + esc(L(KIND[p.kind]) || p.kind) + " · " + esc(p.sector || "—") + " · " + esc(p.region || "—")
          + " · " + esc(T("أُرسل ", "Sent ")) + esc(K.day(p.created_at)) + " · " + esc(T("حتى ", "Until ")) + esc(K.day(p.expires_at)) + (p.closing ? " · " + esc(T("آخر موعد ", "Closes ")) + esc(p.closing) : "") + "</p>"
          + '<p dir="auto" style="white-space:pre-wrap">' + esc(p.body) + "</p>"
          + (p.needs ? '<p dir="auto"><b>' + esc(T("يحتاج: ", "Needs: ")) + "</b>" + esc(p.needs) + "</p>" : "") + (p.offers ? '<p dir="auto"><b>' + esc(T("يقدّم: ", "Brings: ")) + "</b>" + esc(p.offers) + "</p>" : "")
          + (p.tender_ref ? '<p><b>' + esc(T("المناقصة: ", "Tender: ")) + '</b><a href="' + esc(p.tender_ref) + '" target="_blank" rel="noopener" dir="ltr">' + esc(p.tender_ref) + "</a></p>" : "")
          + '<p class="ad-m">🏭 <b dir="auto">' + esc(m.company || "—") + '</b> · <span dir="ltr">' + esc(m.email || "—") + "</span> · " + esc(m.plan || "—") + " · " + esc(T("طلبات الانضمام: ", "Join requests: ")) + esc(p.requests) + " (" + esc(T("مقبولة ", "accepted ")) + esc(p.accepted) + ")</p>"
          + (p.review_note ? '<p class="ad-m">' + esc(T("سبب الرفض: ", "Reason: ")) + esc(p.review_note) + "</p>" : "")
          + '<div class="ad-bar">' + (p.status !== "live" && !p.expired && p.status !== "closed" ? '<button class="btn btn-sm btn-green" type="button" data-ptr="live" data-id="' + esc(p.id) + '">✓ ' + esc(T("انشر", "Publish")) + "</button>" : "")
          + (p.status === "pending" || p.status === "live" ? '<button class="btn btn-sm btn-line" type="button" data-ptr="rejected" data-id="' + esc(p.id) + '">✕ ' + esc(T("ارفض مع ذكر السبب", "Reject with a reason")) + "</button>" : "")
          + (p.status === "live" || p.status === "pending" ? '<button class="btn btn-sm btn-line" type="button" data-ptr="closed" data-id="' + esc(p.id) + '">' + esc(T("أغلق", "Close")) + "</button>" : "") + "</div></div>";
      }).join("");
    }
    K.box.addEventListener("click", function (e) {
      if (S.tab !== "partners") return;
      var t = e.target.closest ? e.target.closest("button") : null; if (!t) return;
      var f = t.getAttribute("data-ptf"), sw = t.getAttribute("data-pts"), to = t.getAttribute("data-ptr"), body = null, path = "";
      if (f) { S.ptst = f; K.reload(); return; }
      if (sw) {
        if (!W.confirm(sw === "1" ? T("تشغيل «شراكات صناعية» للأعضاء؟", "Turn «Industrial partnerships» on for members?") : T("إيقاف «شراكات صناعية»؟ يختفي من صفحات الأعضاء.", "Turn «Industrial partnerships» off? It leaves the members' pages."))) return;
        path = "/partners/switch"; body = { on: sw === "1" };
      } else if (to) {
        var note = "";
        if (to === "rejected") { note = W.prompt(T("سبب الرفض (يراه صاحب الإعلان):", "Why is it rejected (the member sees it):"), "") || ""; if (note.replace(/\s+/g, "").length < 5) { if (note) W.alert(T("اكتب السبب بخمسة أحرف على الأقل.", "Write the reason in five characters at least.")); return; } }
        else if (!W.confirm(to === "live" ? T("نشر هذا الإعلان للأعضاء؟", "Publish this post to members?") : T("إغلاق هذا الإعلان؟", "Close this post?"))) return;
        path = "/partners/" + t.getAttribute("data-id"); body = { status: to, note: note };
      } else return;
      t.disabled = true;
      K.api(path, body).then(function () { K.reload(); }, function (x) { t.disabled = false; W.alert(K.pick(x)); });
    });
    return {
      tab: ["partners", "🤝", "شراكات صناعية", "Industrial partnerships"],
      path: function () { var st = S.ptst || "pending"; return "/partners" + (st === "all" ? "" : "?status=" + encodeURIComponent(st)); },
      view: view,
      actions: { partner_review: ["مراجعة إعلان شراكة", "Partnership post reviewed"], partner_switch: ["مفتاح «شراكات صناعية»", "«Industrial partnerships» switch"] }
    };
  });
})();
