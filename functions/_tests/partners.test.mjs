// node --test functions/_tests/*.test.mjs — «شراكات صناعية» (functions/_lib/partners.js, schema/partners.sql; ported from Made in Egypt
// Gate, owner 2026-12-31). The owner's switch ships OFF (503 feature_off; no tables → 503 partners_off); the team reviews every post in
// /admin (audited); the board never shows the company; no contacts and no promised returns in any text; the plan's monthly posts
// (config/plans.json "partners"); an accepted request e-mails the team both companies to introduce them. D1 = node:sqlite with every
// schema/*.sql (twice: idempotent); Resend is mocked (never a real e-mail, never the network).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleAuth, activatePlan } from "../_lib/auth.js";
import { handleAdmin } from "../_lib/admin.js";
import { onRequest as partners } from "../api/me/partners/[[path]].js";
import { RETURNS_RX, tenderRef, toAscii, BRAND, dayEnd } from "../_lib/partners.js";

const P = "/api/me/partners", ADMIN = "owner@admin-mail.ae", YEAR = new Date(Date.now() + 365 * 864e5).toISOString();
const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; }, to(a) { return mail.filter(m => m.to[0] === a); } };
}
const rq = (path, { method = "GET", token, body } = {}) => new Request(ORIGIN + path, { method,
  headers: { "CF-Connecting-IP": "203.0.113.9", Origin: ORIGIN, ...(token ? { Authorization: "Bearer " + token } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
  body: body === undefined ? undefined : JSON.stringify(body) });
async function api(env, method, path, opts = {}) {
  const jobs = [], r = path.startsWith("/api/me/admin") ? await handleAdmin(rq(path, { method, ...opts }), env)
    : await partners({ request: rq(path, { method, ...opts }), env, waitUntil(p) { jobs.push(Promise.resolve(p).catch(() => null)); } });
  await Promise.all(jobs);
  return { status: r.status, data: await r.json().catch(() => null), headers: r.headers };
}
async function signIn(env, n, email) {
  await handleAuth(rq("/api/auth/request", { method: "POST", body: { email, lang: "ar" } }), env);
  const code = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
  const v = await (await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email, code } }), env)).json();
  assert.ok(v.token, "signed in " + email);
  return v.token;
}
async function member(env, n, email, plan, company) {
  assert.equal((await activatePlan(env, email, plan, YEAR)).ok, true);
  await env.DB.prepare("UPDATE members SET company = ? WHERE email = ?").bind(company || "Co " + email, email).run();
  return signIn(env, n, email);
}
const fresh = () => envOf({ RESEND_API_KEY: "re_test_dummy", ADMIN_EMAILS: ADMIN });
async function admin(env, n) { return signIn(env, n, ADMIN); }
async function switchOn(env, tk) { const r = await api(env, "POST", "/api/me/admin/partners/switch", { token: tk, body: { on: true } }); assert.equal(r.status, 200); }
const POST = { kind: "tender_alliance", title: "تحالف لمناقصة توريد كابلات ومحولات", body: "لدينا الكابلات ونبحث عن مصنع محولات يدخل معنا هذه المناقصة بالبنود التي لا ننتجها.",
  needs: "محولات توزيع 500 ك.ف.أ", offers: "كابلات جهد منخفض ومتوسط", sector: "electrical", region: "DXB", tender_ref: "/opportunity#et-cables-2027" };

test("schema/partners.sql is additive and idempotent; the switch ships OFF; no tables → partners_off", async () => {
  const sql = read("schema/partners.sql").split("\n").filter(l => !/^\s*--/.test(l)).join("\n");
  assert.doesNotMatch(sql, /\b(DROP|DELETE|UPDATE|REPLACE|ALTER|INSERT)\b/i);
  assert.equal((sql.match(/CREATE (TABLE|INDEX) IF NOT EXISTS/g) || []).length, 7);
  const n = net();
  try {
    const env = fresh(), tk = await member(env, n, "a1@co-one.ae", "premium");
    const st = await api(env, "GET", P + "/state");
    assert.equal(st.status, 200); assert.equal(st.data.on, false); assert.match(st.headers.get("Cache-Control"), /public, max-age=300/);
    const off = await api(env, "GET", P + "/board", { token: tk });
    assert.equal(off.status, 503); assert.equal(off.data.code, "feature_off");
    env.DB.db.exec("DROP TABLE partner_posts");
    assert.equal((await api(env, "GET", P + "/board", { token: tk })).data.code, "partners_off");
    assert.equal((await api(env, "GET", P + "/state")).data.on, false);
  } finally { n.restore(); }
});

