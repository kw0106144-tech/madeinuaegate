// The master taxonomy v0.3 (owner 2026-12-12, Command 4): staging only, read only, nothing approved, nothing pending lost.
// D1 = node:sqlite with every schema/*.sql (pay-helpers.mjs) + schema-staging/*.sql applied twice (idempotent).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { D1, ORIGIN } from "./pay-helpers.mjs";
import { handleMasterTaxonomy, rfqStatus, publicText } from "../_lib/master-taxonomy.js";
import { handleAuth } from "../_lib/auth.js";
import { onRequest as route } from "../api/taxonomy/[[path]].js";

const ROOT = new URL("../..", import.meta.url).pathname;
const SDIR = new URL("../../schema-staging/", import.meta.url);
const STAGING_SQL = readdirSync(SDIR).filter(f => f.endsWith(".sql")).sort().map(f => readFileSync(new URL(f, SDIR), "utf8")).join("\n");
function stagingDb() { const d = new D1(); d.db.exec(STAGING_SQL); d.db.exec(STAGING_SQL); return d; }
let DB = null;
const env = (over = {}) => ({ DB: DB || (DB = stagingDb()), STAGING: "1", ...over });
const G = async (path, e = env()) => { const r = await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy" + path), e); return { status: r.status, j: await r.json() }; };
const one = sql => env().DB.rows(sql)[0];

test("the committed seed is what the approved v0.3 JSON makes, and it only adds", () => {
  execFileSync("python3", ["tools/master_taxonomy.py", "--check"], { cwd: ROOT });
  execFileSync("python3", ["deploy/check_schema.py", "schema-staging"], { cwd: ROOT });
});

test("every node, name, legacy mapping and log entry is loaded, none approved, nothing lost", () => {
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes").n, 6850);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE status = 'approved'").n, 0, "v0.3 is approved for staging, no node is approved");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE status = 'deprecated'").n, 12);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE level = 1 AND status = 'proposed'").n, 119);
  assert.deepEqual(env().DB.rows("SELECT level, COUNT(*) AS n FROM tax_nodes WHERE status = 'proposed' GROUP BY level ORDER BY level").map(r => r.n), [119, 578, 795, 1147, 4199]);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_groups").n, 20);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_names").n, 2 * 6850 + 2 * 20);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_legacy_map").n, 3108, "every legacy value of the six platforms is kept");
  assert.deepEqual(env().DB.rows("SELECT platform, COUNT(*) AS n FROM tax_legacy_map GROUP BY platform ORDER BY platform").map(r => r.platform + ":" + r.n), ["EG:901", "KW:204", "OM:220", "QA:350", "SA:660", "UAE:773"]);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_legacy_map WHERE legacy_ref IS NOT NULL").n, 52, "the four 13-item lists keep their legacy codes");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_legacy_map WHERE match = 'excluded' AND node_id IS NULL AND awarding_authority_code IS NOT NULL").n, 13, "AG_SECTOR is a separate dimension");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_legacy_map WHERE node_id IS NOT NULL AND node_id NOT IN (SELECT id FROM tax_nodes)").n, 0);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE parent_id NOT IN (SELECT id FROM tax_nodes) AND parent_id NOT IN (SELECT id FROM tax_groups)").n, 0, "no orphan");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE status = 'deprecated' AND (replaced_by IS NULL OR replaced_by NOT IN (SELECT id FROM tax_nodes))").n, 0, "every retired code points to a live one");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_awarding_authority").n, 13);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_changelog WHERE version = '0.3'").n, 28);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_changelog").n, 33, "the owner's review adds five entries");
  const v = one("SELECT * FROM tax_versions WHERE version = '0.3'");
  assert.equal(v.version, "0.3"); assert.equal(v.approved_for, "staging");
  assert.equal(one("SELECT approved_by FROM tax_versions WHERE version = '0.3-r1'").approved_by, null, "the review fixes are not approved by anyone yet");
});

test("pending items stay pending; the two management decisions are kept apart from private procurement", () => {
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_assignments").n, 0, "no proposal is written as a confirmed assignment");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_assignment_review").n, 36);
  assert.equal(one("SELECT status FROM tax_assignment_review WHERE entity_id = '17805'").status, "PENDING_CLASSIFICATION");
  assert.equal(one("SELECT proposed_node_id FROM tax_assignment_review WHERE entity_id = '17805'").proposed_node_id, null);
  assert.equal(one("SELECT COUNT(*) AS n FROM procurement_classification WHERE source_category = 'UNVERIFIED' AND status = 'proposed'").n, 34);
  assert.equal(one("SELECT source_category FROM procurement_classification WHERE entity_id = '15946'").source_category, "GOVERNMENT_PROCUREMENT");
  assert.equal(one("SELECT source_category FROM procurement_classification WHERE entity_id = '013738'").source_category, "STATE_OWNED_CORPORATE_PROCUREMENT");
  assert.equal(one("SELECT COUNT(*) AS n FROM procurement_classification WHERE source_category = 'PRIVATE_SECTOR_PROCUREMENT'").n, 0, "nothing is called private without verification");
  assert.equal(one("SELECT ownership FROM buyer_ownership WHERE buyer_id = 'ae-adnoc'").ownership, "STATE_OWNED");
});

