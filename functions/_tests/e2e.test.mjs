// The end-to-end test of the procurement cycle (owner 2026-12-12 22:07): it runs on staging only, with synthetic data only, sends no
// message of any kind, leaves every real row as it was, and its cleanup removes exactly what it made.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { D1, ORIGIN } from "./pay-helpers.mjs";
import { runE2E, cleanupE2E, handleE2E, FACTORIES } from "../_lib/e2e.js";
import { issueTestSession, activatePlan } from "../_lib/auth.js";
import { registeredMembers } from "../_lib/rfq-route.js";
import { followUpRun } from "../_lib/rfq-followup.js";
import { sendMail } from "../_lib/mail.js";
import { onRequest as route } from "../api/e2e/[[path]].js";

const SDIRS = ["../../schema-taxonomy/", "../../schema-staging/"].map(u => new URL(u, import.meta.url));
const STAGING_SQL = SDIRS.flatMap(D => readdirSync(D).filter(f => f.endsWith(".sql")).sort().map(f => readFileSync(new URL(f, D), "utf8"))).join("\n");
const KEY = "k".repeat(40);
function freshEnv(over = {}) {
  const d = new D1(); d.db.exec(STAGING_SQL); d.db.exec(STAGING_SQL);
  return { DB: d, STAGING: "1", AUTH_SECRET: "test-secret-not-real-0123456789", ADMIN_EMAILS: "owner@example.ae", RESEND_API_KEY: "re_not_real", E2E_KEY: KEY, ...over };
}
/* the network is never used: any fetch (an e-mail provider, anything) fails the test */
let fetches = 0;
globalThis.fetch = async () => { fetches++; throw new Error("network used"); };
const INDEX = { factories: [
  { id: "x1", name: "مصنع عام للمواسير (مصدر عام)", products: "مواسير HDPE ومواسير PVC", sector: "البلاستيك", kind: "public_source", url: "/company.html#x1" },
  { id: "7", name: "شركة من الموقع القديم", products: "أنابيب بولي إيثيلين", sector: "البلاستيك", kind: "member", url: "/company.html#7" },
  { id: "x2", name: "مصنع ألمنيوم", products: "سبائك ألمنيوم", sector: "المعادن", kind: "public_source", url: "/company.html#x2" },
] };
const rows = (env, sql, ...a) => env.DB.rows(sql, ...a);
const n = (env, sql, ...a) => rows(env, sql, ...a)[0].n;

async function seedReal(env) {
  /* a real member and a real request that the test must neither touch nor invite */
  await activatePlan(env, "real-maker@example.ae", "basic", new Date(Date.now() + 90 * 864e5).toISOString());
  const id = rows(env, "SELECT id FROM members WHERE email = 'real-maker@example.ae'")[0].id;
  env.DB.db.prepare("INSERT INTO member_profiles (member_id, profile_json, source, created_at, updated_at) VALUES (?, ?, 'member', '2026-12-01', '2026-12-01')").run(id, JSON.stringify({ products: ["مواسير HDPE"], activity: "مواسير بلاستيكية" }));
  env.DB.db.prepare("INSERT INTO inquiries (id, ref, kind, status, name, email, email_key, subject, payload_json, created_at, updated_at) VALUES ('r1', 'MUAE-2025-000099', 'rfq', 'received', 'Real', 'buyer@example.ae', 'buyer@example.ae', 'x', '{}', '2026-12-01', '2026-12-01')").run();
  return id;
}

test("staging only: the API and the run answer 404 anywhere else", async () => {
  const env = freshEnv({ STAGING: "" });
  assert.equal((await handleE2E(new Request(ORIGIN + "/api/e2e/run", { method: "POST", headers: { "X-E2E-Key": KEY } }), env)).status, 404);
  await assert.rejects(runE2E(env, { index: INDEX }), e => e.status === 404);
  await assert.rejects(issueTestSession(env, { id: "u1", email: "syn-f1-x@synthetic.invalid" }), /staging only/);
  await assert.rejects(issueTestSession(freshEnv(), { id: "u1", email: "someone@example.ae" }), /synthetic members only/);
});

test("the API needs the per-deploy key or an admin; a member is refused", async () => {
  const env = freshEnv();
  assert.equal((await route({ request: new Request(ORIGIN + "/api/e2e/report"), env })).status, 401);
  assert.equal((await route({ request: new Request(ORIGIN + "/api/e2e/report", { headers: { "X-E2E-Key": "wrong" } }), env })).status, 401);
  assert.equal((await route({ request: new Request(ORIGIN + "/api/e2e/report", { headers: { "X-E2E-Key": KEY } }), env })).status, 404, "no run yet");
  assert.equal((await route({ request: new Request(ORIGIN + "/api/e2e/run", { headers: { "X-E2E-Key": KEY } }), env })).status, 405, "run is POST");
});