test("the owner's switch: admin mailboxes only, audited; then signed out → 401", async () => {
  const n = net();
  try {
    const env = fresh(), tk = await member(env, n, "m1@co-one.ae", "strategic"), adm = await admin(env, n);
    assert.equal((await api(env, "POST", "/api/me/admin/partners/switch", { token: tk, body: { on: true } })).data.code, "not_admin");
    assert.equal((await api(env, "POST", "/api/me/admin/partners/switch", { token: adm, body: { on: "yes" } })).status, 422);
    await switchOn(env, adm);
    assert.equal((await api(env, "GET", P + "/state")).data.on, true);
    assert.equal((await api(env, "GET", "/api/me/admin/partners", { token: adm })).data.on, true);
    const a = env.DB.rows("SELECT * FROM admin_audit WHERE action = 'partner_switch'");
    assert.equal(a.length, 1); assert.equal(a[0].actor, ADMIN); assert.equal(JSON.parse(a[0].after_json).on, true);
    assert.equal((await api(env, "GET", P + "/board")).status, 401);
    await api(env, "POST", "/api/me/admin/partners/switch", { token: adm, body: { on: false } });
    assert.equal((await api(env, "GET", P + "/board", { token: tk })).data.code, "feature_off");
  } finally { n.restore(); }
});

test("a post waits for the team; the board shows it only once live, without the company; the team is e-mailed; every review audited", async () => {
  const n = net();
  try {
    const env = fresh(), adm = await admin(env, n); await switchOn(env, adm);
    const a = await member(env, n, "p1@cable-works.ae", "premium", "Cable Works LLC"), b = await member(env, n, "p2@other-co.ae", "basic");
    n.mail.length = 0;
    const r = await api(env, "POST", P, { token: a, body: POST });
    assert.equal(r.status, 201); assert.equal(r.data.post.status, "pending"); assert.equal(r.data.state.used, 1); assert.equal(r.data.state.allowance, 5);
    assert.ok(n.to(ADMIN).some(m => /إعلان شراكة جديد/.test(m.subject)));
    assert.equal((await api(env, "GET", P + "/board", { token: b })).data.items.length, 0);
    const q = await api(env, "GET", "/api/me/admin/partners?status=pending", { token: adm });
    assert.equal(q.status, 200); assert.equal(q.data.items.length, 1); assert.equal(q.data.items[0].member.company, "Cable Works LLC");
    const id = r.data.post.id;
    assert.equal((await api(env, "POST", "/api/me/admin/partners/" + id, { token: adm, body: { status: "rejected", note: "x" } })).status, 422); // a rejection states its reason
    assert.equal((await api(env, "POST", "/api/me/admin/partners/" + id, { token: a, body: { status: "live" } })).data.code, "not_admin");
    n.mail.length = 0;
    assert.equal((await api(env, "POST", "/api/me/admin/partners/" + id, { token: adm, body: { status: "live" } })).status, 200);
    assert.ok(n.to("p1@cable-works.ae").some(m => /نُشر إعلان الشراكة/.test(m.subject)));
    const board = await api(env, "GET", P + "/board", { token: b });
    assert.equal(board.data.items.length, 1);
    assert.doesNotMatch(JSON.stringify(board.data), /Cable Works|p1@cable-works|"member_id"|"member"/); // never the company, the e-mail or the member
    assert.equal(board.data.items[0].tender_ref, "/opportunity#et-cables-2027"); assert.equal(board.data.items[0].region, "DXB");
    assert.equal((await api(env, "GET", P + "/board?kind=capacity_offer", { token: b })).data.items.length, 0);
    assert.equal((await api(env, "GET", P + "/board?region=AUH", { token: b })).data.items.length, 0);
    assert.equal((await api(env, "GET", P + "/board?q=" + encodeURIComponent("محولات"), { token: b })).data.items.length, 1);
    assert.equal((await api(env, "GET", P + "/board", { token: a })).data.items[0].own, true);
    assert.equal(env.DB.rows("SELECT * FROM admin_audit WHERE action = 'partner_review'").length, 1);
    /* rejected → the member sees the reason in his posts */
    const r2 = await api(env, "POST", P, { token: a, body: { ...POST, title: "تحالف ثانٍ لمناقصة محطات التحويل" } });
    assert.equal((await api(env, "POST", "/api/me/admin/partners/" + r2.data.post.id, { token: adm, body: { status: "rejected", note: "التفاصيل غير كافية" } })).status, 200);
    const mine = await api(env, "GET", P, { token: a });
    assert.equal(mine.data.posts.find(p => p.id === r2.data.post.id).review_note, "التفاصيل غير كافية");
  } finally { n.restore(); }
});

