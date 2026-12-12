// The Industrial Intelligence Center's members-only opportunities (owner 2026-12-12): GET /api/intel/opps.
//   - who: visitor 401, profile / basic 403 (open decision), an ended plan 403 plan_expired; premium = the GCC, partner = GCC +
//     Africa, strategic = the world (config/intel-access.json); an unknown country is never shown;
//   - what: only reviewed, published, not hidden records; never the source address, the reviewer, the inferred-from record or the
//     dedup key; contacts only when checked against the source; an AI or potential-supply record says it is an estimate;
//   - the deadline status, the verification dates, the filters, the paging and the rate limit.
// D1 = node:sqlite with every schema/*.sql (pay-helpers.mjs); fetch is mocked (never a real e-mail).
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleAuth, activatePlan } from "../_lib/auth.js";
import { handleIntelOpps, statusOf, certaintyOf, allowedCountries } from "../_lib/intel-opps.js";
import { onRequest as route } from "../api/intel/[[path]].js";

function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; } };
}
const rq = (path, { method = "GET", token, ip = "203.0.113.7" } = {}) => new Request(ORIGIN + path, { method,
  headers: { "CF-Connecting-IP": ip, ...(token ? { Authorization: "Bearer " + token } : {}) } });
async function signIn(env, n, email, plan, until) {
  if (plan) assert.equal((await activatePlan(env, email, plan, until || new Date(Date.now() + 365 * 864e5).toISOString())).ok, true);
  await handleAuth(new Request(ORIGIN + "/api/auth/request", { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.7", "Content-Type": "application/json" }, body: JSON.stringify({ email, lang: "ar" }) }), env);
  const code = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
  const v = await (await handleAuth(new Request(ORIGIN + "/api/auth/verify", { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.7", "Content-Type": "application/json" }, body: JSON.stringify({ email, code }) }), env)).json();
  assert.ok(v.token, "signed in");
  return v.token;
}
const G = async (env, qs, o) => { const r = await handleIntelOpps(rq("/api/intel/opps" + (qs || ""), o), env); let j = null; try { j = await r.json(); } catch (e) { /* HEAD */ } return { status: r.status, j, h: r.headers, raw: j ? JSON.stringify(j) : "" }; };

const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const T = new Date().toISOString();
/* test records only (the tables are empty on the live site until the team publishes real ones) */
function seed(env) {
  const ins = env.DB.db.prepare("INSERT INTO intel_opps (id, kind, basis, confidence, source_id, ref, title_ar, title_en, entity_ar, country, published, closing, source_url, derived_from, review, reviewed_by, hidden, dedup_key, created_at, updated_at) VALUES (?, ?, ?, ?, 'src', ?, ?, ?, 'جهة اختبار', ?, '2026-12-01', ?, 'https://source.example/secret-link', ?, ?, 'reviewer@team.example', ?, ?, ?, ?)");
  const rows = [
    ["ae1", "gov-tender", "source", 100, "R-1", "توريد كابلات", "Cable supply", "AE", day(30), "", "published", 0],
    ["sa1", "private-rfq", "source", 100, "R-2", "طلب سعر حديد تسليح", "Rebar RFQ", "SA", day(3), "", "published", 0],
    ["sa2", "supply", "ai_inferred", 60, "", "احتياج متوقع لخرسانة", "Expected concrete need", "SA", "", "ae1", "published", 0],
    ["eg1", "gov-tender", "source", 100, "R-3", "مناقصة مصرية", "Egypt tender", "EG", day(20), "", "published", 0],
    ["ke1", "gov-tender", "source", 100, "R-4", "مناقصة كينيا", "Kenya tender", "KE", day(20), "", "published", 0],
    ["de1", "intl", "source", 100, "R-5", "مناقصة ألمانية", "German tender", "DE", day(20), "", "published", 0],
    ["xx1", "intl", "source", 100, "R-6", "دولة غير معروفة", "Unknown country", "XX", day(20), "", "published", 0],
    ["ae-old", "gov-tender", "source", 100, "R-7", "مناقصة منتهية", "Closed tender", "AE", day(-2), "", "published", 0],
    ["ae-pend", "gov-tender", "source", 100, "R-8", "لم تراجع بعد", "Not reviewed", "AE", day(30), "", "pending", 0],
    ["ae-hid", "gov-tender", "source", 100, "R-9", "مخفية", "Hidden", "AE", day(30), "", "published", 1],
    ["ae-ref", "gov-tender", "source", 100, "R-10", "مرفوضة", "Refused", "AE", day(30), "", "refused", 0],
  ];
  for (const r of rows) ins.run(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], "dk-" + r[0], T, T);
  const det = env.DB.db.prepare("INSERT INTO intel_opp_detail (opp_id, quantity, unit, specs_ar, delivery_ar, contact_name, contact_email, contact_phone, contact_checked, verify_state, verified_on, outcome, supply_level, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
  det.run("sa1", "500", "طن", "قطر 16 مم", "الرياض", "إدارة المشتريات", "buy@entity.example", "+966 11 000 0000", 1, "verified", "2026-12-10", "", "confirmed", T);
  det.run("ae1", "", "", "", "", "اسم غير مؤكد", "unchecked@entity.example", "+971 0", 0, "checking", "", "", "", T);
  det.run("sa2", "", "", "", "", "", "", "", 0, "new", "", "", "potential", T);
  det.run("eg1", "", "", "", "", "", "", "", 0, "verified", "2026-12-09", "awarded", "", T);
}
const ids = (j) => j.items.map((x) => x.id).sort();

test("/api/intel/opps: visitor 401, profile and basic 403, an ended plan 403 plan_expired; no record in any refusal", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    seed(env);
    let r = await G(env, "");
    assert.equal(r.status, 401); assert.equal(r.j.code, "unauthorized"); assert.equal(r.j.register, "register.html#plans");
    r = await G(env, "", { token: "v2.bad.token.1.x" }); assert.equal(r.status, 401);
    for (const p of ["profile", "basic"]) {
      const t = await signIn(env, n, p + "@f.ae", p);
      r = await G(env, "", { token: t }); assert.equal(r.status, 403, p); assert.equal(r.j.code, "plan", p);
      assert.ok(!r.raw.includes("كابلات") && !r.raw.includes("source.example"), p);
    }
    const te = await signIn(env, n, "late@f.ae", "premium");
    env.DB.db.prepare("UPDATE members SET plan_until = '2020-01-01T00:00:00.000Z' WHERE email = 'late@f.ae'").run();
    r = await G(env, "", { token: te }); assert.equal(r.status, 403); assert.equal(r.j.code, "plan_expired");
    assert.equal((await handleIntelOpps(rq("/api/intel/opps", { method: "POST" }), env)).status, 405);
    assert.equal((await handleIntelOpps(rq("/api/intel/opps"), { AUTH_SECRET: "x" })).status, 503);
    assert.equal((await handleIntelOpps(rq("/api/intel/opps"), { DB: env.DB })).status, 503);
  } finally { n.restore(); }
});

test("/api/intel/opps: premium = the GCC, partner = GCC + Africa, strategic = the world; never unpublished, hidden or unknown", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    seed(env);
    const tq = await signIn(env, n, "premium@f.ae", "premium");
    let r = await G(env, "", { token: tq });
    assert.equal(r.status, 200); assert.deepEqual(r.j.scopes, ["gcc"]);
    assert.deepEqual(ids(r.j), ["ae-old", "ae1", "sa1", "sa2"]);                   // not Egypt (Africa), Kenya, Germany or XX
    assert.equal(r.j.total, 4); assert.equal(r.j.countries.length, 6);
    assert.deepEqual(r.j.regions.map((x) => x.key), ["middle_east"]);
    assert.equal(r.h.get("Cache-Control"), "private, max-age=300"); assert.equal(r.h.get("Vary"), "Authorization");
    r = await G(env, "?country=EG", { token: tq }); assert.equal(r.j.total, 0);   // asking for a country outside the plan gives nothing
    const tp = await signIn(env, n, "partner@f.ae", "partner");
    r = await G(env, "", { token: tp }); assert.deepEqual(ids(r.j), ["ae-old", "ae1", "eg1", "ke1", "sa1", "sa2"]);
    assert.deepEqual(r.j.regions.map((x) => x.key).sort(), ["africa", "middle_east"]);
    const ts = await signIn(env, n, "strategic@f.ae", "strategic");
    r = await G(env, "", { token: ts }); assert.deepEqual(ids(r.j), ["ae-old", "ae1", "de1", "eg1", "ke1", "sa1", "sa2"]);
    assert.equal(r.j.countries.length, 151);
  } finally { n.restore(); }
});

test("/api/intel/opps: no source address, reviewer or inferred-from record; contacts only when checked; estimates say so", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    seed(env);
    const ts = await signIn(env, n, "strategic2@f.ae", "strategic");
    const r = await G(env, "", { token: ts });
    for (const bad of ["source.example", "secret-link", "reviewer@team", "dk-", "unchecked@entity", "اسم غير مؤكد", "derived_from", "source_url", "reviewed_by", "dedup_key"]) assert.ok(!r.raw.includes(bad), bad);
    const by = Object.fromEntries(r.j.items.map((x) => [x.id, x]));
    assert.equal(by.sa1.certainty, "confirmed"); assert.equal(by.sa1.confidence, null); assert.equal(by.sa1.has_source_link, true);
    assert.deepEqual(by.sa1.contact, { name: "إدارة المشتريات", email: "buy@entity.example", phone: "+966 11 000 0000" });
    assert.equal(by.sa1.quantity, "500"); assert.equal(by.sa1.unit, "طن"); assert.equal(by.sa1.delivery_ar, "الرياض");
    assert.equal(by.sa1.verify, "verified"); assert.equal(by.sa1.verified_on, "2026-12-10"); assert.equal(by.sa1.collected_on, T.slice(0, 10));
    assert.equal(by.sa1.status, "closing_soon");
    assert.equal(by.ae1.contact, undefined); assert.equal(by.ae1.verify, "checking"); assert.equal(by.ae1.status, "open");
    assert.equal(by.sa2.certainty, "estimated"); assert.equal(by.sa2.confidence, 60); assert.equal(by.sa2.supply_level, "potential");
    assert.equal(by.sa2.status, "no_deadline");
    assert.equal(by.eg1.status, "awarded"); assert.equal(by["ae-old"].status, "closed"); assert.equal(by["ae-old"].verify, "new");
    assert.equal(by.de1.quantity, undefined);                                    // no detail row: only the intel_opps fields
  } finally { n.restore(); }
});

test("/api/intel/opps: filters (region, country, kind, status, words), paging and the rate limit", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    seed(env);
    const ts = await signIn(env, n, "strategic3@f.ae", "strategic");
    const q = async (s) => ids((await G(env, s, { token: ts })).j);
    assert.deepEqual(await q("?region=middle_east"), ["ae-old", "ae1", "eg1", "sa1", "sa2"]);
    assert.deepEqual(await q("?region=africa"), ["eg1", "ke1"]);
    assert.deepEqual(await q("?country=sa"), ["sa1", "sa2"]);
    assert.deepEqual(await q("?kind=private-rfq"), ["sa1"]);
    assert.deepEqual(await q("?status=open"), ["ae1", "de1", "ke1"]);
    assert.deepEqual(await q("?status=closing_soon"), ["sa1"]);
    assert.deepEqual(await q("?status=closed"), ["ae-old"]);
    assert.deepEqual(await q("?status=awarded"), ["eg1"]);
    assert.deepEqual(await q("?status=no_deadline"), ["sa2"]);
    assert.deepEqual(await q("?q=" + encodeURIComponent("حديد")), ["sa1"]);
    assert.deepEqual(await q("?q=" + encodeURIComponent("100%_")), []);         // LIKE wildcards are plain text
    assert.deepEqual(await q("?region=nowhere&kind=bogus&status=bogus"), ["ae-old", "ae1", "de1", "eg1", "ke1", "sa1", "sa2"]);
    let r = await G(env, "?page=2", { token: ts }); assert.equal(r.j.page, 2); assert.deepEqual(r.j.items, []); assert.equal(r.j.total, 7);
    const tq = await signIn(env, n, "premium-rl@f.ae", "premium");
    let last = 0; for (let i = 0; i < 61; i++) last = (await G(env, "", { token: tq })).status;
    assert.equal(last, 429);
  } finally { n.restore(); }
});