test("the full cycle passes on synthetic data, sends nothing and leaves every real row as it was", async () => {
  const env = freshEnv(), realId = await seedReal(env), sent0 = fetches;
  const realBefore = JSON.stringify(rows(env, "SELECT * FROM members WHERE email NOT LIKE '%@synthetic.invalid' ORDER BY id")) + JSON.stringify(rows(env, "SELECT * FROM inquiries WHERE email_key NOT LIKE '%@synthetic.invalid'"));
  const r = await runE2E(env, { index: INDEX });
  const failed = r.stages.flatMap(s => s.checks.filter(c => !c.pass).map(c => `phase ${s.n}: ${c.ar} → ${c.actual} (expected ${c.expected})`));
  assert.deepEqual(failed, [], "every check passes");
  assert.equal(r.pass, true);
  assert.deepEqual(r.stages.map(s => s.n), [2, 3, 4, 5, 6, 7, 8]);
  assert.equal(fetches, sent0, "no network call at all (no e-mail)");
  assert.equal(n(env, "SELECT COUNT(*) AS n FROM mail_log"), 0, "no e-mail logged either");
  /* real rows */
  const realAfter = JSON.stringify(rows(env, "SELECT * FROM members WHERE email NOT LIKE '%@synthetic.invalid' ORDER BY id")) + JSON.stringify(rows(env, "SELECT * FROM inquiries WHERE email_key NOT LIKE '%@synthetic.invalid'"));
  assert.equal(realAfter, realBefore);
  assert.equal(n(env, "SELECT COUNT(*) AS n FROM rfq_routes WHERE member_id = ?", realId), 0, "a real member is never invited by the test");
  assert.deepEqual(r.before, r.after);
  /* what was made, and how it is marked */
  assert.equal(n(env, "SELECT COUNT(*) AS n FROM members WHERE email LIKE '%@synthetic.invalid' AND company LIKE '[SYNTHETIC]%'"), FACTORIES.length);
  assert.equal(n(env, "SELECT COUNT(*) AS n FROM inquiries WHERE email_key LIKE '%@synthetic.invalid' AND company LIKE '[SYNTHETIC]%'"), 1);
  assert.deepEqual(rows(env, "SELECT tier, mail_id FROM rfq_routes WHERE inquiry_ref = ? ORDER BY tier", r.ids.rfq).map(x => x.tier + ":" + x.mail_id), ["full:SIMULATED-NO-MAIL", "full:SIMULATED-NO-MAIL", "teaser:SIMULATED-NO-MAIL"]);
  assert.equal(n(env, "SELECT COUNT(*) AS n FROM purchase_orders WHERE inquiry_ref = ?", r.ids.rfq), 1);
  assert.equal(rows(env, "SELECT review_status FROM syn_rfq_class WHERE run_id = ?", r.run)[0].review_status, "PROPOSED_PENDING_REVIEW", "nothing approved");
  /* rule 1 (khaled, 2026-12-12): a product has one primary sector; HDPE pipes live under S023 whichever tree they were picked from */
  const prods = rows(env, "SELECT entity_id, node_id, is_primary FROM tax_assignments WHERE entity_type = 'product' ORDER BY entity_id");
  assert.equal(prods.length, FACTORIES.reduce((k, f) => k + f.pnodes.length, 0));
  assert.ok(prods.every(x => x.is_primary === 1 && /^S023\./.test(x.node_id)), "every synthetic product is filed under S023");
  assert.equal(n(env, "SELECT COUNT(*) AS n FROM (SELECT entity_id FROM tax_assignments WHERE entity_type = 'product' AND is_primary = 1 GROUP BY entity_id HAVING COUNT(*) > 1)"), 0);
  /* rule 2: the factory's activities can span sectors */
  assert.deepEqual(rows(env, "SELECT node_id FROM tax_assignments WHERE entity_type = 'member' AND entity_id = ? ORDER BY is_primary DESC", r.ids.factories.F1.member_id).map(x => x.node_id), ["S023", "S106"]);
  /* rule 3: the RFQ's end use is a separate link, never its primary sector */
  assert.deepEqual(rows(env, "SELECT sector_id FROM tax_application_links WHERE entity_type = 'inquiry' AND entity_id = ?", r.ids.rfq).map(x => x.sector_id), ["S051"]);
  assert.equal(n(env, "SELECT COUNT(*) AS n FROM tax_nodes WHERE id IN ('S106.03.01.02.01','S051.04.01.01.02')"), 2, "no sector node deleted or merged");
  const m = r.stages.find(s => s.n === 5).matches;
  assert.deepEqual([...new Set(m.map(x => x.grp))].sort(), ["EXTERNAL_POTENTIAL_SUPPLIER", "REGISTERED_MEMBER", "UNVERIFIED_SUPPLIER"]);
  assert.ok(m.some(x => x.candidate === "member:" + realId && x.invited === 0), "the real member is listed, not invited");
  assert.ok(!m.some(x => x.candidate === "dir:x2"), "an aluminium company is not a pipe supplier");
  const ext = m.find(x => x.candidate === "dir:x1");
  assert.equal(ext.verdict, "POTENTIAL_UNVERIFIED"); assert.equal(ext.invited, 0);
  assert.ok(rows(env, "SELECT COUNT(*) AS n FROM admin_audit WHERE actor LIKE 'e2e-runner%'")[0].n >= 11);
  /* the guards: the follow-up run, routing and mail never reach the synthetic data */
  assert.ok(!(await registeredMembers(env)).some(x => /@synthetic\.invalid$/.test(x.email)), "real routing leaves synthetic members out");
  assert.equal((await registeredMembers(env, Date.now(), "", [], 2000, { synthetic: true })).filter(x => /@synthetic\.invalid$/.test(x.email)).length, 5, "the test can ask for them");
  const fu = await followUpRun(env, Date.now() + 20 * 60e3, { light: true });
  assert.equal(fu.body.requests || 0, 0, "the follow-up run skips the synthetic request");
  const sm = await sendMail(env, { to: "syn-buyer-x@synthetic.invalid", subject: "x", text: "x" });
  assert.equal(sm.error, "synthetic_recipient"); assert.equal(fetches, sent0);
  /* the report through the API */
  const rep = await route({ request: new Request(ORIGIN + "/api/e2e/report", { headers: { "X-E2E-Key": KEY } }), env });
  const j = await rep.json();
  assert.equal(rep.status, 200); assert.equal(j.run, r.run); assert.equal(j.pass, true);
});