test("contacts, links and promised returns are refused; another site's link is not a tender reference; a past closing day is refused", async () => {
  const n = net();
  try {
    const env = fresh(), adm = await admin(env, n); await switchOn(env, adm);
    const a = await member(env, n, "c1@co-one.ae", "strategic");
    for (const [field, v, code] of [["body", "اتصلوا بنا على 0501234567 للاتفاق على الشراكة بسرعة والتفاصيل كلها", "contact_in_text"], ["offers", "sales@cables.example.com", "contact_in_text"],
      ["body", "شراكة في مصنع ألبان بعائد سنوي 40% مضمون للشريك وأرباح شهرية ثابتة لكل المستثمرين", "no_returns"], ["needs", "أرباح مضمونة", "no_returns"], ["title", "Join us ROI 40% guaranteed", "no_returns"]]) {
      const r = await api(env, "POST", P, { token: a, body: { ...POST, [field]: v } });
      assert.equal(r.status, 422, field + " " + v); assert.equal(r.data.code, code, field + " " + v);
    }
    let r = await api(env, "POST", P, { token: a, body: { ...POST, tender_ref: "https://other.example.com/opportunity#1" } });
    assert.equal(r.status, 422); assert.equal(r.data.errors[0].field, "tender_ref");
    assert.equal((await api(env, "POST", P, { token: a, body: { ...POST, closing: "2001-01-01" } })).data.errors[0].code, "past");
    assert.equal((await api(env, "POST", P, { token: a, body: { ...POST, region: "XXX" } })).data.errors[0].field, "region");
    r = await api(env, "POST", P, { token: a, body: { ...POST, closing: "2099-03-10" } });
    assert.equal(r.status, 201); assert.equal(r.data.post.expires_at, "2099-03-10T19:59:59.999Z"); // the end of the closing day in the UAE
    assert.equal((await api(env, "GET", P, { token: a })).data.posts.length, 1); // refused texts were never stored
  } finally { n.restore(); }
});

test("the plan: profile 0 → 403 plan and a locked board; basic 2 a month → the third is 429", async () => {
  const n = net();
  try {
    const env = fresh(), adm = await admin(env, n); await switchOn(env, adm);
    const pr = await member(env, n, "l1@co-one.ae", "profile");
    assert.equal((await api(env, "POST", P, { token: pr, body: POST })).data.code, "plan");
    const locked = await api(env, "GET", P + "/board", { token: pr });
    assert.equal(locked.data.locked, true); assert.equal(locked.data.items, undefined);
    const bs = await member(env, n, "l2@co-two.ae", "basic");
    assert.equal((await api(env, "POST", P, { token: bs, body: POST })).status, 201);
    assert.equal((await api(env, "POST", P, { token: bs, body: { ...POST, title: "تحالف ثانٍ لمناقصة محطات" } })).status, 201);
    const third = await api(env, "POST", P, { token: bs, body: { ...POST, title: "تحالف ثالث لمناقصة مختلفة" } });
    assert.equal(third.status, 429); assert.equal(third.data.code, "partners_limit");
  } finally { n.restore(); }
});

