/* «شراكات صناعية» — industrial partnerships (ported from Made in Egypt Gate's worker/src/partners.js, owner 2026-12-31: «ضيفها في منصات
   المناقصات وميد إن»). Tables: schema/partners.sql (partner_posts, partner_requests, partner_settings), applied on deploy; without them every
   member endpoint answers 503 partners_off. The owner's switch (partner_settings k = 'on', OFF by default, toggled in /admin «شراكات
   صناعية», audited): while it is off every member endpoint answers 503 feature_off.

   A member posts that he looks for a partner — KINDS: an alliance to bid for a tender (tender_alliance: the items one factory cannot cover),
   idle capacity offered (capacity_offer), capacity needed (capacity_need), an export agent / distributor (export_agent), an expansion
   partner (expansion). The TEAM reviews every post before it goes live (/admin, functions/_lib/admin.js; every decision in admin_audit).
   Other members ask to join with a short message; the poster accepts or declines; once he accepts, the team gets an e-mail with both
   companies and introduces the two sides.
   Rules: no phone, e-mail, link or social account in any text (contacts.js contactIn → 422 contact_in_text); no promise of returns or profit
   percentages (RETURNS_RX → 422 no_returns: public offers of investment returns need a licence and the platform never makes them); the
   board shows the kind, sector and emirate, NEVER the company, the member or any contact — the names reach the two sides only after an
   accepted request, through the team. Plans: posts a month by plan (BRAND.posts = config/plans.json "partners"; 0 = not available);
   browsing and asking to join need a paid plan (Basic and above). Full e-mail-code sign-in only (a team-portal session is refused).

   Member routes (functions/api/me/partners/[[path]].js):
     GET    /api/me/partners/state                       → {on} (public, cacheable 5 min: pages decide whether to show the UI)
     GET    /api/me/partners/board?kind=&sector=&region=&q= → live posts (anonymous), newest first, 100 max
     GET    /api/me/partners                             → {state, posts (mine, each with the requests it received), sent (my requests)}
     POST   /api/me/partners                             {kind, title, body, needs?, offers?, sector?, region?, tender_ref?, closing?} → 201 pending
     POST   /api/me/partners/<id> {action: "close"} · DELETE /api/me/partners/<id>   (mine only)
     POST   /api/me/partners/<id>/request                {message} → 201 (one per post per member, 10 a day)
     POST   /api/me/partners/requests/<rid>              {action: "accept" | "decline"} (the poster) · {action: "withdraw"} (the sender)
   /admin (functions/_lib/admin.js, admin mailboxes only, audited there): GET /api/me/admin/partners?status= ·
     POST /api/me/admin/partners/<id> {status: live | rejected | closed, note} · POST /api/me/admin/partners/switch {on}
   Errors: {error: "عربي / English", code}. Never logs an address or a text. */
import { ApiError, json, errOut, needDb, readJson, sameOrigin, line, lines, now, iso, rateOk } from "./db.js";
import { authMember, bearer, secretOf, effPlan, adminEmails } from "./auth.js";
import { contactIn, CONTACT_MSG_TEXT } from "./contacts.js";
import { sendMail, mailOn, bilingual } from "./mail.js";
import { EMIRATES } from "./inquiries.js";
import { SECTOR_KEYS } from "./taxonomy.js";

/* ---------- what differs from one «Made in» platform to the next (kw / qa / om: change this block only) ---------- */
export const BRAND = Object.freeze({
  name_ar: "منصة صنع في الإمارات", name_en: "Made in UAE Gate",
  site: "https://madeinuaegate.ae",
  hosts: ["madeinuaegate.ae", "www.madeinuaegate.ae", "madeinuaegate.pages.dev"],  // links of these hosts are this site's own
  tz: 4,                                       // Asia/Dubai, UTC+4 all year: «today», a month's start and the end of a closing day
  regions: EMIRATES,                           // the region codes a post may name (the seven emirates)
  region_ar: "الإمارة", region_en: "emirate",
  sectors: SECTOR_KEYS,                        // the sector keys a post may name (config/taxonomy.json)
  /* a tender / RFQ page of this site: opportunity.html#<id> (the one detail page of tenders and RFQs; MIGOPPKEY form of the id) */
  tender_page: "/opportunity", tender_files: ["/opportunity", "/opportunity.html"],
  /* posts a month by plan = config/plans.json "partners" (functions/_tests/partners.test.mjs holds them together); -1 = unlimited */
  posts: { visitor: 0, profile: 0, basic: 2, premium: 5, partner: 15, strategic: 50 },
  paid: ["basic", "premium", "partner", "strategic"],   // browsing the board and asking to join
});

