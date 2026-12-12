// The private-sector source registry (phase two, owner 12 Dec 2026: «اعتمد وابدأ»), /admin → «سجل مصادر القطاع الخاص»:
//   - additive: the existing intel_sources rows and their 13 categories are untouched; every new table loads twice on sqlite;
//   - the seed is current (tools/intel_private.py --check) and holds the 96 reviewed sources, the 216 EXCLUDED_GOVERNMENT, the flags
//     and the approval queue; no government or state-owned source is in the queue; nothing is collected (collect_enabled 0);
//   - collectAllowed(): only a source the management approved as private, with a permitted machine access, validated terms, collection
//     enabled, not excluded, not a supplier portal, and its API licence approved when it needs one;
//   - the admin routes: only an admin; an ownership decision of «private» needs evidence; an approval needs private ownership first;
//     an excluded government source can never be made private; every decision is in admin_audit.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleAuth } from "../_lib/auth.js";
import { handleAdmin } from "../_lib/admin.js";
import { SETTINGS } from "../_lib/content.js";
import { collectAllowed, ACCESS, TYPES } from "../_lib/intel-private.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, "config/intel-private-sources.json"), "utf8"));
const REG = JSON.parse(fs.readFileSync(path.join(ROOT, "config/intel-sources.json"), "utf8")).sources;
function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => { if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); } throw new Error("unexpected fetch " + u); };
  return { mail, restore() { globalThis.fetch = real; } };
}
const rq = (p, { method = "GET", token, body } = {}) => new Request(ORIGIN + p, { method, headers: { "CF-Connecting-IP": "203.0.113.7", ...(token ? { Authorization: "Bearer " + token } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
const A = async (env, p, opts) => { const r = await handleAdmin(rq("/api/me/admin" + p, opts), env); return { status: r.status, j: await r.json() }; };
const ADMIN = SETTINGS.find(s => s[0] === "email")[4];
async function signIn(env, n, email) {
  await handleAuth(rq("/api/auth/request", { method: "POST", body: { email, lang: "ar" } }), env);
  const code = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
  return (await (await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email, code } }), env)).json()).token;
}

test("seed: current, additive, the reviewed numbers, nothing collected", () => {
  execFileSync("python3", [path.join(ROOT, "tools/intel_private.py"), "--check"], { stdio: "pipe" });
  execFileSync("python3", [path.join(ROOT, "deploy/check_schema.py"), path.join(ROOT, "schema")], { stdio: "pipe" });
  const db = envOf().DB.db;
  const n = (sql) => db.prepare(sql).get().n;
  assert.equal(n("SELECT COUNT(*) AS n FROM intel_private_sources"), 96);
  assert.equal(n("SELECT COUNT(*) AS n FROM intel_source_exclusions WHERE status = 'EXCLUDED_GOVERNMENT'"), 216);
  assert.equal(n("SELECT COUNT(*) AS n FROM intel_private_sources WHERE collect_enabled <> 0 OR terms_validated <> 0"), 0);
  assert.equal(n("SELECT COUNT(*) AS n FROM intel_private_sources WHERE ownership_decision <> 'pending'"), 0);
  assert.equal(n("SELECT COUNT(*) AS n FROM intel_sources"), REG.length, "the existing registry is unchanged");
  // a government source of the registry is listed as excluded, and its own row stays in intel_sources
  const g = db.prepare("SELECT e.ref FROM intel_source_exclusions e JOIN intel_sources s ON s.id = e.ref LIMIT 1").get();
  assert.ok(g && g.ref);
  // the approval queue never holds a government or state-owned source; fees and documents are never guessed
  assert.equal(n("SELECT COUNT(*) AS n FROM intel_approvals a JOIN intel_private_sources s ON s.id = a.source_id WHERE s.ownership IN ('EXCLUDED_GOVERNMENT','STATE_OWNED_REVIEW')"), 0);
  assert.equal(n("SELECT COUNT(*) AS n FROM intel_approvals WHERE fees <> '' OR documents <> '' OR legal_entity <> '' OR state <> 'pending'"), 0);
  // the owner's corrections of 12 Dec: MYF is a supplier registration page, ANMA is under state ownership review and not in the queue
  const myf = db.prepare("SELECT source_type, url FROM intel_private_sources WHERE name LIKE 'MYF%'").get();
  assert.equal(myf.source_type, "supplier_portal"); assert.equal(myf.url, "https://myfmed.org/myf-suppliers/");
  const anma = db.prepare("SELECT id, ownership FROM intel_private_sources WHERE name LIKE 'ANMA%'").get();
  assert.equal(anma.ownership, "STATE_OWNED_REVIEW");
  assert.equal(n(`SELECT COUNT(*) AS n FROM intel_approvals WHERE source_id = '${anma.id}'`), 0);
  // every supplier portal is flagged as «registration, not RFQs»
  assert.equal(n("SELECT COUNT(*) AS n FROM intel_private_sources s WHERE s.source_type = 'supplier_portal' AND NOT EXISTS (SELECT 1 FROM intel_source_flags f WHERE f.ref = s.id AND f.kind = 'registration_not_rfq')"), 0);
  for (const s of CFG.sources) { assert.ok(ACCESS.includes(s.access_status), s.id); assert.ok(TYPES.includes(s.source_type), s.id); assert.match(s.last_verified, /^2026-12-12$/); }
});