test("the API answers on staging only, reads only, and validates its input", async () => {
  assert.equal((await G("/stats", env({ STAGING: "" }))).status, 404, "not on the live site");
  assert.equal((await G("/stats", env({ STAGING: undefined }))).status, 404);
  const post = await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/stats", { method: "POST", body: "{}" }), env());
  assert.equal(post.status, 405);
  const s = await G("/stats");
  assert.equal(s.status, 200); assert.equal(s.j.version.approved_for, "staging"); assert.equal(s.j.awarding_authority, 13);
  const g = await G("/groups");
  assert.equal(g.j.groups.length, 20); assert.equal(g.j.groups.reduce((a, x) => a + x.sectors.length, 0), 119);
  const n = await G("/node?id=S119");
  assert.equal(n.status, 200); assert.equal(n.j.node.id, "S119"); assert.equal(n.j.children.length, 7);
  assert.ok(n.j.replaces.some(x => x.id === "S113.05"), "the retired handicrafts subsector points here");
  assert.ok(n.j.path.length === 1 && n.j.path[0].id === "G01");
  const leaf = await G("/node?id=S119.01.01.01.01");
  assert.equal(leaf.j.path.length, 5); assert.ok(leaf.j.related.some(r => r.kind === "boundary"));
  assert.equal((await G("/node?id=S999")).status, 404);
  assert.equal((await G("/node?id=DROP TABLE")).status, 400);
  const q = await G("/search?q=" + encodeURIComponent("الحرف اليدوية"));
  assert.ok(q.j.results.some(r => r.id === "S119"));
  assert.equal((await G("/search?q=a")).status, 400);
  const l = await G("/legacy?platform=KW&page=1");
  assert.equal(l.j.total, 204); assert.equal(l.j.rows.length, 50);
  assert.equal((await G("/legacy?platform=XX")).status, 400);
  const ex = await G("/legacy?match=excluded");
  assert.equal(ex.j.total, 13);
  const r = await G("/review");
  assert.equal(r.j.rows.length, 36); assert.equal(r.j.categories.length, 5);
  assert.equal((await G("/changes")).j.rows.length, 33);
  const viaRoute = await route({ request: new Request(ORIGIN + "/api/taxonomy/stats"), env: env() });
  assert.equal(viaRoute.status, 200);
  const before = one("SELECT COUNT(*) AS n FROM tax_nodes").n;
  await G("/search?q=" + encodeURIComponent("%' OR 1=1 --"));
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes").n, before);
});

/* the owner's review, 2026-12-12 21:37 (A-G) */
test("one primary sector per request, related sectors only with a basis, 013781 rechecked", () => {
  assert.equal(one("SELECT COUNT(*) AS n FROM rfq_classification").n, 36);
  assert.equal(one("SELECT COUNT(*) AS n FROM rfq_classification WHERE classification_status = 'APPROVED'").n, 0, "nothing approved automatically");
  assert.equal(one("SELECT COUNT(*) AS n FROM rfq_classification WHERE primary_sector_id IS NULL").n, 1, "17805 stays pending, no sector forced");
  assert.equal(one("SELECT classification_status FROM rfq_classification WHERE entity_id = '17805'").classification_status, "PENDING_CLASSIFICATION");
  assert.equal(one("SELECT COUNT(*) AS n FROM rfq_related_sectors r JOIN rfq_classification c USING (entity_type, entity_id) WHERE r.sector_id = c.primary_sector_id").n, 0, "a related sector is never also the primary");
  assert.equal(one("SELECT COUNT(*) AS n FROM rfq_related_sectors WHERE basis = ''").n, 0, "every related sector says why");
  const t = one("SELECT * FROM rfq_classification WHERE entity_id = '013781'");
  assert.equal(t.primary_sector_id, "S023"); assert.equal(t.classification_status, "PROPOSED_PENDING_REVIEW");
  assert.deepEqual(env().DB.rows("SELECT sector_id, status FROM rfq_related_sectors WHERE entity_id = '013781' ORDER BY sector_id").map(x => x.sector_id + ":" + x.status), ["S034:dropped", "S097:dropped"]);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_assignment_review").n, 36, "the v0.3 proposals are kept as history");
});