export const KINDS = ["tender_alliance", "capacity_offer", "capacity_need", "export_agent", "expansion"];
export const KIND_NAME = { tender_alliance: ["تحالف لدخول مناقصة", "Tender alliance"], capacity_offer: ["طاقة إنتاجية متاحة", "Capacity available"],
  capacity_need: ["مطلوب طاقة إنتاجية", "Capacity needed"], export_agent: ["وكيل أو موزّع للتصدير", "Export agent / distributor"], expansion: ["شريك توسعة", "Expansion partner"] };
export const POST_DAYS = 60;                     // a post without a closing day stays up 60 days
export const REQ_PER_DAY = 10, POSTS_PER_HOUR = 4;
const LIM = { title: [8, 120], body: [30, 2000], needs: 600, offers: 600, message: [10, 800] };
const ID_RX = /^pp-[0-9a-f]{10}$/, RID_RX = /^pr-[0-9a-f]{10}$/, DAY_RX = /^\d{4}-\d{2}-\d{2}$/;
/* a public promise of returns («عائد 30%», «أرباح مضمونة», "ROI 40%") is an investment offer: never on this board (Made in Egypt Gate, as is) */
export const RETURNS_RX = /(عائد|أرباح|ارباح|ربح|ربحية|عوائد|فايدة|فائدة|return|roi|profit|yield)[^.\n]{0,40}?(\d+\s*(%|٪|في\s*المية|بالمائة|percent))|(\d+\s*(%|٪)\s*[^.\n]{0,20}?(عائد|أرباح|ارباح|ربح|سنوي|شهري|return|roi|profit))|(أرباح|عائد|ربح)\s*(مضمون|مضمونة|ثابت|ثابتة)|guaranteed\s+(return|profit)/i;
const RETURNS_ERR = "لا تكتب نسب أرباح أو عائداً مضموناً: المنصة لا تنشر عروض استثمار. اكتب ما تحتاجه وما تقدّمه / no profit percentages or guaranteed returns: the platform does not carry investment offers — write what you need and what you bring";
const CONTACT_ERR = CONTACT_MSG_TEXT.ar + " / " + CONTACT_MSG_TEXT.en;
export const toAscii = s => String(s || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
const E = (s, c, m, x) => new ApiError(s, c, m, x);
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, "0")).join("");
export const localDay = (ms = Date.now()) => new Date(ms + BRAND.tz * 3600e3).toISOString().slice(0, 10);
/* the first moment of this local month, as UTC ISO */
const monthStart = (ms = Date.now()) => iso(Date.parse(localDay(ms).slice(0, 8) + "01T00:00:00Z") - BRAND.tz * 3600e3);
/* the last moment of a local day, as UTC ISO */
export const dayEnd = d => iso(Date.parse(d + "T00:00:00Z") + 864e5 - BRAND.tz * 3600e3 - 1);
const allowanceOf = plan => (Object.prototype.hasOwnProperty.call(BRAND.posts, plan) ? BRAND.posts[plan] : 0);
const paidPlan = plan => BRAND.paid.includes(plan);

/* ---------- the store and the switch ---------- */
const TABLES = ["partner_posts", "partner_requests", "partner_settings"];
export async function storeOn(env) {
  try {
    const r = await env.DB.prepare(`SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN (${TABLES.map(() => "?").join(",")})`).bind(...TABLES).first("n");
    return Number(r) === TABLES.length;
  } catch (e) { return false; }
}
/* the owner's switch: OFF unless the row says '1' (no table, no row, any error → off) */
export async function switchOn(env) {
  try { return (await env.DB.prepare("SELECT v FROM partner_settings WHERE k = 'on'").first("v")) === "1"; } catch (e) { return false; }
}