test("the cleanup is a dry run unless confirmed, removes exactly the run's synthetic rows, and nothing real", async () => {
  const env = freshEnv(), realId = await seedReal(env);
  const before = JSON.stringify(rows(env, "SELECT * FROM members WHERE id = ?", realId)) + n(env, "SELECT COUNT(*) AS n FROM tax_nodes") + n(env, "SELECT COUNT(*) AS n FROM inquiries WHERE email_key NOT LIKE '%@synthetic.invalid'");
  const r = await runE2E(env, { index: INDEX });
  const dry = await cleanupE2E(env, r.run);
  assert.equal(dry.dry_run, true); assert.equal(dry.members, 5); assert.equal(dry.requests, 1);
  assert.ok(dry.tables.find(t => t.table === "members").rows === 5);
  assert.equal(n(env, "SELECT COUNT(*) AS n FROM members WHERE email LIKE '%@synthetic.invalid'"), 5, "a dry run deletes nothing");
  const done = await cleanupE2E(env, r.run, { confirm: true });
  assert.equal(done.dry_run, false);
  for (const [t, w] of [["members", "email LIKE '%@synthetic.invalid'"], ["inquiries", "email_key LIKE '%@synthetic.invalid'"], ["rfq_routes", "inquiry_ref = '" + r.ids.rfq + "'"], ["rfq_quotes", "inquiry_ref = '" + r.ids.rfq + "'"],
    ["purchase_orders", "inquiry_ref = '" + r.ids.rfq + "'"], ["quote_decisions", "inquiry_ref = '" + r.ids.rfq + "'"], ["rfq_replies", "inquiry_ref = '" + r.ids.rfq + "'"], ["tax_assignments", "entity_type IN ('member', 'product')"], ["tax_application_links", "entity_type = 'inquiry'"],
    ["member_profiles", "source = 'e2e-synthetic'"], ["auth_sessions", "member_id NOT IN (SELECT id FROM members)"], ["syn_matches", "1"], ["syn_records", "1"]])
    assert.equal(n(env, `SELECT COUNT(*) AS n FROM ${t} WHERE ${w}`), 0, t + " cleaned");
  const after = JSON.stringify(rows(env, "SELECT * FROM members WHERE id = ?", realId)) + n(env, "SELECT COUNT(*) AS n FROM tax_nodes") + n(env, "SELECT COUNT(*) AS n FROM inquiries WHERE email_key NOT LIKE '%@synthetic.invalid'");
  assert.equal(after, before, "real rows untouched");
  assert.ok(n(env, "SELECT COUNT(*) AS n FROM admin_audit WHERE actor LIKE 'e2e-runner%'") >= 11, "the audit log is kept");
  assert.equal(rows(env, "SELECT status FROM syn_runs WHERE id = ?", r.run)[0].status, "cleaned");
  const again = await cleanupE2E(env, r.run, { confirm: true });
  assert.equal(again.tables.length, 0, "nothing left to remove");
});