test("intel opps helpers and the route", async () => {
  assert.equal(statusOf("2026-12-20", "", "2026-12-12"), "open");
  assert.equal(statusOf("2026-12-19", "", "2026-12-12"), "closing_soon");
  assert.equal(statusOf("2026-12-12", "", "2026-12-12"), "closing_soon");
  assert.equal(statusOf("2026-12-11", "", "2026-12-12"), "closed");
  assert.equal(statusOf("", "", "2026-12-12"), "no_deadline");
  assert.equal(statusOf("2027-01-01", "cancelled", "2026-12-12"), "cancelled");
  assert.equal(certaintyOf("source", ""), "confirmed"); assert.equal(certaintyOf("source", "potential"), "estimated");
  assert.equal(certaintyOf("ai_inferred", "confirmed"), "estimated");
  assert.deepEqual(allowedCountries("premium", "africa", ""), []);
  assert.deepEqual(allowedCountries("partner", "africa", "EG"), ["EG"]);
  assert.deepEqual(allowedCountries("basic", "", ""), []);
  const r = await route({ request: rq("/api/intel/other"), env: {} }); assert.equal(r.status, 404);
  const r2 = await route({ request: rq("/api/intel/opps/"), env: {} }); assert.equal(r2.status, 503);
});

test("intel opps: country names reach the answer", async () => {
  const { default: D } = await import("../_lib/regions-data.js");
  const sa = D.countries.find((c) => c.code === "SA");
  assert.equal(sa.name_en, "Saudi Arabia"); assert.ok(sa.name_ar.length > 0);
});