/* a tender / RFQ page of this site only (never another site's link: that is a contact route) → "/opportunity#<id>", "" when empty, null when not one */
export function tenderRef(v) {
  let s = line(v, 300);
  if (!s) return "";
  const m = /^https?:\/\/([^/?#]+)(.*)$/i.exec(s);
  if (m) { if (!BRAND.hosts.includes(m[1].toLowerCase())) return null; s = m[2] || "/"; }
  if (s[0] !== "/") s = "/" + s;
  const i = s.indexOf("#"), path = (i < 0 ? s : s.slice(0, i)).split("?")[0].replace(/\/+$/, "");
  if (i < 0 || !BRAND.tender_files.includes(path)) return null;
  let id = s.slice(i + 1); try { id = decodeURIComponent(id); } catch (e) { return null; }
  id = id.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return id && id.length <= 80 ? BRAND.tender_page + "#" + id : null;
}
/* the post's checks: lengths, the lists, the closing day, no contacts, no promised returns */
export function checkPost(b) {
  const kind = line(b.kind, 30), title = line(b.title, LIM.title[1]), text = lines(b.body, LIM.body[1]), needs = lines(b.needs, LIM.needs), offers = lines(b.offers, LIM.offers);
  const sector = line(b.sector, 60), region = line(b.region, 10).toUpperCase(), closing = line(toAscii(b.closing), 10);
  const errors = [];
  if (!KINDS.includes(kind)) errors.push({ field: "kind", code: "invalid", msg: KINDS.join(" | ") });
  if (title.length < LIM.title[0]) errors.push({ field: "title", code: "short", msg: "≥ " + LIM.title[0] });
  if (text.length < LIM.body[0]) errors.push({ field: "body", code: "short", msg: "≥ " + LIM.body[0] });
  if (sector && !BRAND.sectors.includes(sector)) errors.push({ field: "sector", code: "invalid", msg: "a sector key" });
  if (region && !BRAND.regions.includes(region)) errors.push({ field: "region", code: "invalid", msg: BRAND.regions.join(" | ") });
  if (closing && (!DAY_RX.test(closing) || isNaN(Date.parse(closing + "T00:00:00Z")))) errors.push({ field: "closing", code: "invalid", msg: "YYYY-MM-DD" });
  else if (closing && closing < localDay()) errors.push({ field: "closing", code: "past", msg: "≥ today" });
  const ref = tenderRef(b.tender_ref);
  if (ref === null) errors.push({ field: "tender_ref", code: "invalid", msg: "a tender / RFQ page of this site" });
  if (errors.length) throw E(422, "validation", "راجع البيانات / check the fields", { errors });
  for (const [f, v] of [["title", title], ["body", text], ["needs", needs], ["offers", offers]]) {
    if (contactIn(v)) throw E(422, "contact_in_text", CONTACT_ERR, { errors: [{ field: f, code: "contact_in_text" }] });
    if (RETURNS_RX.test(toAscii(v))) throw E(422, "no_returns", RETURNS_ERR, { errors: [{ field: f, code: "no_returns" }] });
  }
  return { kind, title, body: text, needs, offers, sector, region, tender_ref: ref || "", closing };
}
const liveNow = (r, t = now()) => r.status === "live" && String(r.expires_at) > t;
/* the board's view: never the company, never the member id */
const boardOut = r => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, needs: r.needs, offers: r.offers, sector: r.sector, region: r.region, tender_ref: r.tender_ref, closing: r.closing, created_at: r.created_at, expires_at: r.expires_at });
const mineOut = r => ({ ...boardOut(r), status: liveNow(r) ? "live" : (r.status === "live" ? "expired" : r.status), review_note: r.status === "rejected" ? r.review_note : "" });
const all = async (env, sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results || [];
const first = (env, sql, ...a) => env.DB.prepare(sql).bind(...a).first();
async function usedThisMonth(env, mid) { const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM partner_posts WHERE member_id = ? AND created_at >= ?").bind(mid, monthStart()).first("n"); return Number(n) || 0; }

/* ---------- e-mail (functions/_lib/mail.js; never throws) ---------- */
const FOOT = { footAr: BRAND.name_ar + " · «شراكات صناعية»", footEn: BRAND.name_en + " · «Industrial partnerships»" };
const pageUrl = h => BRAND.site + "/partners" + (h || "");
async function mailTo(env, to, id, subject, ar, en, button) {
  try {
    if (!mailOn(env) || !to) return { sent: false };
    return await sendMail(env, { to, id, subject, ...bilingual({ lang: "ar", ar, en, ...FOOT, ...(button ? { button } : {}) }), log: { kind: "partners", what: line(subject, 200) } });
  } catch (e) { console.warn("partners mail", (e && e.name) || "error"); return { sent: false }; }
}
async function mailTeam(env, id, subjectAr, subjectEn, ar, en) {
  let i = 0;
  for (const to of adminEmails(env)) await mailTo(env, to, `partners-team-${id}-${i++}`, `[مطلوب إجراء من الإدارة] ${subjectAr} / [Action needed] ${subjectEn}`, ar, en, { url: BRAND.site + "/admin#partners", ar: "افتح «شراكات صناعية» في لوحة الإدارة", en: "Open «Industrial partnerships» in /admin" });
}
async function mailMember(env, memberId, id, subjectAr, subjectEn, ar, en) {
  try {
    const m = await first(env, "SELECT email FROM members WHERE id = ?", memberId);
    if (m && m.email) await mailTo(env, m.email, id, subjectAr + " / " + subjectEn, ar, en, { url: pageUrl("#mine"), ar: "افتح «شراكات صناعية»", en: "Open «Industrial partnerships»" });
  } catch (e) { console.warn("partners member mail", (e && e.name) || "error"); }
}
const later = (ctx, p) => { if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p); else return p; };

/* ---------- the member: /api/me/partners* ---------- */
export async function handlePartners(request, env, ctx) {
  env = env || {};
  const url = new URL(request.url), path = url.pathname.replace(/^\/api\/me\/partners/, "").replace(/\/+$/, "") || "/", M = request.method;
  try {
    /* the pages' question: is the service on? (public, cacheable; no sign-in, no member data) */
    if (path === "/state" && (M === "GET" || M === "HEAD")) {
      const on = !!(env.DB && typeof env.DB.prepare === "function") && (await storeOn(env)) && (await switchOn(env));
      return json(200, { on }, { "Cache-Control": "public, max-age=300" });
    }
    needDb(env);
    if (!(await storeOn(env))) throw E(503, "partners_off", "الشراكات الصناعية غير متاحة بعد / industrial partnerships are not available yet");
    if (!(await switchOn(env))) throw E(503, "feature_off", "هذه الخدمة غير متاحة الآن / this service is not available right now");
    if (!secretOf(env)) throw E(503, "auth_off", "الحسابات غير متاحة بعد / accounts are not available yet");
    if (M !== "GET" && M !== "POST" && M !== "DELETE") return json(405, { error: "GET / POST / DELETE only", code: "method" });
    if (M !== "GET") sameOrigin(request, url);
    const m = bearer(request) ? await authMember(request, env) : null;
    if (!m) throw E(401, "unauthorized", "سجّل الدخول أولاً / sign in first");
    if (m._portal) throw E(403, "full_login_required", "سجّل الدخول برمز على البريد الإلكتروني أولاً / sign in with an e-mail code first", { login: "code" });
    const plan = effPlan(m), allow = allowanceOf(plan), paid = paidPlan(plan);
    const state = async () => { const used = await usedThisMonth(env, m.id); return { plan, paid, allowance: allow, used, left: allow < 0 ? -1 : Math.max(0, allow - used), kinds: KINDS, post_days: POST_DAYS }; };

    if (path === "/board" && M === "GET") {
      if (!paid) return json(200, { locked: true, count: Number(await env.DB.prepare("SELECT COUNT(*) AS n FROM partner_posts WHERE status = 'live' AND expires_at > ?").bind(now()).first("n")) || 0, state: await state() });
      const w = ["status = 'live'", "expires_at > ?"], a = [now()];
      const kind = line(url.searchParams.get("kind"), 30), sector = line(url.searchParams.get("sector"), 60), region = line(url.searchParams.get("region"), 10).toUpperCase(), q = line(url.searchParams.get("q"), 80);
      if (KINDS.includes(kind)) { w.push("kind = ?"); a.push(kind); }
      if (BRAND.sectors.includes(sector)) { w.push("sector = ?"); a.push(sector); }
      if (BRAND.regions.includes(region)) { w.push("region = ?"); a.push(region); }
      if (q.length >= 2) { w.push("(title LIKE ? OR body LIKE ? OR needs LIKE ? OR offers LIKE ?)"); const like = "%" + q.replace(/[%_]/g, "") + "%"; a.push(like, like, like, like); }
      const rows = await all(env, `SELECT * FROM partner_posts WHERE ${w.join(" AND ")} ORDER BY created_at DESC LIMIT 100`, ...a);
      const asked = new Set((await all(env, "SELECT post_id FROM partner_requests WHERE from_member = ?", m.id)).map(r => r.post_id));
      return json(200, { items: rows.map(r => ({ ...boardOut(r), own: r.member_id === m.id, asked: asked.has(r.id) })), state: await state() });
    }
    if (path === "/" && M === "GET") {
      const posts = await all(env, "SELECT * FROM partner_posts WHERE member_id = ? AND status != 'deleted' ORDER BY created_at DESC LIMIT 50", m.id);
      const ids = posts.map(p => p.id);
      const got = ids.length ? await all(env, `SELECT r.*, x.company AS company FROM partner_requests r LEFT JOIN members x ON x.id = r.from_member WHERE r.post_id IN (${ids.map(() => "?").join(",")}) AND r.status != 'withdrawn' ORDER BY r.created_at DESC`, ...ids) : [];
      const sent = await all(env, "SELECT r.*, p.title AS p_title, p.kind AS p_kind, p.status AS p_status, p.expires_at AS p_exp FROM partner_requests r LEFT JOIN partner_posts p ON p.id = r.post_id WHERE r.from_member = ? ORDER BY r.created_at DESC LIMIT 50", m.id);
      return json(200, { state: await state(),
        posts: posts.map(p => ({ ...mineOut(p), requests: got.filter(r => r.post_id === p.id).map(r => ({ id: r.id, message: r.message, status: r.status, created_at: r.created_at, company: r.status === "accepted" ? (r.company || "") : "" })) })),
        sent: sent.map(r => ({ id: r.id, post_id: r.post_id, title: r.p_status === "deleted" ? "" : (r.p_title || ""), kind: r.p_kind || "", status: r.status, message: r.message, created_at: r.created_at, post_open: !!r.p_title && liveNow({ status: r.p_status, expires_at: r.p_exp }) })) });
    }
    if (path === "/" && M === "POST") {
      if (allow === 0) throw E(403, "plan", "الشراكات الصناعية متاحة في باقات العضوية — اطّلع على الباقات / industrial partnerships come with the membership plans — see the plans", { plan });
      const used = await usedThisMonth(env, m.id);
      if (allow > 0 && used >= allow) throw E(429, "partners_limit", `استنفدت إعلانات هذا الشهر (${allow}) — يتجدد الرصيد أول الشهر / you used this month's posts (${allow}) — they renew on the 1st`, { allowance: allow, used });
      const p = checkPost(await readJson(request, 16384)); // a refused text costs nothing: the hourly limit counts valid posts only
      if (!(await rateOk(env, "partners|post|" + m.id, POSTS_PER_HOUR, 3600))) throw E(429, "rate_limited", "انتظر قليلاً ثم حاول مرة أخرى / wait a little and try again");
      const id = "pp-" + hex(5), t = now(), exp = p.closing ? dayEnd(p.closing) : iso(Date.now() + POST_DAYS * 864e5);
      await env.DB.prepare("INSERT INTO partner_posts (id, member_id, kind, title, body, needs, offers, sector, region, tender_ref, closing, status, created_at, updated_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)")
        .bind(id, m.id, p.kind, p.title, p.body, p.needs, p.offers, p.sector, p.region, p.tender_ref, p.closing, t, t, exp).run();
      await later(ctx, mailTeam(env, "post-" + id, `إعلان شراكة جديد للمراجعة ${id}`, `new partnership post to review ${id}`,
        `إعلان «${KIND_NAME[p.kind][0]}» جديد بانتظار المراجعة: «${p.title}».\n\nافتح «شراكات صناعية» في لوحة الإدارة، ثم انشره أو ارفضه مع ذكر السبب.`,
        `A new «${KIND_NAME[p.kind][1]}» post is waiting for review: «${p.title}».\n\nOpen «Industrial partnerships» in /admin and publish it or reject it with a reason.`));
      return json(201, { ok: true, post: mineOut(await first(env, "SELECT * FROM partner_posts WHERE id = ?", id)), state: await state() });
    }
    let mm = /^\/(pp-[0-9a-f]{10})$/.exec(path);
    if (mm && (M === "POST" || M === "DELETE")) {
      const p = await first(env, "SELECT * FROM partner_posts WHERE id = ? AND member_id = ?", mm[1], m.id);
      if (!p || p.status === "deleted") throw E(404, "not_found", "الإعلان غير موجود / post not found");
      if (M === "POST" && line((await readJson(request, 1024)).action, 20) !== "close") throw E(422, "validation", "action: close");
      const to = M === "DELETE" ? "deleted" : "closed";
      await env.DB.prepare("UPDATE partner_posts SET status = ?, updated_at = ? WHERE id = ?").bind(to, now(), p.id).run();
      return json(200, { ok: true, id: p.id, status: to });
    }
    mm = /^\/(pp-[0-9a-f]{10})\/request$/.exec(path);
    if (mm && M === "POST") {
      if (!paid || allow === 0) throw E(403, "plan", "طلبات الانضمام متاحة في باقات العضوية / join requests come with the membership plans", { plan });
      const p = await first(env, "SELECT * FROM partner_posts WHERE id = ?", mm[1]);
      if (!p || !liveNow(p)) throw E(404, "not_found", "هذا الإعلان غير متاح / this post is not available");
      if (p.member_id === m.id) throw E(409, "own_post", "هذا إعلانك / this is your own post");
      const msg = lines((await readJson(request, 4096)).message, LIM.message[1]);
      if (msg.length < LIM.message[0]) throw E(422, "validation", "اكتب رسالة قصيرة: ماذا تقدّم شركتك لهذه الشراكة؟ / write a short message: what does your company bring to this partnership?", { errors: [{ field: "message", code: "short", msg: "≥ " + LIM.message[0] }] });
      if (contactIn(msg)) throw E(422, "contact_in_text", CONTACT_ERR, { errors: [{ field: "message", code: "contact_in_text" }] });
      if (RETURNS_RX.test(toAscii(msg))) throw E(422, "no_returns", RETURNS_ERR, { errors: [{ field: "message", code: "no_returns" }] });
      if (await first(env, "SELECT id FROM partner_requests WHERE post_id = ? AND from_member = ?", p.id, m.id)) throw E(409, "already_asked", "أرسلت طلباً لهذا الإعلان من قبل / you already asked to join this post");
      if (!(await rateOk(env, "partners|req|" + m.id, REQ_PER_DAY, 86400))) throw E(429, "rate_limited", `الحد ${REQ_PER_DAY} طلبات في اليوم / ${REQ_PER_DAY} requests a day`);
      const id = "pr-" + hex(5), t = now();
      await env.DB.prepare("INSERT INTO partner_requests (id, post_id, from_member, message, status, created_at) VALUES (?, ?, ?, ?, 'sent', ?) ON CONFLICT DO NOTHING").bind(id, p.id, m.id, msg, t).run();
      await later(ctx, mailMember(env, p.member_id, "partners-req-" + id, "طلب انضمام جديد لإعلان الشراكة", "A new join request for your partnership post",
        `وصل طلب انضمام جديد لإعلانك «${p.title}».\n\nافتحه من «شراكات صناعية ← إعلاناتي وطلباتي» واقبله أو اعتذر عنه. اسم الشركة يظهر لك بعد القبول، وفريق المنصة يعرّف الطرفين ببعضهما.`,
        `A new join request arrived for your post «${p.title}».\n\nOpen it in «Industrial partnerships → My posts & requests» and accept or decline it. The company's name is shown to you once you accept, and the platform team introduces the two sides.`));
      return json(201, { ok: true, request: { id, post_id: p.id, status: "sent", created_at: t } });
    }
    mm = /^\/requests\/(pr-[0-9a-f]{10})$/.exec(path);
    if (mm && M === "POST") {
      const act = line((await readJson(request, 1024)).action, 20);
      const r = await first(env, "SELECT r.*, p.member_id AS owner, p.title AS p_title, p.id AS p_id FROM partner_requests r JOIN partner_posts p ON p.id = r.post_id WHERE r.id = ?", mm[1]);
      if (!r) throw E(404, "not_found", "الطلب غير موجود / request not found");
      if (act === "withdraw") {
        if (r.from_member !== m.id) throw E(404, "not_found", "الطلب غير موجود / request not found");
        if (r.status !== "sent") throw E(409, "state", "هذا الطلب أُغلق / this request is already closed", { status: r.status });
        await env.DB.prepare("UPDATE partner_requests SET status = 'withdrawn', decided_at = ? WHERE id = ? AND status = 'sent'").bind(now(), r.id).run();
        return json(200, { ok: true, id: r.id, status: "withdrawn" });
      }
      if (act !== "accept" && act !== "decline") throw E(422, "validation", "action: accept | decline | withdraw");
      if (r.owner !== m.id) throw E(404, "not_found", "الطلب غير موجود / request not found");
      if (r.status !== "sent") throw E(409, "state", "هذا الطلب أُغلق / this request is already closed", { status: r.status });
      const to = act === "accept" ? "accepted" : "declined";
      const u = await env.DB.prepare("UPDATE partner_requests SET status = ?, decided_at = ? WHERE id = ? AND status = 'sent'").bind(to, now(), r.id).run();
      if (!u.meta || !u.meta.changes) throw E(409, "state", "هذا الطلب أُغلق / this request is already closed");
      if (to === "accepted") {
        const who = await all(env, "SELECT id, company, email FROM members WHERE id IN (?, ?)", r.owner, r.from_member);
        const nm = id => { const x = who.find(w => w.id === id) || {}; return `${x.company || "—"} <${x.email || "—"}>`; };
        await later(ctx, Promise.all([
          mailMember(env, r.from_member, "partners-acc-" + r.id, "صاحب إعلان الشراكة وافق على طلبك", "The partnership poster accepted your request",
            `وافق صاحب الإعلان «${r.p_title}» على طلب انضمامك.\n\nسيتواصل معكما فريق المنصة ليعرّف الطرفين ببعضهما.`,
            `The poster of «${r.p_title}» accepted your join request.\n\nThe platform team will contact you both to introduce you.`),
          mailTeam(env, "intro-" + r.id, `عرّف شريكين ببعضهما ${r.id}`, `introduce two partners ${r.id}`,
            `وافق صاحب الإعلان «${r.p_title}» (${r.p_id}) على طلب انضمام. عرّف الطرفين ببعضهما:\n\nصاحب الإعلان: ${nm(r.owner)}\nصاحب الطلب: ${nm(r.from_member)}\nرسالة الطلب: ${r.message}`,
            `The poster of «${r.p_title}» (${r.p_id}) accepted a join request. Introduce them:\n\nPoster: ${nm(r.owner)}\nRequester: ${nm(r.from_member)}\nRequest message: ${r.message}`),
        ]));
      } else await later(ctx, mailMember(env, r.from_member, "partners-dec-" + r.id, "صاحب إعلان الشراكة اعتذر عن طلبك", "The partnership poster declined your request",
        `اعتذر صاحب الإعلان «${r.p_title}» عن طلب انضمامك.\n\nفي «شراكات صناعية» إعلانات أخرى قد تناسبك.`,
        `The poster of «${r.p_title}» declined your join request.\n\nThere are other posts in «Industrial partnerships».`));
      return json(200, { ok: true, id: r.id, status: to });
    }
    throw E(404, "not_found", "غير موجود / not found");
  } catch (e) { return errOut(e, "partners"); }
}

/* ---------- /admin (functions/_lib/admin.js calls these for an admin mailbox and writes admin_audit) ---------- */
const STATUSES = ["pending", "live", "rejected", "closed"];
export async function adminList(env, url) {
  if (!(await storeOn(env))) return { ok: true, available: false, on: false, items: [] };
  const st = line(url.searchParams.get("status"), 20), args = [];
  let where = "p.status != 'deleted'";
  if (STATUSES.includes(st)) { where += " AND p.status = ?"; args.push(st); }
  const rows = await all(env, `SELECT p.*, m.company AS m_company, m.email AS m_email, m.plan AS m_plan,
    (SELECT COUNT(*) FROM partner_requests r WHERE r.post_id = p.id AND r.status != 'withdrawn') AS n_req,
    (SELECT COUNT(*) FROM partner_requests r WHERE r.post_id = p.id AND r.status = 'accepted') AS n_acc
    FROM partner_posts p LEFT JOIN members m ON m.id = p.member_id WHERE ${where} ORDER BY CASE p.status WHEN 'pending' THEN 0 ELSE 1 END, p.created_at DESC LIMIT 200`, ...args);
  const t = now();
  return { ok: true, available: true, on: await switchOn(env), items: rows.map(r => ({ ...boardOut(r), status: r.status, expired: r.status === "live" && String(r.expires_at) <= t,
    review_note: r.review_note, reviewed_by: r.reviewed_by, reviewed_at: r.reviewed_at || "", member: { company: r.m_company || "", email: r.m_email || "", plan: r.m_plan || "" },
    requests: Number(r.n_req) || 0, accepted: Number(r.n_acc) || 0 })) };
}
/* {status: live | rejected | closed, note} — a rejection states its reason (the member sees it) → {before, after} for the audit */
export async function adminReview(env, actor, id, b) {
  const status = line(b && b.status, 20), note = line(b && b.note, 500);
  if (!["live", "rejected", "closed"].includes(status)) throw E(422, "validation", "status: live | rejected | closed", { errors: [{ field: "status", code: "invalid" }] });
  if (status === "rejected" && note.length < 5) throw E(422, "validation", "اكتب سبب الرفض (يراه صاحب الإعلان) / write why it is rejected (the member sees it)", { errors: [{ field: "note", code: "required", msg: "≥ 5" }] });
  if (!(await storeOn(env))) throw E(503, "partners_off", "جداول الشراكات غير مطبّقة بعد / the partnership tables are not applied yet");
  if (!ID_RX.test(String(id))) throw E(404, "not_found", "الإعلان غير موجود / post not found");
  const p = await first(env, "SELECT * FROM partner_posts WHERE id = ?", id);
  if (!p || p.status === "deleted") throw E(404, "not_found", "الإعلان غير موجود / post not found");
  if (p.status === status) return { unchanged: true, before: { status }, after: { id, status } };
  if (status === "live" && String(p.expires_at) <= now()) throw E(409, "expired", "انتهى موعد هذا الإعلان / this post has expired");
  const t = now();
  await env.DB.prepare("UPDATE partner_posts SET status = ?, review_note = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?").bind(status, status === "rejected" ? note : "", line(actor, 254), t, t, id).run();
  if (status === "live") await mailMember(env, p.member_id, "partners-live-" + id, "نُشر إعلان الشراكة الخاص بك", "Your partnership post is live",
    `نشر فريق المنصة إعلانك «${p.title}» في «شراكات صناعية».\n\nستصلك رسالة عند وصول طلب انضمام.`, `The platform team published your post «${p.title}» in «Industrial partnerships».\n\nYou will get an e-mail when a join request arrives.`);
  if (status === "rejected") await mailMember(env, p.member_id, "partners-rej-" + id, "لم يُنشر إعلان الشراكة الخاص بك", "Your partnership post was not published",
    `لم ينشر فريق المنصة إعلانك «${p.title}».\n\nالسبب: ${note}`, `The platform team did not publish your post «${p.title}».\n\nReason: ${note}`);
  return { before: { status: p.status }, after: { id, status, ...(status === "rejected" ? { note } : {}) } };
}
/* the owner's switch {on: true | false} → {before, after} for the audit */
export async function adminSwitch(env, actor, b) {
  if (!b || typeof b.on !== "boolean") throw E(422, "validation", "on: true | false", { errors: [{ field: "on", code: "invalid" }] });
  if (!(await storeOn(env))) throw E(503, "partners_off", "جداول الشراكات غير مطبّقة بعد / the partnership tables are not applied yet");
  const before = await switchOn(env), t = now();
  await env.DB.prepare("INSERT INTO partner_settings (k, v, updated_at, updated_by) VALUES ('on', ?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
    .bind(b.on ? "1" : "0", t, line(actor, 254)).run();
  return { before: { on: before }, after: { on: b.on } };
}
