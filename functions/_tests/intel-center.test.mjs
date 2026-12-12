// The Business & Procurement Intelligence Center (owner 2026-12-12, commands 1-3): /api/intel/center/*.
//   - the import (schema/seed-intel-center.sql) is current, additive, and keeps the source, the dates, the ownership and a history row;
//   - the five tiers: visitor counts only; registered the sections; qualified the request details and introductions; contacts the
//     published procurement contacts; admin everything;
//   - never: a state-linked or unverified owner in the members' list, a request whose state was not proved, an expired request shown as
//     active, a supply need shown as a purchase request, the page a record came from to a member;
//   - the management's decisions are logged (intel_record_history and admin_audit); nothing is sent to a buyer;
//   - a staging copy mails only the team; the Industrial Intelligence Center's own feed is unchanged.
// D1 = node:sqlite with every schema/*.sql (pay-helpers.mjs); fetch is mocked (never a real e-mail).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleAuth, activatePlan } from "../_lib/auth.js";
import { handleIntelCenter, rfqState, tierOf } from "../_lib/intel-center.js";
import { handleIntelOpps } from "../_lib/intel-opps.js";
import { stagingAllows } from "../_lib/mail.js";
import { onRequest as route } from "../api/intel/[[path]].js";

function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; } };
}
const ADMIN = "info@madeinuaegate.ae";
async function signIn(env, n, email, plan) {
  if (plan) assert.equal((await activatePlan(env, email, plan, new Date(Date.now() + 365 * 864e5).toISOString())).ok, true);
  await handleAuth(new Request(ORIGIN + "/api/auth/request", { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.7", "Content-Type": "application/json" }, body: JSON.stringify({ email, lang: "ar" }) }), env);
  const code = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
  const v = await (await handleAuth(new Request(ORIGIN + "/api/auth/verify", { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.7", "Content-Type": "application/json" }, body: JSON.stringify({ email, code }) }), env)).json();
  assert.ok(v.token, "signed in " + email);
  return v.token;
}
const rq = (path, { method = "GET", token, body } = {}) => new Request(ORIGIN + "/api/intel/center" + path, { method,
  headers: { "CF-Connecting-IP": "203.0.113.7", Origin: ORIGIN, ...(token ? { Authorization: "Bearer " + token } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}) });
const G = async (env, path, o) => { const r = await handleIntelCenter(rq(path, o), env); const j = await r.json(); return { status: r.status, j, raw: JSON.stringify(j) }; };

async function world(over = {}) {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", ...over }), n = net();
  const tok = {};
  try {
    tok.profile = await signIn(env, n, "profile@factory.example", "profile");
    tok.basic = await signIn(env, n, "basic@factory.example", "basic");
    tok.premium = await signIn(env, n, "premium@factory.example", "premium");
    tok.admin = await signIn(env, n, ADMIN, "");
  } finally { n.restore(); }
  return { env, tok };
}

test("the import is current, additive and keeps source, dates, ownership and history", () => {
  execFileSync("python3", ["tools/intel_center.py", "--check"], { cwd: new URL("../..", import.meta.url).pathname });
  const env = envOf(), one = (sql) => env.DB.rows(sql)[0];
  assert.equal(one("SELECT COUNT(*) AS n FROM intel_buyers").n, 356);
  assert.equal(one("SELECT COUNT(*) AS n FROM intel_buyers WHERE review = 'published'").n, 198);
  assert.equal(one("SELECT COUNT(*) AS n FROM intel_buyers WHERE review = 'published' AND ownership_list <> 'private'").n, 0, "no state-linked or unverified owner is published");
  assert.equal(one("SELECT COUNT(*) AS n FROM intel_buyers WHERE review = 'published' AND (source_url = '' OR collected_on = '' OR verified_on = '')").n, 0, "every published buyer keeps its source and dates");
  assert.equal(one("SELECT COUNT(*) AS n FROM intel_buyers WHERE priority_rank > 0").n, 50);
  assert.equal(one("SELECT COUNT(*) AS n FROM intel_opps WHERE kind = 'private-rfq' AND dedup_key LIKE 'center|%'").n, 26);
  assert.equal(one("SELECT COUNT(*) AS n FROM intel_opps WHERE kind = 'supply' AND dedup_key LIKE 'center|%' AND basis = 'source'").n, 21);
  assert.equal(one("SELECT COUNT(*) AS n FROM intel_opp_detail d JOIN intel_opps o ON o.id = d.opp_id WHERE o.kind = 'supply' AND d.supply_level <> 'potential'").n, 0, "a supply need is never more than potential");
  const hist = one("SELECT COUNT(*) AS n FROM intel_record_history WHERE action = 'imported'").n;
  assert.equal(hist, 356 + 26 + 34 + 291 + 20, "one history row per record, not doubled by a second run of the schema");
});

test("tiers: visitor counts only; profile the sections; basic the request details; premium the contacts", async () => {
  const { env, tok } = await world();
  const pub = await G(env, "/public");
  assert.equal(pub.status, 200);
  assert.equal(pub.j.counts.buyers, 198); assert.equal(pub.j.counts.active_rfqs, 0); assert.equal(pub.j.counts.platforms, 20);
  assert.ok(!/http/.test(JSON.stringify(pub.j.counts)) && !pub.raw.includes("@"), "visitors get counts, no record");
  assert.equal((await G(env, "/buyers")).status, 401);
  const p = await G(env, "/buyers", { token: tok.profile });
  assert.equal(p.status, 200); assert.equal(p.j.total, 198);
  assert.ok(!p.raw.includes("source_url") && !p.raw.includes("evidence_quote") && !p.raw.includes("ownership_note"), "no research source or note to a member");
  assert.ok(p.j.items.every((b) => b.contact === undefined), "profile: no contact");
  const rf = await G(env, "/rfqs", { token: tok.profile });
  assert.equal(rf.status, 200); assert.ok(rf.j.items.length > 0 && rf.j.items.every((x) => x.details_locked && x.state === "closed" && x.label.key === "closed_rfq"));
  const rb = await G(env, "/rfqs", { token: tok.basic });
  assert.ok(rb.j.items.every((x) => typeof x.details === "string"), "basic: request details");
  assert.equal(rb.j.items.length, 18, "the 8 requests whose state was not proved are not shown");
  assert.equal(rb.j.active, 0);
  const bp = await G(env, "/buyers?access=contact", { token: tok.premium });
  assert.ok(bp.j.total > 0 && bp.j.items.every((b) => b.contact && (b.contact.email || b.contact.phone) && b.contact.published_by_company));
  const bb = await G(env, "/buyers?access=contact", { token: tok.basic });
  assert.ok(bb.j.items.every((b) => b.contact === undefined && b.contact_locked === true));
  assert.equal((await G(env, "/dashboard", { token: tok.premium })).status, 404);
  assert.equal((await G(env, "/admin/dashboard", { token: tok.premium })).status, 403);
});

test("sections: filters, supply needs are never purchase requests, portals are not RFQs, platforms list their buyers", async () => {
  const { env, tok } = await world();
  const sa = await G(env, "/buyers?country=SA&sector=contracting", { token: tok.profile });
  assert.ok(sa.j.total > 0 && sa.j.items.every((b) => b.country.code === "SA" && b.sector.key === "contracting"));
  assert.equal((await G(env, "/buyers?country=FR", { token: tok.profile })).status, 400);
  const sup = await G(env, "/supply?basis=named", { token: tok.profile });
  assert.equal(sup.j.total > 0, true);
  assert.ok(sup.j.items.every((x) => x.purchase_request === false && x.certainty === "named_by_source" && x.label.key === "supply"));
  const est = await G(env, "/supply?basis=estimate&sector=hvac", { token: tok.profile });
  assert.ok(est.j.items.every((x) => x.certainty === "estimate" && x.sectors.some((s) => s.key === "hvac")));
  const pr = await G(env, "/projects?stage=construction", { token: tok.profile });
  assert.ok(pr.j.items.every((x) => x.stage === "construction" && x.label.key === "project"));
  const one = await G(env, "/projects/" + pr.j.items[0].id, { token: tok.profile });
  assert.equal(one.status, 200); assert.ok(Array.isArray(one.j.item.supply));
  const po = await G(env, "/portals", { token: tok.profile });
  assert.ok(po.j.total > 0 && /not an RFQ/.test(po.j.note_en));
  const pl = await G(env, "/platforms", { token: tok.profile });
  assert.equal(pl.j.total, 20); assert.ok(pl.j.items.some((x) => x.users.some((u) => u.buyer_id)));
  const b = await G(env, "/buyers/" + sa.j.items[0].id, { token: tok.profile });
  assert.equal(b.status, 200); assert.ok(!b.raw.includes("history"));
  const hidden = env.DB.rows("SELECT id FROM intel_buyers WHERE review = 'pending' LIMIT 1")[0].id;
  assert.equal((await G(env, "/buyers/" + hidden, { token: tok.profile })).status, 404, "a buyer under review is not shown to members");
});

test("connections: basic and above ask the team; contacts in the text refused; nothing is mailed to a buyer", async () => {
  const { env, tok } = await world();
  const buyer = env.DB.rows("SELECT id FROM intel_buyers WHERE review = 'published' LIMIT 1")[0].id;
  const n = net();
  try {
    assert.equal((await G(env, "/connections", { method: "POST", token: tok.profile, body: { kind: "intro", buyer_id: buyer } })).status, 403);
    assert.equal((await G(env, "/connections", { method: "POST", token: tok.basic, body: { kind: "intro", buyer_id: buyer, message: "call me 0501234567" } })).status, 400);
    const ok = await G(env, "/connections", { method: "POST", token: tok.basic, body: { kind: "intro", buyer_id: buyer, products: "steel pipes", message: "We make steel pipes" } });
    assert.equal(ok.status, 201); assert.equal(ok.j.status, "new");
    assert.equal((await G(env, "/connections", { method: "POST", token: tok.basic, body: { kind: "intro", buyer_id: buyer } })).j.duplicate, true);
    assert.equal((await G(env, "/connections", { token: tok.basic })).j.items.length, 1);
    const a = await G(env, "/admin/connections/" + ok.j.id, { method: "POST", token: tok.admin, body: { status: "under_review", note: "check fit" } });
    assert.equal(a.status, 200);
    assert.equal(n.mail.length, 0, "no e-mail to anyone");
  } finally { n.restore(); }
});

test("admin: dashboard, ownership before publishing, unproven requests stay out, every decision is logged", async () => {
  const { env, tok } = await world();
  const d = await G(env, "/admin/dashboard", { token: tok.admin });
  assert.equal(d.status, 200); assert.equal(d.j.totals.buyers, 356); assert.equal(d.j.totals.open_rfqs, 0); assert.equal(d.j.totals.rfqs_unproven, 8);
  assert.ok(d.j.needs_review.buyers_ownership > 0 && d.j.sources.length > 0);
  const st = env.DB.rows("SELECT id FROM intel_buyers WHERE ownership_list = 'state_review' LIMIT 1")[0].id;
  assert.equal((await G(env, "/admin/records/buyer/" + st, { method: "POST", token: tok.admin, body: { action: "publish" } })).status, 409);
  assert.equal((await G(env, "/admin/records/buyer/" + st, { method: "POST", token: tok.admin, body: { action: "ownership_private" } })).status, 400, "a reason is required");
  assert.equal((await G(env, "/admin/records/buyer/" + st, { method: "POST", token: tok.admin, body: { action: "ownership_private", note: "management decision" } })).status, 200);
  assert.equal((await G(env, "/admin/records/buyer/" + st, { method: "POST", token: tok.admin, body: { action: "publish" } })).status, 200);
  assert.equal((await G(env, "/buyers/" + st, { token: tok.profile })).status, 200);
  assert.equal((await G(env, "/admin/records/buyer/" + st, { method: "POST", token: tok.admin, body: { action: "verify", note: "procurement page checked" } })).j.buyer_status, "verified");
  const unp = env.DB.rows("SELECT id FROM intel_opps WHERE kind = 'private-rfq' AND review = 'pending' LIMIT 1")[0].id;
  assert.equal((await G(env, "/admin/records/rfq/" + unp, { method: "POST", token: tok.admin, body: { action: "publish" } })).status, 409);
  assert.equal(env.DB.rows("SELECT COUNT(*) AS n FROM intel_record_history WHERE record_id = ? AND action <> 'imported'", st)[0].n, 3);
  assert.ok(env.DB.rows("SELECT COUNT(*) AS n FROM admin_audit WHERE action = 'intel_center_buyer'")[0].n >= 3);
  const o = await G(env, "/admin/outreach/" + st, { method: "POST", token: tok.admin, body: { status: "offer_ready", follow_up_on: "2026-12-20" } });
  assert.equal(o.status, 200);
  assert.equal((await G(env, "/admin/outreach?top50=1", { token: tok.admin })).j.items.length, 50);
  assert.equal((await G(env, "/admin/outreach?top50=1", { token: tok.admin })).j.sends_email, false);
});

test("rfqState: never an expired or unchecked request as active", () => {
  assert.equal(rfqState({ closing: "2026-12-01", verify_state: "verified" }, "2026-12-12"), "closed");
  assert.equal(rfqState({ closing: "2026-12-30", verify_state: "checking" }, "2026-12-12"), "unproven");
  assert.equal(rfqState({ closing: "2026-12-30", verify_state: "verified" }, "2026-12-12"), "active");
  assert.equal(rfqState({ closing: "2026-12-30", verify_state: "verified", outcome: "closed" }, "2026-12-12"), "closed");
  assert.equal(rfqState({ closing: "", verify_state: "verified" }, "2026-12-12"), "unproven");
  assert.deepEqual(tierOf("profile"), { plan: "profile", admin: false, registered: true, qualified: false, contacts: false });
  assert.deepEqual(tierOf("visitor"), { plan: "visitor", admin: false, registered: false, qualified: false, contacts: false });
});

test("staging: an admin previews a plan only on staging; staging mails only the team", async () => {
  const live = await world();
  assert.ok((await G(live.env, "/buyers?as=profile", { token: live.tok.admin })).j.tier.admin, "no preview on the live site");
  const stg = await world({ STAGING: "1", MAIL_ONLY_TO: "profile@factory.example, basic@factory.example, premium@factory.example" });
  const pv = await G(stg.env, "/buyers?as=profile", { token: stg.tok.admin });
  assert.equal(pv.j.tier.preview, "profile"); assert.ok(!pv.raw.includes("source_url"));
  assert.equal((await G(stg.env, "/rfqs?as=visitor", { token: stg.tok.admin })).status, 401);
  assert.equal(stagingAllows({}, "anyone@company.example"), true);
  assert.equal(stagingAllows({ STAGING: "1" }, "anyone@company.example"), false);
  assert.equal(stagingAllows({ STAGING: "1" }, ADMIN), true);
  assert.equal(stagingAllows({ STAGING: "1", MAIL_ONLY_TO: "qa@team.example" }, "QA@team.example"), true);
});

test("the Industrial Intelligence Center's own feed does not show the center's records; the route", async () => {
  const { env, tok } = await world();
  const r = await (await handleIntelOpps(new Request(ORIGIN + "/api/intel/opps", { headers: { "CF-Connecting-IP": "203.0.113.7", Authorization: "Bearer " + tok.premium } }), env)).json();
  assert.equal(r.total, 0);
  const via = await route({ request: rq("/public"), env });
  assert.equal(via.status, 200);
});