test("collectAllowed: every condition must hold", () => {
  const ok = { id: "x", ownership: "PRIVATE_VERIFIED", ownership_decision: "private", access_status: "RSS_FEED", source_type: "public", terms_validated: 1, collect_enabled: 1 };
  assert.equal(collectAllowed(ok), true);
  assert.equal(collectAllowed({ ...ok, ownership_decision: "pending" }), false);
  assert.equal(collectAllowed({ ...ok, ownership: "EXCLUDED_GOVERNMENT" }), false);
  assert.equal(collectAllowed(ok, { excluded: true }), false);
  assert.equal(collectAllowed({ ...ok, terms_validated: 0 }), false);
  assert.equal(collectAllowed({ ...ok, collect_enabled: 0 }), false);
  assert.equal(collectAllowed({ ...ok, source_type: "supplier_portal" }), false);
  for (const a of ["AUTHORIZED_ACCOUNT", "PAID_LICENSE", "PARTNERSHIP_REQUIRED", "MANUAL_VERIFICATION", "INACTIVE"]) assert.equal(collectAllowed({ ...ok, access_status: a }), false, a);
  assert.equal(collectAllowed({ ...ok, access_status: "OFFICIAL_API" }), false, "an API needs its licence approved");
  assert.equal(collectAllowed({ ...ok, access_status: "OFFICIAL_API" }, { approvals: [{ source_id: "x", kind: "api_licence", state: "approved" }] }), true);
  // no seeded source can be collected
  for (const s of CFG.sources) assert.equal(collectAllowed({ ...s, ownership_decision: "pending", terms_validated: 0, collect_enabled: 0 }), false, s.id);
});

test("admin routes: decisions recorded and audited, with the rules enforced", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    assert.equal((await A(env, "/intel/registry")).status, 401);
    const t = await signIn(env, n, ADMIN);
    const reg = await A(env, "/intel/registry", { token: t });
    assert.equal(reg.status, 200); assert.equal(reg.j.items.length, 96);
    assert.equal(reg.j.items.filter(r => r.collect_allowed).length, 0);
    assert.ok(Array.isArray(reg.j.items[0].activities));
    assert.equal((await A(env, "/intel/registry?country=OM", { token: t })).j.items.every(r => r.country === "OM"), true);
    const sum = await A(env, "/intel/registry/summary", { token: t });
    assert.equal(sum.j.excluded_government, 216); assert.equal(sum.j.collecting, 0);
    assert.equal((await A(env, "/intel/exclusions", { token: t })).j.items.length, 216);
    const q = await A(env, "/intel/approvals", { token: t });
    assert.equal(q.j.items.length, CFG.approvals.length);
    const ap = q.j.items[0];
    // approval refused until the source's private ownership is approved
    assert.equal((await A(env, "/intel/approvals/" + ap.id, { method: "POST", token: t, body: { state: "approved" } })).status, 409);
    // «private» needs evidence
    assert.equal((await A(env, `/intel/registry/${ap.source_id}/ownership`, { method: "POST", token: t, body: { decision: "private" } })).status, 400);
    const o = await A(env, `/intel/registry/${ap.source_id}/ownership`, { method: "POST", token: t, body: { decision: "private", note: "commercial registry extract seen" } });
    assert.equal(o.status, 200); assert.equal(o.j.ownership_decision, "private");
    const a2 = await A(env, "/intel/approvals/" + ap.id, { method: "POST", token: t, body: { state: "approved", legal_entity: "Made in UAE Gate", note: "test" } });
    assert.equal(a2.status, 200); assert.equal(a2.j.state, "approved"); assert.equal(a2.j.fees, "");
    // an excluded government source can never be made private
    const gov = env.DB.db.prepare("SELECT ref FROM intel_source_exclusions WHERE origin = 'private_review' LIMIT 1").get().ref;
    assert.equal((await A(env, `/intel/registry/${gov}/ownership`, { method: "POST", token: t, body: { decision: "private", note: "x y z" } })).status, 409);
    // a flag is closed, not deleted
    const f = env.DB.db.prepare("SELECT ref, kind FROM intel_source_flags WHERE state = 'open' LIMIT 1").get();
    assert.equal((await A(env, "/intel/flags", { method: "POST", token: t, body: { ...f, state: "resolved", note: "merged" } })).status, 200);
    assert.equal(env.DB.db.prepare("SELECT state FROM intel_source_flags WHERE ref = ? AND kind = ?").get(f.ref, f.kind).state, "resolved");
    assert.equal(env.DB.db.prepare("SELECT COUNT(*) AS n FROM intel_source_flags").get().n, new Set(CFG.flags.map(x => x.ref + " " + x.kind)).size);
    // audited; still nothing collected
    const acts = env.DB.db.prepare("SELECT action FROM admin_audit WHERE action LIKE 'intel_%'").all().map(r => r.action);
    assert.deepEqual(acts.sort(), ["intel_approval", "intel_flag", "intel_ownership"]);
    assert.equal(env.DB.db.prepare("SELECT COUNT(*) AS n FROM intel_private_sources WHERE collect_enabled <> 0").get().n, 0);
  } finally { n.restore(); }
});
