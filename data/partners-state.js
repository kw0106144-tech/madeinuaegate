/* data/partners-state.js — is «شراكات صناعية» on? (functions/_lib/partners.js GET /api/me/partners/state → {on}: public, cached 5 minutes by
   the browser and kept 5 minutes in sessionStorage, so a visit asks at most once in that time). Loaded only by the pages that carry the
   service: partners.html, the member dashboard and the opportunity page — never by every page of the site.
   Everything marked data-pt-on is rendered hidden and shown only when the owner's switch is on; data-pt-off is shown only when it is off
   (any failure = off). MIGPT.ready(fn) calls fn(on) once the answer is known; MIGPT.reveal(root) applies the marks to content drawn later;
   MIGPT.tenderBox(id) is the «🤝 ابحث عن شريك لهذه المناقصة» box of an open tender / RFQ (opportunity.html#<id>). ES5, no dependencies. */
(function () {
  "use strict";
  var W = window, D = document, KEY = "mig-pt-state", TTL = 300000, waiting = [];
  if (W.MIGPT) return;
  function T(ar, en) { return W.MIGLANG === "en" ? en : ar; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function apply(root) {
    var on = MIGPT.on === true, i, a = (root || D).querySelectorAll("[data-pt-on]"), b = (root || D).querySelectorAll("[data-pt-off]");
    if (MIGPT.on === null) return;
    for (i = 0; i < a.length; i++) a[i].hidden = !on;
    for (i = 0; i < b.length; i++) b[i].hidden = on;
  }
  function done(on) {
    if (MIGPT.on !== null) return;
    MIGPT.on = !!on;
    if (MIGPT.on) D.documentElement.className += " mig-pt-on";
    apply(D);
    var w = waiting; waiting = [];
    for (var i = 0; i < w.length; i++) { try { w[i](MIGPT.on); } catch (e) { /* one page script never stops another */ } }
  }
  var MIGPT = W.MIGPT = {
    on: null,
    ready: function (fn) { if (MIGPT.on !== null) fn(MIGPT.on); else waiting.push(fn); },
    reveal: function (root) { apply(root); },
    tenderBox: function (id) {
      var key = String(id == null ? "" : id).toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
      if (!key) return "";
      var href = "partners.html?tender=" + encodeURIComponent("/opportunity#" + key) + "#new";
      return '<div class="card2" data-pt-on translate="no"' + (MIGPT.on === true ? "" : " hidden") + '><h2>🤝 ' + esc(T("ابحث عن شريك لهذه المناقصة", "Find a partner for this tender")) + "</h2><p>"
        + esc(T("لا تستطيع تغطية كل البنود وحدك؟ انشر إعلان «تحالف لدخول مناقصة»، ويطلب الانضمام إليك أعضاء المنصة الذين لديهم البنود الناقصة.",
          "Cannot cover every item on your own? Post a «tender alliance», and member companies that have the missing items can ask to join you."))
        + '</p><p><a class="btn btn-line btn-sm" href="' + esc(href) + '" rel="nofollow">' + esc(T("انشر إعلان تحالف", "Post an alliance")) + "</a></p></div>";
    }
  };
  var c = null;
  try { c = JSON.parse(W.sessionStorage.getItem(KEY) || "null"); } catch (e) { c = null; }
  if (c && typeof c.on === "boolean" && Date.now() - (+c.t || 0) < TTL) { if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", function () { done(c.on); }); else done(c.on); return; }
  if (!W.fetch) { done(false); return; }
  W.fetch("/api/me/partners/state", { headers: { Accept: "application/json" }, credentials: "omit" }).then(function (r) { return r.ok ? r.json() : { on: false }; }).then(function (j) {
    var on = !!(j && j.on === true);
    try { W.sessionStorage.setItem(KEY, JSON.stringify({ on: on, t: Date.now() })); } catch (e) { /* private mode */ }
    if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", function () { done(on); }); else done(on);
  }, function () { done(false); });
})();