test("ask → the poster sees the message without the name → accept → the requester is told, the team gets both companies to introduce", async () => {
  const n = net();
  try {
    const env = fresh(), adm = await admin(env, n); await switchOn(env, adm);
    const a = await member(env, n, "j1@poster-co.ae", "premium", "Poster Co"), b = await member(env, n, "j2@asker-co.ae", "premium", "Asker Co"), c = await member(env, n, "j3@third-co.ae", "basic", "Third Co");
    const id = (await api(env, "POST", P, { token: a, body: POST })).data.post.id, MSG = "لدينا خط محولات جاهز ونستطيع تغطية هذه البنود";
    assert.equal((await api(env, "POST", `${P}/${id}/request`, { token: b, body: { message: MSG } })).status, 404); // not live yet
    await api(env, "POST", "/api/me/admin/partners/" + id, { token: adm, body: { status: "live" } });
    assert.equal((await api(env, "POST", `${P}/${id}/request`, { token: a, body: { message: "هذا إعلاني ولا ينبغي أن أطلب" } })).data.code, "own_post");
    assert.equal((await api(env, "POST", `${P}/${id}/request`, { token: b, body: { message: "راسلني واتساب 0509876543 ونتفق" } })).data.code, "contact_in_text");
    assert.equal((await api(env, "POST", `${P}/${id}/request`, { token: b, body: { message: "قصيرة" } })).status, 422);
    n.mail.length = 0;
    const r = await api(env, "POST", `${P}/${id}/request`, { token: b, body: { message: MSG } });
    assert.equal(r.status, 201);
    assert.ok(n.to("j1@poster-co.ae").some(m => /طلب انضمام جديد/.test(m.subject)));
    assert.doesNotMatch(JSON.stringify(n.to("j1@poster-co.ae")), /Asker Co|j2@asker/);
    assert.equal((await api(env, "POST", `${P}/${id}/request`, { token: b, body: { message: "مرة ثانية لنفس الإعلان" } })).data.code, "already_asked");
    assert.equal((await api(env, "GET", P + "/board", { token: b })).data.items[0].asked, true);
    let mine = await api(env, "GET", P, { token: a });
    assert.equal(mine.data.posts[0].requests.length, 1); assert.equal(mine.data.posts[0].requests[0].message, MSG); assert.equal(mine.data.posts[0].requests[0].company, ""); // the name only after acceptance
    const rid = r.data.request.id;
    assert.equal((await api(env, "POST", `${P}/requests/${rid}`, { token: b, body: { action: "accept" } })).status, 404); // only the poster accepts
    n.mail.length = 0;
    assert.equal((await api(env, "POST", `${P}/requests/${rid}`, { token: a, body: { action: "accept" } })).data.status, "accepted");
    const intro = n.to(ADMIN).find(m => /عرّف شريكين/.test(m.subject));
    assert.ok(intro); assert.match(intro.text, /Poster Co <j1@poster-co\.ae>/); assert.match(intro.text, /Asker Co <j2@asker-co\.ae>/);
    assert.ok(n.to("j2@asker-co.ae").some(m => /وافق على طلبك/.test(m.subject)));
    mine = await api(env, "GET", P, { token: a });
    assert.equal(mine.data.posts[0].requests[0].company, "Asker Co");
    assert.equal((await api(env, "GET", P, { token: b })).data.sent[0].status, "accepted");
    assert.equal((await api(env, "POST", `${P}/requests/${rid}`, { token: a, body: { action: "decline" } })).status, 409);
    /* a second asker withdraws while sent; a declined one is told */
    const r3 = await api(env, "POST", `${P}/${id}/request`, { token: c, body: { message: "نوفر محولات جافة بقدرات مختلفة" } });
    assert.equal((await api(env, "POST", `${P}/requests/${r3.data.request.id}`, { token: c, body: { action: "withdraw" } })).data.status, "withdrawn");
    assert.equal((await api(env, "POST", `${P}/requests/${r3.data.request.id}`, { token: c, body: { action: "withdraw" } })).status, 409);
    assert.equal((await api(env, "GET", P, { token: a })).data.posts[0].requests.length, 1); // a withdrawn request leaves the poster's list
  } finally { n.restore(); }
});