test("buyer verification is its own field, never inferred from a title", () => {
  const b = Object.fromEntries(env().DB.rows("SELECT buyer_verification AS k, COUNT(*) AS n FROM rfq_classification GROUP BY 1").map(x => [x.k, x.n]));
  assert.deepEqual(b, { GOVERNMENT_ENTITY: 1, OWNERSHIP_UNVERIFIED: 4, STATE_OWNED: 1, UNVERIFIED_BUYER: 30 });
  assert.equal(one("SELECT buyer_verification FROM rfq_classification WHERE entity_id = '013738'").buyer_verification, "STATE_OWNED");
  assert.equal(one("SELECT buyer_verification FROM rfq_classification WHERE entity_id = '15946'").buyer_verification, "GOVERNMENT_ENTITY");
  assert.equal(one("SELECT COUNT(*) AS n FROM rfq_classification WHERE buyer_verification IN ('VERIFIED_BUYER', 'PRIVATE_INDEPENDENT')").n, 0);
  assert.equal(one("SELECT COUNT(*) AS n FROM rfq_classification WHERE rfq_verified = 1 OR source_verified_at IS NOT NULL").n, 0, "no request was checked at its source yet");
});

test("a request's status follows its dates: expired or old is never active", () => {
  const T = "2026-12-12";
  assert.equal(rfqStatus({ deadline: "2026-09-07", posted: "2026-08-23" }, T), "CANCELLED_OR_EXPIRED");
  assert.equal(rfqStatus({ deadline: "2026-09-07", posted: "2026-08-23", rfq_verified: 1, source_verified_at: "2026-08-24" }, T), "CANCELLED_OR_EXPIRED");
  assert.equal(rfqStatus({ deadline: null, posted: "2026-10-28" }, T), "HISTORICAL_PROCUREMENT_RECORD");
  assert.equal(rfqStatus({ deadline: null, posted: "2026-12-01" }, T), "UNVERIFIED_PROCUREMENT_LEAD");
  assert.equal(rfqStatus({ deadline: "2026-12-30", posted: "2026-12-10" }, T), "AWAITING_REVIEW");
  assert.equal(rfqStatus({ deadline: "2026-12-30", posted: "2026-12-10", rfq_verified: 1 }, T), "AWAITING_REVIEW", "verified needs a source check date too");
  assert.equal(rfqStatus({ deadline: "2026-12-30", posted: "2026-12-10", rfq_verified: 1, source_verified_at: "2026-12-11" }, T), "CONFIRMED_ACTIVE_RFQ");
});

const ADMIN = "info@madeinuaegate.ae";
async function adminToken(e) {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_1" }), { status: 200 }); };
  try {
    const H = { "CF-Connecting-IP": "203.0.113.9", "Content-Type": "application/json" };
    await handleAuth(new Request(ORIGIN + "/api/auth/request", { method: "POST", headers: H, body: JSON.stringify({ email: ADMIN, lang: "ar" }) }), e);
    const code = (/\b(\d{6})\b/.exec(mail[mail.length - 1].text) || [])[1];
    return (await (await handleAuth(new Request(ORIGIN + "/api/auth/verify", { method: "POST", headers: H, body: JSON.stringify({ email: ADMIN, code }) }), e)).json()).token;
  } finally { globalThis.fetch = real; }
}

test("readable sources for everyone; internal files only in the admin's technical view", async () => {
  const PATH = /data\/|\.js\b|\.py\b|\.json\b/;
  const r = await G("/review");
  assert.equal(r.j.admin_view, false);
  assert.ok(!PATH.test(JSON.stringify(r.j)), "no internal path in the public review");
  assert.ok(r.j.rows.every(x => x.source_name_ar && x.source_record_id && x.country && x.rfq_status), "source name, record id, country and status on every request");
  assert.ok(r.j.rows.every(x => x.rfq_status !== "CONFIRMED_ACTIVE_RFQ"), "no unverified or old request is shown as an open RFQ");
  const t = r.j.rows.find(x => x.entity_id === "013781");
  assert.equal(t.primary_sector_id, "S023"); assert.equal(t.related.length, 0); assert.equal(t.dropped_related.length, 2); assert.equal(t.rfq_status, "CANCELLED_OR_EXPIRED");
  for (const p of ["/legacy?platform=UAE&page=1", "/legacy?platform=EG&page=3", "/node?id=S023"]) {
    const x = await G(p);
    assert.ok(!PATH.test(JSON.stringify(x.j)), "no internal path in " + p);
  }
  const l = await G("/legacy?platform=UAE&page=1");
  assert.ok(l.j.rows.every(x => x.source_ar && x.country_ar), "every legacy value has a readable source and country");
  assert.equal(publicText("generic | via tools/a.py"), "generic");
  const e = env({ AUTH_SECRET: "test-secret-not-real-0123456789", RESEND_API_KEY: "re_test_dummy" });
  const tok = await adminToken(e);
  const a = await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/review", { headers: { Authorization: "Bearer " + tok } }), e);
  const aj = await a.json();
  assert.equal(aj.admin_view, true); assert.equal(aj.rows[0].tech_file, "data/oldrfq.js");
  const al = await (await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/legacy?platform=UAE", { headers: { Authorization: "Bearer " + tok } }), e)).json();
  assert.ok(al.rows.every(x => x.tech_file), "the admin sees the file each value came from");
  const bad = await (await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/review", { headers: { Authorization: "Bearer nope" } }), e)).json();
  assert.equal(bad.admin_view, false);
});
