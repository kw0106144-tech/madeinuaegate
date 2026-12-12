// The master taxonomy v0.3 (owner 2026-12-12, Command 4): staging only, read only, nothing approved, nothing pending lost.
// D1 = node:sqlite with every schema/*.sql (pay-helpers.mjs) + schema-staging/*.sql applied twice (idempotent).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { D1, ORIGIN } from "./pay-helpers.mjs";
import { handleMasterTaxonomy } from "../_lib/master-taxonomy.js";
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
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_changelog").n, 28);
  const v = one("SELECT * FROM tax_versions");
  assert.equal(v.version, "0.3"); assert.equal(v.approved_for, "staging");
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
  assert.equal((await G("/changes")).j.rows.length, 28);
  const viaRoute = await route({ request: new Request(ORIGIN + "/api/taxonomy/stats"), env: env() });
  assert.equal(viaRoute.status, 200);
  const before = one("SELECT COUNT(*) AS n FROM tax_nodes").n;
  await G("/search?q=" + encodeURIComponent("%' OR 1=1 --"));
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes").n, before);
});
