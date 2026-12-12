// The World Bank's procurement notices (owner 2026-12-12) and the team's review:
//   - the mapping: Middle East countries only (codes, ISO3 and the World Bank's names), past deadlines and old notices dropped, no
//     title / id → nothing; the kinds; dates in the dataset's forms; only a worldbank.org address kept (server side);
//   - the SQL: pending, never an update, quotes escaped, a job row;
//   - the review: admin only; publish → members with the plan see it with the credit, verified today; refuse → nobody sees it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleAuth, activatePlan } from "../_lib/auth.js";
import { countryOf, day, kindOf, toRecord, rowsOf, toSql, marketOf, SOURCE_ID, CREDIT } from "../_lib/intel-worldbank.js";
import { handleIntelOpps } from "../_lib/intel-opps.js";
import { handleAdmin } from "../_lib/admin.js";

const T0 = "2026-12-12";
const N = (o) => ({ id: "OP00412345", bid_description: "Supply of water pumps", country_code: "JO", country_name: "Jordan", notice_type: "Invitation for Bids",
  procurement_method: "Request for Bids", procurement_category: "Goods", sector: "Water", project_id: "P123456", publication_date: "2026-12-01T00:00:00",
  deadline_date: "2027-01-15T00:00:00", url: "https://projects.worldbank.org/en/projects-operations/procurement-detail/OP00412345", ...o });

test("World Bank mapping: countries, dates, kinds", () => {
  assert.equal(countryOf({ country_code: "SA" }), "SA");
  assert.equal(countryOf({ country_code: "EGY" }), "EG");
  assert.equal(countryOf({ country_name: "Yemen, Republic of" }), "YE");
  assert.equal(countryOf({ country_name: "Türkiye" }), "TR");
  assert.equal(countryOf({ country_name: "West Bank and Gaza" }), "PS");
  assert.equal(countryOf({ country_code: "KE", country_name: "Kenya" }), "KE");  // widened 2026-12-12 to every country of ours
  assert.equal(countryOf({ country_code: "NGA" }), "NG");
  assert.equal(countryOf({ country_name: "Congo, Democratic Republic of" }), "CD");
  assert.equal(countryOf({ country_name: "Côte d'Ivoire" }), "CI");
  assert.equal(countryOf({ country_code: "RU", country_name: "Russian Federation" }), "");   // not one of ours
  assert.equal(countryOf({}), "");
  assert.equal(day("2026-12-05T10:00:00Z"), "2026-12-05"); assert.equal(day("05-Dec-2026"), "2026-12-05"); assert.equal(day("Dec 5, 2026"), "2026-12-05");
  assert.equal(day("12/05/2026"), "2026-12-05"); assert.equal(day("soon"), ""); assert.equal(day(""), ""); assert.equal(day("2026-13-40"), "");
  assert.equal(kindOf("Contract Award"), "award"); assert.equal(kindOf("General Procurement Notice"), "project");
  assert.equal(kindOf("Request for Expression of Interest"), "gov-tender"); assert.equal(kindOf(""), "gov-tender");
  assert.deepEqual(rowsOf({ data: [1] }), [1]); assert.deepEqual(rowsOf([2]), [2]); assert.deepEqual(rowsOf({ x: 1 }), []); assert.deepEqual(rowsOf(null), []);
});

test("World Bank mapping: what is kept, and nothing invented", () => {
  const r = toRecord(N(), T0);
  assert.equal(r.opp.id, "wb-OP00412345"); assert.equal(r.opp.country, "JO"); assert.equal(r.opp.market, "arab"); assert.equal(r.opp.kind, "gov-tender");
  assert.equal(r.opp.review, "pending"); assert.equal(r.opp.basis, "source"); assert.equal(r.opp.source_id, SOURCE_ID);
  assert.equal(r.opp.title_en, "Supply of water pumps"); assert.equal(r.opp.entity_en, ""); assert.equal(r.opp.value, null);
  assert.equal(r.opp.published, "2026-12-01"); assert.equal(r.opp.closing, "2027-01-15"); assert.match(r.opp.summary_en, /P123456/);
  assert.equal(r.detail.verify_state, "new"); assert.equal(r.detail.outcome, "");
  assert.equal(toRecord(N({ country_code: "SA" }), T0).opp.market, "gulf"); assert.equal(toRecord(N({ country_code: "AE" }), T0).opp.market, "local");
  assert.equal(toRecord(N({ deadline_date: "2026-12-01" }), T0), null);                                   // closed
  assert.equal(toRecord(N({ deadline_date: "", publication_date: "2026-08-01" }), T0), null);             // old, no deadline
  assert.ok(toRecord(N({ deadline_date: "", publication_date: "2026-11-20" }), T0));
  assert.equal(toRecord(N({ notice_type: "Contract Award", deadline_date: "" }), T0).detail.outcome, "awarded");
  assert.equal(toRecord(N({ country_code: "KE", country_name: "Kenya" }), T0).opp.market, "africa");
  assert.equal(toRecord(N({ country_code: "XX", country_name: "Nowhere" }), T0), null);
  assert.equal(toRecord(N({ bid_description: " " }), T0), null);
  assert.equal(toRecord(N({ id: "x'; DROP" }), T0), null);
  assert.equal(toRecord(N({ url: "https://evil.example/x" }), T0).opp.source_url, "");
});