test("decline tells the requester; close and delete my own post; another member's id is not found", async () => {
  const n = net();
  try {
    const env = fresh(), adm = await admin(env, n); await switchOn(env, adm);
    const a = await member(env, n, "d1@co-one.ae", "premium"), b = await member(env, n, "d2@co-two.ae", "premium");
    const id = (await api(env, "POST", P, { token: a, body: POST })).data.post.id;
    await api(env, "POST", "/api/me/admin/partners/" + id, { token: adm, body: { status: "live" } });
    const rid = (await api(env, "POST", `${P}/${id}/request`, { token: b, body: { message: "نقدم خط إنتاج محولات بطاقة متاحة" } })).data.request.id;
    n.mail.length = 0;
    assert.equal((await api(env, "POST", `${P}/requests/${rid}`, { token: a, body: { action: "decline" } })).data.status, "declined");
    assert.ok(n.to("d2@co-two.ae").some(m => /اعتذر عن طلبك/.test(m.subject)));
    assert.equal(n.to(ADMIN).length, 0);
    assert.equal((await api(env, "DELETE", `${P}/${id}`, { token: b })).status, 404);
    assert.equal((await api(env, "POST", `${P}/${id}`, { token: a, body: { action: "close" } })).data.status, "closed");
    assert.equal((await api(env, "GET", P + "/board", { token: b })).data.items.length, 0);
    assert.equal((await api(env, "DELETE", `${P}/${id}`, { token: a })).data.status, "deleted");
    assert.equal((await api(env, "GET", P, { token: a })).data.posts.length, 0);
    assert.equal((await api(env, "GET", "/api/me/admin/partners", { token: adm })).data.items.length, 0);
  } finally { n.restore(); }
});

test("RETURNS_RX catches promised returns, not ordinary numbers (Made in Egypt Gate's cases)", () => {
  for (const s of ["عائد متوقع 30-50% سنوياً", "ROI 40%", "أرباح مضمونة", "20% أرباح شهرية", "guaranteed return", "ربح 25 في المية"]) assert.ok(RETURNS_RX.test(toAscii(s)), s);
  for (const s of ["محولات 500 ك.ف.أ", "خصم 10% على الكميات الكبيرة", "نسبة المكون المحلي 40%", "طاقة 70% متاحة"]) assert.ok(!RETURNS_RX.test(toAscii(s)), s);
});

test("tenderRef keeps this site's tender / RFQ pages only; dayEnd is the end of the UAE day", () => {
  assert.equal(tenderRef("https://madeinuaegate.ae/opportunity#ETabc-12?x"), "/opportunity#etabc-12-x");
  assert.equal(tenderRef("https://www.madeinuaegate.ae/opportunity.html#rfq-9"), "/opportunity#rfq-9");
  assert.equal(tenderRef("/opportunity#in3"), "/opportunity#in3");
  assert.equal(tenderRef("opportunity.html#ET%20abc"), "/opportunity#et-abc");
  assert.equal(tenderRef("https://evil.example/opportunity#x"), null);
  assert.equal(tenderRef("/admin#x"), null);
  assert.equal(tenderRef("/opportunity"), null);
  assert.equal(tenderRef("/opportunity#"), null);
  assert.equal(tenderRef(""), "");
  assert.equal(dayEnd("2027-01-31"), "2027-01-31T19:59:59.999Z");
});

test("the monthly posts by plan are config/plans.json's «partners» field", () => {
  const cfg = JSON.parse(read("config/plans.json"));
  for (const p of cfg.plans) assert.equal(BRAND.posts[p.key], p.partners, p.key);
  assert.equal(BRAND.posts.visitor, 0);
  assert.deepEqual(BRAND.paid, cfg.plans.filter(p => p.lv >= 2).map(p => p.key));
});