test("World Bank SQL: new records only, pending, quotes escaped", () => {
  const sql = toSql([toRecord(N({ bid_description: "Pumps for O'Brien station" }), T0)], "2026-12-12T03:30:00.000Z", 1234);
  assert.match(sql, /INSERT OR IGNORE INTO intel_opps/); assert.match(sql, /INSERT OR IGNORE INTO intel_opp_detail/);
  assert.match(sql, /O''Brien/); assert.ok(!/(^|;\s*)(UPDATE|DELETE)\s/im.test(sql));
  assert.match(sql, /INSERT INTO intel_jobs .*'world-bank-procurement-notices'.*1234/);
  const env = envOf(); env.DB.db.exec(sql); env.DB.db.exec(sql);                                           // runs on the real schema, twice
  assert.equal(env.DB.rows("SELECT COUNT(*) AS n FROM intel_opps")[0].n, 1);
  assert.equal(env.DB.rows("SELECT review FROM intel_opps")[0].review, "pending");
});

function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; } };
}
const rq = (path, { method = "GET", token, body } = {}) => new Request(ORIGIN + path, { method,
  headers: { "CF-Connecting-IP": "203.0.113.9", Origin: ORIGIN, ...(token ? { Authorization: "Bearer " + token } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
  body: body === undefined ? undefined : JSON.stringify(body) });
async function signIn(env, n, email, plan) {
  if (plan) assert.equal((await activatePlan(env, email, plan, new Date(Date.now() + 365 * 864e5).toISOString())).ok, true);
  await handleAuth(rq("/api/auth/request", { method: "POST", body: { email, lang: "ar" } }), env);
  const code = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
  const v = await (await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email, code } }), env)).json();
  assert.ok(v.token); return v.token;
}

test("review: admin only; publish shows it to the plan's members with the credit; refuse hides it", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", ADMIN_EMAILS: "boss@platform.ae" }), n = net();
  try {
    const today = new Date().toISOString().slice(0, 10), far = new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10);
    env.DB.db.exec(toSql([toRecord(N({ country_code: "SA", deadline_date: far }), today), toRecord(N({ id: "OP2", country_code: "SA", deadline_date: far }), today)], new Date().toISOString(), 2));
    const tq = await signIn(env, n, "premium@f.ae", "premium");
    const seen = async () => (await (await handleIntelOpps(rq("/api/intel/opps", { token: tq }), env)).json()).items;
    assert.equal((await seen()).length, 0);                                                                  // pending: nobody sees it
    const tm = await signIn(env, n, "strategic@f.ae", "strategic");
    assert.equal((await handleAdmin(rq("/api/me/admin/intel", { token: tm }), env)).status, 403);             // a member is not the team
    assert.equal((await handleAdmin(rq("/api/me/admin/intel/wb-OP00412345/publish", { method: "POST", token: tm, body: {} }), env)).status, 403);
    const ta = await signIn(env, n, "boss@platform.ae");
    let j = await (await handleAdmin(rq("/api/me/admin/intel", { token: ta }), env)).json();
    assert.equal(j.counts.pending, 2); assert.equal(j.items[0].credit, CREDIT); assert.match(j.items[0].source_url, /^https:\/\/projects\.worldbank\.org\//);
    let r = await handleAdmin(rq("/api/me/admin/intel/wb-OP00412345/publish", { method: "POST", token: ta, body: {} }), env);
    assert.equal(r.status, 200);
    r = await handleAdmin(rq("/api/me/admin/intel/wb-OP2/refuse", { method: "POST", token: ta, body: {} }), env); assert.equal(r.status, 200);
    assert.equal((await handleAdmin(rq("/api/me/admin/intel/wb-nope/publish", { method: "POST", token: ta, body: {} }), env)).status, 404);
    const items = await seen();
    assert.deepEqual(items.map((x) => x.id), ["wb-OP00412345"]);
    assert.equal(items[0].credit, CREDIT); assert.equal(items[0].verify, "verified"); assert.equal(items[0].verified_on, today);
    assert.ok(!JSON.stringify(items).includes("worldbank.org/en/projects"));                                  // the source address stays server side
    const audit = env.DB.rows("SELECT action FROM admin_audit ORDER BY rowid").map((x) => x.action);
    assert.ok(audit.includes("intel_publish") && audit.includes("intel_refuse"));
    j = await (await handleAdmin(rq("/api/me/admin/intel?review=published", { token: ta }), env)).json();
    assert.equal(j.items[0].reviewed_by, "boss@platform.ae");
  } finally { n.restore(); }
});

test("the job reads the dataset from its newest end", async () => {
  const { countOf, skipsFromEnd, allOlder, PAGE } = await import("../_lib/intel-worldbank.js");
  assert.equal(countOf({ count: 429485, data: [] }), 429485);
  assert.equal(countOf({ data: [] }), 0);
  assert.equal(countOf([]), 0);
  assert.deepEqual(skipsFromEnd(429485, 3), [428485, 427485, 426485]);
  assert.deepEqual(skipsFromEnd(2500, 10), [1500, 500, 0]);
  assert.deepEqual(skipsFromEnd(PAGE, 5), [0]);
  assert.deepEqual(skipsFromEnd(0, 5), []);
  const today = "2026-12-12";
  assert.equal(allOlder([{ publication_date: "16-Sep-2005" }, { publication_date: "01-Jan-2020" }], today, 730), true);
  assert.equal(allOlder([{ publication_date: "16-Sep-2005" }, { publication_date: "01-Dec-2026" }], today, 730), false);
  assert.equal(allOlder([{}], today, 730), false);
});

test("the owner's bulk publish of pending World Bank records", async () => {
  const { publishSql } = await import("../../tools/intel_publish_pending.mjs");
  const { toRecord, toSql } = await import("../_lib/intel-worldbank.js");
  assert.throws(() => publishSql("2026-12-12'; DROP TABLE x;--", "2026-12-12T12:00:00Z", "owner"));
  const env = await envOf();
  const rec = toRecord({ id: 9001, bid_description: "Supply of pumps", country_code: "JO", country_name: "Jordan", notice_type: "Invitation for Bids",
    publication_date: "01-Dec-2026", deadline_date: "30-Dec-2026", url: "https://projects.worldbank.org/x" }, "2026-12-12");
  for (const s of toSql([rec], "2026-12-12T12:00:00Z", 1).split(/;\n/).filter((x) => x.trim())) await env.DB.prepare(s).run();
  const later = toRecord({ id: 9002, bid_description: "Supply of valves", country_code: "JO", notice_type: "Invitation for Bids",
    publication_date: "01-Dec-2026", deadline_date: "30-Dec-2026" }, "2026-12-12");
  for (const s of toSql([later], "2026-12-13T03:30:00Z", 1).split(/;\n/).filter((x) => x.trim())) await env.DB.prepare(s).run();
  for (const s of publishSql("2026-12-12T12:30:00Z", "2026-12-12T12:31:00Z", "owner instruction (bulk)").split(/;\n/).filter((x) => x.trim())) await env.DB.prepare(s).run();
  const rows = (await env.DB.prepare("SELECT o.id, o.review, d.verify_state FROM intel_opps o LEFT JOIN intel_opp_detail d ON d.opp_id = o.id WHERE o.id LIKE 'wb-900%' ORDER BY o.id").all()).results;
  assert.deepEqual(rows.map((r) => [r.id, r.review, r.verify_state]), [["wb-9001", "published", "new"], ["wb-9002", "pending", "new"]]);
  const audit = await env.DB.prepare("SELECT action, before_json FROM admin_audit WHERE action = 'intel_publish_bulk'").first();
  assert.equal(JSON.parse(audit.before_json).pending, 1);
});

test("world bank: markets outside the Middle East follow the country's region", () => {
  assert.equal(marketOf("AE"), "local"); assert.equal(marketOf("QA"), "gulf"); assert.equal(marketOf("EG"), "arab"); assert.equal(marketOf("TR"), "world");
  assert.equal(marketOf("KE"), "africa"); assert.equal(marketOf("IN"), "asia"); assert.equal(marketOf("DE"), "europe"); assert.equal(marketOf("BR"), "world");
});
