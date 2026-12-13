// The master taxonomy v0.3 (owner 2026-12-12, Command 4): staging and, since khaled's approval of 23:39 Cairo, live; read only, nothing pending lost.
// D1 = node:sqlite with every schema/*.sql (pay-helpers.mjs) + schema-taxonomy/*.sql + schema-staging/*.sql applied twice (idempotent).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { D1, ORIGIN } from "./pay-helpers.mjs";
import { handleMasterTaxonomy, rfqStatus, publicText } from "../_lib/master-taxonomy.js";
import { handleAuth } from "../_lib/auth.js";
import { classify, CRITERIA, BANDS } from "../_lib/rfq-engine.js";
import { setProductPrimary, canonicalOf, primaryViolations } from "../_lib/product-rules.js";
import { onRequest as route } from "../api/taxonomy/[[path]].js";

const ROOT = new URL("../..", import.meta.url).pathname;
const SDIRS = ["../../schema-taxonomy/", "../../schema-staging/"].map(u => new URL(u, import.meta.url));
const STAGING_SQL = SDIRS.flatMap(D => readdirSync(D).filter(f => f.endsWith(".sql")).sort().map(f => readFileSync(new URL(f, D), "utf8"))).join("\n");
function stagingDb() { const d = new D1(); d.db.exec(STAGING_SQL); d.db.exec(STAGING_SQL); return d; }
let DB = null;
const env = (over = {}) => ({ DB: DB || (DB = stagingDb()), STAGING: "1", ...over });
const G = async (path, e = env()) => { const r = await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy" + path), e); return { status: r.status, j: await r.json() }; };
const one = sql => env().DB.rows(sql)[0];

test("the committed seed is what the approved v0.3 JSON makes, and it only adds", () => {
  execFileSync("python3", ["tools/master_taxonomy.py", "--check"], { cwd: ROOT });
  execFileSync("python3", ["deploy/check_schema.py", "schema-taxonomy"], { cwd: ROOT });
});

test("every node, name, legacy mapping and log entry is loaded, none approved, nothing lost", () => {
  /* 6850 original nodes plus S120 and S120.01 (khaled 23:42: «مش منتج مصنع اعمل قطاع باسم منتجات غير مصنعه») */
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes").n, 6852);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE version = '0.3'").n, 6850);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE status = 'approved'").n, 0, "v0.3 is approved for staging, no node is approved");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE status = 'deprecated'").n, 12);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE level = 1 AND status = 'proposed'").n, 120);
  assert.deepEqual(env().DB.rows("SELECT level, COUNT(*) AS n FROM tax_nodes WHERE status = 'proposed' GROUP BY level ORDER BY level").map(r => r.n), [120, 579, 795, 1147, 4199]);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_groups").n, 20);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_names").n, 2 * 6852 + 2 * 20);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_legacy_map").n, 3108, "every legacy value of the six platforms is kept");
  assert.deepEqual(env().DB.rows("SELECT platform, COUNT(*) AS n FROM tax_legacy_map GROUP BY platform ORDER BY platform").map(r => r.platform + ":" + r.n), ["EG:901", "KW:204", "OM:220", "QA:350", "SA:660", "UAE:773"]);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_legacy_map WHERE legacy_ref IS NOT NULL").n, 52, "the four 13-item lists keep their legacy codes");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_legacy_map WHERE match = 'excluded' AND node_id IS NULL AND awarding_authority_code IS NOT NULL").n, 13, "AG_SECTOR is a separate dimension");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_legacy_map WHERE node_id IS NOT NULL AND node_id NOT IN (SELECT id FROM tax_nodes)").n, 0);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE parent_id NOT IN (SELECT id FROM tax_nodes) AND parent_id NOT IN (SELECT id FROM tax_groups)").n, 0, "no orphan");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE status = 'deprecated' AND (replaced_by IS NULL OR replaced_by NOT IN (SELECT id FROM tax_nodes))").n, 0, "every retired code points to a live one");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_awarding_authority").n, 13);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_changelog WHERE version = '0.3'").n, 28);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_changelog").n, 53, "the owner reviews add five, three, six (product rules, 22:31), three (decisions and review, 22:43), five (go-live decisions, 23:42), one (product family, 00:08), one (packaging, 00:14) and one (S008 and S095, 09:11) entries");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_changelog WHERE version = '0.3-r5'").n, 5);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_changelog WHERE version = '0.3-r4'").n, 3);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_changelog WHERE version = '0.3-r3'").n, 6);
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

test("the API answers on staging and live (khaled 23:39), reads only, and validates its input", async () => {
  const live = await G("/stats", env({ STAGING: "" }));
  assert.equal(live.status, 200, "live since khaled's approval"); assert.equal(live.j.env, "live");
  assert.equal((await G("/stats", env({ STAGING: undefined }))).j.env, "live");
  assert.equal((await G("/stats")).j.env, "staging");
  assert.equal(live.j.version.version, "0.3-r8"); assert.equal(live.j.public, true, "a visitor of the live site gets the public stats");
  assert.equal((await G("/stats")).j.revision, null, "the review fixes r1 to r4 are covered by «نفذ»: nothing older waits");
  const post = await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/stats", { method: "POST", body: "{}" }), env());
  assert.equal(post.status, 405);
  const s = await G("/stats");
  assert.equal(s.status, 200); assert.equal(s.j.version.approved_for, "live"); assert.equal(s.j.awarding_authority, 13);
  const g = await G("/groups");
  assert.equal(g.j.groups.length, 20); assert.equal(g.j.groups.reduce((a, x) => a + x.sectors.length, 0), 120);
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
  assert.equal((await G("/changes")).j.rows.length, 53);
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

test("a request is called expired or cancelled only with evidence from its original source", () => {
  const T = "2026-12-12", R = { deadline: "2026-09-07", posted: "2026-08-23" };
  assert.equal(rfqStatus(R, T), "HISTORICAL_CURRENT_STATUS_UNVERIFIED", "a past closing date in our copy proves nothing about the source");
  assert.equal(rfqStatus(R, T, { source_state: "REDIRECTS_TO_LIST", proves_status: 0 }), "HISTORICAL_CURRENT_STATUS_UNVERIFIED", "a link that leads to a list page proves nothing");
  assert.equal(rfqStatus(R, T, { source_state: "CLOSED", proves_status: 1 }), "CANCELLED_OR_EXPIRED");
  assert.equal(rfqStatus(R, T, { source_state: "CANCELLED", proves_status: 1 }), "CANCELLED_OR_EXPIRED");
  assert.equal(rfqStatus(R, T, { source_state: "CLOSED", proves_status: 0 }), "HISTORICAL_CURRENT_STATUS_UNVERIFIED", "a check that does not prove it is not evidence");
  assert.equal(rfqStatus(R, T, { source_state: "ARCHIVED_RECORD", proves_status: 1 }), "HISTORICAL_PROCUREMENT_RECORD");
  assert.equal(rfqStatus({ ...R, rfq_verified: 1, source_verified_at: "2026-08-24" }, T), "HISTORICAL_CURRENT_STATUS_UNVERIFIED", "a past date is never active");
  assert.equal(rfqStatus({ deadline: null, posted: "2026-10-28" }, T), "HISTORICAL_CURRENT_STATUS_UNVERIFIED");
  assert.equal(rfqStatus({ deadline: null, posted: "2026-12-01" }, T), "UNVERIFIED_PROCUREMENT_LEAD");
  assert.equal(rfqStatus({ deadline: "2026-12-30", posted: "2026-12-10" }, T), "AWAITING_REVIEW");
  assert.equal(rfqStatus({ deadline: "2026-12-30", posted: "2026-12-10", rfq_verified: 1 }, T), "AWAITING_REVIEW", "verified needs a source check date too");
  assert.equal(rfqStatus({ deadline: "2026-12-30", posted: "2026-12-10", rfq_verified: 1, source_verified_at: "2026-12-11" }, T), "CONFIRMED_ACTIVE_RFQ");
  assert.equal(rfqStatus({ deadline: "2026-12-30", posted: "2026-12-10" }, T, { source_state: "OPEN", proves_status: 1 }), "CONFIRMED_ACTIVE_RFQ");
});

test("fixed confidence criteria: the score says which words chose the sector, and a vague title gets none", () => {
  const t = classify({ title: "توريد وسادات حماية (Tuff Pads)", description: "توريد وسادات حماية / أنابيب إسفنجية واقية وأربطة كابلات من النايلون، وفق الصور المرجعية المرفقة.", qty: "غير محدد" });
  assert.equal(t.primary, "S023"); assert.equal(t.score, 65); assert.equal(t.band, "MEDIUM");
  assert.deepEqual(t.criteria.map(c => c.code + (c.met ? "+" : "-")), ["C1+", "C2+", "C3-", "C4-", "C5-", "C6+"]);
  assert.deepEqual(t.sectors[0].terms.map(x => x.term).sort(), ["انابيب اسفنجيه", "اربطه كابلات", "نايلون"].sort(), "a foam tube is a plastics product, not a pipe; cable ties are not cables");
  assert.equal(t.sectors.length, 1, "no other sector matched");
  const v = classify({ title: "طلب توريد مواد", description: "", qty: "" });
  assert.equal(v.primary, null); assert.equal(v.decision, "PENDING_CLASSIFICATION");
  assert.equal(CRITERIA.reduce((n, c) => n + c.points, 0), 100);
  assert.deepEqual(BANDS.map(b => b.min), [80, 60, 40, 0]);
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
  assert.equal(t.primary_sector_id, "S023"); assert.equal(t.related.length, 0); assert.equal(t.dropped_related.length, 2);
  assert.equal(t.rfq_status, "HISTORICAL_CURRENT_STATUS_UNVERIFIED", "013781: no evidence from the source that it ended or was cancelled");
  assert.equal(t.dates.published, "2026-08-23"); assert.equal(t.dates.closing, "2026-09-07"); assert.equal(t.dates.archive_saved, "2026-12-12"); assert.equal(t.dates.source_checked, "2026-12-12");
  assert.equal(t.source_check.state, "REDIRECTS_TO_LIST"); assert.equal(t.source_check.proves_status, false);
  assert.equal(t.source_kind, "HISTORICAL_ARCHIVE"); assert.match(t.source_kind_note, /ليس بالضرورة مصدراً لطلب شراء نشط/);
  assert.equal(t.confidence.score, 65); assert.equal(t.confidence.agrees, true); assert.equal(t.confidence_score, undefined, "the earlier estimate is not shown as the confidence");
  assert.equal(t.buyer_ownership_final, false, "«unverified» is not an ownership class");
  assert.equal(r.j.rows.find(x => x.entity_id === "013738").buyer_ownership_final, true);
  assert.equal(r.j.rows.filter(x => x.rfq_status === "CANCELLED_OR_EXPIRED").length, 0, "no source says any request ended");
  assert.equal(r.j.rows.find(x => x.entity_id === "17813").confidence.agrees, false, "where the engine disagrees the reviewer decides");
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
  assert.equal(aj.admin_view, true); assert.equal(aj.rows[0].tech_file, "data/oldrfq.js"); assert.ok(aj.rows.find(x => x.entity_id === "013781").previous_estimate);
  const al = await (await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/legacy?platform=UAE", { headers: { Authorization: "Bearer " + tok } }), e)).json();
  assert.ok(al.rows.every(x => x.tech_file), "the admin sees the file each value came from");
  const bad = await (await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/review", { headers: { Authorization: "Bearer nope" } }), e)).json();
  assert.equal(bad.admin_view, false);
});

test("khaled 2026-12-12 22:31: one primary sector per product, activities and end uses kept apart, disputes left to a person", async () => {
  const R = (await G("/rules")).j;
  assert.deepEqual(R.rules.map(r => r.code), ["PRODUCT_PRIMARY", "SUPPLIER_ACTIVITY", "APPLICATION_END_USE", "PRODUCT_FAMILY", "PACKAGING_PRIMARY"]);
  assert.deepEqual(R.roles.map(r => r.node_id + ":" + r.role).sort(), ["S023.05.01.01.03:CANONICAL_PRODUCT", "S051.04.01.01.02:APPLICATION_END_USE", "S106.03.01.02.01:INDUSTRY_PROCUREMENT_RELATION"]);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE id IN ('S023.05.01.01.03','S106.03.01.02.01','S051.04.01.01.02')").n, 3, "no sector node is deleted or merged");
  /* HDPE: whichever tree it is picked from, the product is filed under S023 */
  for (const id of ["S106.03.01.02.01", "S051.04.01.01.02", "S023.05.01.01.03"]) assert.equal((await canonicalOf(env().DB, id)).node, "S023.05.01.01.03");
  const d = new D1(); d.db.exec(STAGING_SQL);
  const a = await setProductPrimary(d, "test:p1", "S106.03.01.02.01", "test", "2026-12-12 22:40:00");
  assert.equal(a.node, "S023.05.01.01.03"); assert.equal(a.role_of_given_node, "INDUSTRY_PROCUREMENT_RELATION");
  await assert.rejects(setProductPrimary(d, "test:p1", "S106.01.01.01.01", "test", "2026-12-12 22:40:00"), e => e.code === "duplicate_primary");
  await assert.rejects(setProductPrimary(d, "test:p2", "S106", "test", "2026-12-12 22:40:00"), e => e.code === "not_a_product");
  assert.throws(() => d.db.exec("INSERT INTO tax_assignments (entity_type, entity_id, node_id, is_primary, assigned_by, assigned_at) VALUES ('product', 'test:p1', 'S029.01.01.01.01', 1, 'raw', 'x')"), /UNIQUE/, "the database refuses a second primary too");
  assert.deepEqual(await primaryViolations(d), []);
  /* the other 167 product names in several sectors wait for the owner */
  assert.deepEqual([R.duplicates.total, R.duplicates.decided, R.duplicates.pending], [168, 1, 167]);
  assert.deepEqual(R.violations, []);
  /* the two disputed records: side by side, pending, not decided by the engine */
  const D = Object.fromEntries(R.disputes.map(x => [x.entity_id, x]));
  assert.deepEqual(Object.keys(D).sort(), ["013777", "17813"]);
  for (const x of Object.values(D)) {
    /* khaled's 22:43 decision is its own row, read over the dispute; the dispute row itself stays pending, as history */
    assert.equal(x.dispute_status, "PENDING_HUMAN_APPROVAL"); assert.equal(x.decided, null); assert.equal(x.status, "DECIDED_FOR_STAGING");
    assert.ok(x.original.title && x.original.source_url && x.engine.sector && x.reviewer.sector && x.source_check);
  }
  assert.deepEqual([D["17813"].owner_decision.primary_sector, D["17813"].owner_decision.related_sector, D["17813"].owner_decision.scope], ["S029", "S106", "staging"]);
  assert.deepEqual([D["013777"].owner_decision.primary_sector, D["013777"].owner_decision.related_sector, D["013777"].owner_decision.not_primary_sector], ["S027", null, "S115"]);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_disputes WHERE status = 'PENDING_HUMAN_APPROVAL'").n, 2, "the dispute rows are not rewritten");
  assert.deepEqual([D["17813"].engine.sector, D["17813"].reviewer.sector], ["S106", "S029"]);
  assert.deepEqual([D["013777"].engine.sector, D["013777"].reviewer.sector], ["S115", "S027"]);
  assert.match(D["013777"].original.description, /رمل الشاطئ المغسول/);
  assert.equal(one("SELECT status FROM tax_assignment_review WHERE entity_id = '17813'").status !== "APPROVED", true);
  const rv = (await G("/review")).j.rows;
  assert.equal(rv.find(x => x.entity_id === "17813").dispute.status, "PENDING_HUMAN_APPROVAL");
  assert.equal(rv.find(x => x.entity_id === "17813").owner_decision.primary_sector, "S029");
  assert.equal(rv.find(x => x.entity_id === "013777").owner_decision.primary_sector, "S027");
  assert.equal(rv.find(x => x.entity_id === "15946").owner_decision, null);
  assert.equal(rv.find(x => x.entity_id === "15946").dispute, null);
  assert.equal(one("SELECT approved_by FROM tax_versions WHERE version = '0.3-r3'").approved_by, null);
});

test("khaled 2026-12-12 22:43: the 167 names in several sectors reviewed one by one; the review itself is kept as written", async () => {
  const V = (await G("/rules")).j.review;
  assert.equal(V.available, true); assert.equal(V.total, 167);
  assert.deepEqual(env().DB.rows("SELECT status, COUNT(*) AS n FROM tax_duplicate_review GROUP BY status ORDER BY status").map(r => r.status + ":" + r.n),
    ["PENDING_HUMAN_REVIEW:31", "RECOMMENDED_PENDING_APPROVAL:120", "SEPARATE_PRODUCTS_RECOMMENDED:16"], "the review rows are not rewritten");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_duplicate_review WHERE approved_by IS NOT NULL OR status IN ('APPROVED','REJECTED')").n, 0, "the decisions live in their own table");
  for (const r of V.rows) {
    assert.ok(r.original_sectors.length >= 2 && r.rationale_ar && r.nodes.length >= 2, "row " + r.n);
    const prim = r.nodes.filter(x => x.recommended_role === "PRIMARY_PRODUCT");
    assert.ok(prim.length <= 1, "at most one primary node, row " + r.n);
    if (r.status === "APPROVED") assert.ok(r.recommended_node_id && r.recommended_sector_id && one(`SELECT id FROM tax_nodes WHERE id = '${r.recommended_node_id}'`), "row " + r.n);
    else if (r.status !== "PENDING_RULE") { assert.equal(prim.length, 0, "no primary for row " + r.n); assert.equal(r.recommended_node_id, null); }
  }
  /* the review names the same 167 the live check still lists as pending */
  const pend = new Set((await G("/rules")).j.duplicates.groups.filter(g => !g.decided).map(g => g.name_en.toLowerCase().trim()));
  assert.deepEqual([...pend].sort(), V.rows.map(r => r.name_key).sort());
  assert.deepEqual(V.rows.filter(r => r.n === 57).map(r => [r.recommended_node_id, r.recommended_sector_id]), [["S106.03.01.01.05", "S029"]]);
  /* no original node moved, merged or deleted; no product role written, no primary assignment made */
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE version = '0.3'").n, 6850);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_product_roles").n, 3);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_duplicate_review_nodes WHERE node_id NOT IN (SELECT id FROM tax_nodes)").n, 0);
  assert.equal(one("SELECT approved_by FROM tax_versions WHERE version = '0.3-r4'").approved_by, null);
});

test("khaled 2026-12-12 23:39 and 23:42: his decisions on the 167 names, the new sector S120, nothing deleted or moved", async () => {
  const V = (await G("/rules")).j.review;
  assert.equal(V.decisions, 167);
  /* with khaled's later rulings of 00:08 («عائلة المنتج», r6: 4 names) and 00:14 («في التغليف S097», r7: 15 names and 126) 136 are approved; with «S008 - S095» (13 Dec 09:11, r8) 47 and 122 are approved too: 138 */
  assert.deepEqual(V.counts, { APPROVED: 138, KEPT_SEPARATE: 29 });
  const row = n => V.rows.find(r => r.n === n);
  /* «الكاميرات في القطاع المدني الامن والحراسه» */
  for (const n of [30, 95, 156]) assert.equal(row(n).recommended_sector_id, "S084", "row " + n);
  assert.ok(row(30).nodes.some(x => x.node_id === "S084.04.01.01.01" && x.recommended_role === "PRIMARY_PRODUCT"));
  /* «مش منتج مصنع اعمل قطاع باسم منتجات غير مصنعه» */
  for (const n of [97, 107, 128, 133, 163, 164]) {
    assert.equal(row(n).recommended_node_id, "S120.01", "row " + n);
    assert.ok(row(n).nodes.every(x => x.recommended_role !== "PRIMARY_PRODUCT"), "the original items become relations, row " + n);
  }
  /* «القطاع الطبيعي»: existing sectors reused, no duplicate food or gases sector */
  assert.deepEqual([32, 62, 69, 73, 96, 130].map(n => row(n).recommended_node_id), ["S027.04.01.01.01", "S027.05.01.01.05", "S004.05.01.01", "S101.03.01.01.01", "S033.04.01.01.03", "S014.03"]);
  /* «عادي الاسم العام»: kept as it is in each sector */
  for (const n of [9, 11, 15, 22, 61, 64, 65, 66, 72, 78, 103, 110, 143]) { assert.equal(row(n).status, "KEPT_SEPARATE"); assert.ok(row(n).nodes.every(x => x.recommended_role === "SEPARATE_PRODUCT")); }
  for (const n of [47, 122]) assert.equal(row(n).decision.version, "0.3-r8", "only khaled's r8 answer covers row " + n);
  assert.equal(row(126).recommended_sector_id, "S097", "the printed cartons follow the packaging rule");
  assert.ok(V.rows.filter(r => r.status === "PENDING_RULE").every(r => r.policy === "MATERIAL_VS_PACKAGING" || r.policy === "MATERIAL_VS_PRODUCT"));
  assert.equal(row(57).recommended_node_id, "S106.03.01.01.05", "an approved recommendation keeps its node");
  /* every primary node exists, and each decision names the review it answers */
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_duplicate_review_decisions WHERE primary_node_id IS NOT NULL AND primary_node_id NOT IN (SELECT id FROM tax_nodes)").n, 0);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_duplicate_review_decisions WHERE n NOT IN (SELECT n FROM tax_duplicate_review)").n, 0);
  /* the new sector: in group G19 beside real estate, two nodes, both names */
  const s = (await G("/node?id=S120", env({ STAGING: "" }))).j;
  assert.equal(s.node.group_id, "G19"); assert.equal(s.children.length, 1); assert.equal(s.children[0].id, "S120.01");
  assert.equal(one("SELECT name FROM tax_names WHERE node_id = 'S120' AND lang = 'ar'").name, "منتجات غير مصنّعة");
  const t = (await G("/tree", env({ STAGING: "" }))).j;
  assert.ok(t.groups.find(g => g.id === "G19").sectors.some(x => x.id === "S120"));
  /* pending counts in the tree follow the decisions: 3 names and 19 rules still wait */
  const waiting = env().DB.rows(`SELECT COUNT(DISTINCT d.n) AS n FROM tax_duplicate_review d JOIN tax_duplicate_review_decisions k ON k.n = d.n WHERE k.status IN ('PENDING_RULE','PENDING_HUMAN_REVIEW')`)[0].n;
  assert.equal(waiting, 22);
  /* the 13 legacy lists and codes stay exactly as they were */
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_legacy_map").n, 3108);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_product_roles").n, 3);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_assignments").n, 0);
  execFileSync(process.execPath, ["tools/owner_decisions_r5.mjs", "--check"], { cwd: ROOT });
});

test("khaled 2026-12-13 00:08 «عائلة المنتج»: a product follows its product family; the material item stays as a relation; r5 rows untouched", async () => {
  const V = (await G("/rules")).j.review, row = n => V.rows.find(r => r.n === n);
  const fam = { 75: ["S102", "S102.01.01.01.02", "S024.05.01.01.01"], 80: ["S101", "S101.04.01.01.04", "S033.05.01.01.02"],
    138: ["S105", "S105.01.01.02.03", "S033.05.01.01.05"], 166: ["S042", "S042.04.01.02.03", "S034.02.01.02.01"] };
  for (const [n, [sec, node, material]] of Object.entries(fam)) {
    const r = row(+n);
    assert.equal(r.status, "APPROVED"); assert.equal(r.recommended_sector_id, sec); assert.equal(r.recommended_node_id, node);
    assert.equal(r.decision.version, "0.3-r6"); assert.ok(r.decision.basis_ar.startsWith("قرار خالد «عائلة المنتج»"));
    assert.equal(r.recommendation.node_id, material, "the original recommendation stays visible");
    assert.deepEqual(r.nodes.filter(x => x.recommended_role === "PRIMARY_PRODUCT").map(x => x.node_id), [node]);
    assert.equal(r.nodes.find(x => x.node_id === material).recommended_role, "RELATED_PROCUREMENT", "the material item is kept as a relation");
  }
  assert.equal(V.rows.filter(r => r.status === "PENDING_RULE").length, 0, "with the packaging rule (r7) no rule still waits");
  /* additive: the r5 decision rows are exactly as written, every node still there */
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_duplicate_review_decisions WHERE status = 'PENDING_RULE'").n, 19);
  assert.equal(one("SELECT status FROM tax_duplicate_review_decisions WHERE n = 75").status, "PENDING_RULE");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_review_decisions_now").n, 167);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes").n, 6852);
  assert.equal(one("SELECT approved_for FROM tax_versions WHERE version = '0.3-r6'").approved_for, "live");
  /* the tree's pending counts follow the newest ruling */
  const t = (await G("/node?id=S102")).j;
  assert.ok(t.review_items.some(x => x.n === 75 && x.status === "APPROVED" && x.recommended_sector_id === "S102"));
  execFileSync(process.execPath, ["tools/owner_decisions_r6.mjs", "--check"], { cwd: ROOT });
});

test("khaled 2026-12-13 00:14 «في التغليف S097»: packaging products go under packaging; the material item stays as a relation", async () => {
  const V = (await G("/rules")).j.review, row = n => V.rows.find(r => r.n === n);
  const pack = { 28: "S097.01.01.02.01", 29: "S097.04.01.01.04", 46: "S097.04.01.01.03", 74: "S097.03.01.01.02", 86: "S097.01.01.01.02",
    113: "S097.04.02.01.02", 114: "S097.03.01.01.04", 115: "S097.01.01.01.04", 117: "S097.03.01.01.03", 118: "S097.05.01.02.04",
    119: "S097.01.01.02.04", 120: "S097.01.01.01.03", 121: "S097.06.01.02.02", 139: "S097.05.01.01.03", 148: "S097.05.01.01.02", 126: "S097.04.02.01.01" };
  for (const [n, node] of Object.entries(pack)) {
    const r = row(+n);
    assert.equal(r.status, "APPROVED", "row " + n); assert.equal(r.recommended_sector_id, "S097"); assert.equal(r.recommended_node_id, node);
    assert.equal(r.decision.version, "0.3-r7");
    assert.deepEqual(r.nodes.filter(x => x.recommended_role === "PRIMARY_PRODUCT").map(x => x.node_id), [node]);
    assert.ok(r.nodes.filter(x => x.node_id !== node).every(x => x.recommended_role !== "PRIMARY_PRODUCT"), "the other item stays, as a relation");
  }
  for (const n of [47, 122]) assert.equal(row(n).decision.version, "0.3-r8", "r7 did not cover row " + n);
  /* additive: r5 and r6 rows as written, every node still there */
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_duplicate_review_decisions WHERE status = 'PENDING_RULE'").n, 19);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_duplicate_review_rulings WHERE version = '0.3-r6'").n, 4);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_duplicate_review_rulings WHERE version = '0.3-r7'").n, 16);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes").n, 6852);
  execFileSync(process.execPath, ["tools/owner_decisions_r7.mjs", "--check"], { cwd: ROOT });
});

test("khaled 2026-12-13 09:11 «S008 - S095»: coveralls under ready-made garments, children's play equipment under S095; the other item stays as a relation", async () => {
  const V = (await G("/rules")).j.review, row = n => V.rows.find(r => r.n === n);
  for (const [n, sec, node, other] of [[47, "S008", "S008.04.01.02.02", "S100.04.01.01.01"], [122, "S095", "S095.04.01.01.04", "S113.02.01.01.04"]]) {
    const r = row(n);
    assert.equal(r.status, "APPROVED", "row " + n); assert.equal(r.recommended_sector_id, sec); assert.equal(r.recommended_node_id, node);
    assert.equal(r.decision.version, "0.3-r8");
    assert.deepEqual(r.nodes.filter(x => x.recommended_role === "PRIMARY_PRODUCT").map(x => x.node_id), [node]);
    assert.ok(r.nodes.some(x => x.node_id === other && x.recommended_role !== "PRIMARY_PRODUCT"), "the other item stays, as a relation");
  }
  assert.equal(V.rows.filter(r => r.status === "PENDING_HUMAN_REVIEW").length, 0, "no name waits for khaled any more");
  /* additive: every earlier row and node as written */
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_duplicate_review_rulings WHERE version = '0.3-r7'").n, 16);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_duplicate_review_rulings WHERE version = '0.3-r8'").n, 2);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes").n, 6852);
  assert.equal(one("SELECT approved_for FROM tax_versions WHERE version = '0.3-r8'").approved_for, "live");
  execFileSync(process.execPath, ["tools/owner_decisions_r8.mjs", "--check"], { cwd: ROOT });
});

test("khaled 2026-12-13 00:21-00:22 «نفّذ الإخفاء» / «أدوات المراجعة بس»: live visitors get the tree, search and item details only", async () => {
  const live = env({ STAGING: "" });
  for (const p of ["/rules", "/review", "/changes", "/legacy?platform=UAE"]) {
    const x = await G(p, live);
    assert.equal(x.status, 403, p + " is for a signed-in admin on the live site"); assert.equal(x.j.code, "admin_only");
  }
  const s = (await G("/stats", live)).j;
  assert.deepEqual(Object.keys(s).sort(), ["admin", "env", "legacy", "levels", "public", "review_summary", "version"]);
  assert.deepEqual(s.version, { version: "0.3-r8" }); assert.equal(s.admin, false);
  assert.deepEqual(s.review_summary.counts, { APPROVED: 138, KEPT_SEPARATE: 29 });
  const n = (await G("/node?id=S102", live)).j;
  for (const k of ["decisions", "review_items", "product_roles", "replaces"]) assert.equal(n[k], undefined, k + " is not public");
  assert.deepEqual(n.legacy, []); assert.equal(n.public, true);
  assert.ok(!/خالد|khaled/i.test(JSON.stringify(n)), "no owner wording in the public item");
  assert.ok(n.children.length > 0 && n.node.id === "S102");
  /* staging keeps everything for the owner's review */
  assert.equal((await G("/rules")).status, 200); assert.ok((await G("/node?id=S102")).j.review_items.length > 0);
  /* a signed-in admin of the live site still gets them */
  const e = env({ STAGING: "", AUTH_SECRET: "test-secret-not-real-0123456789", RESEND_API_KEY: "re_test_dummy" });
  const tok = await adminToken(e);
  const a = await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/rules", { headers: { Authorization: "Bearer " + tok } }), e);
  assert.equal(a.status, 200);
  const as = await (await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/stats", { headers: { Authorization: "Bearer " + tok } }), e)).json();
  assert.equal(as.admin, true); assert.ok(as.version.note);
});

test("khaled 2026-12-12 22:45: the redesigned tree reads the same taxonomy, lazily, with rolled-up counts", async () => {
  /* every node's parent is its code prefix (level 1: its group), which the roll-up and the tree's auto-expand rely on */
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE level > 1 AND parent_id != substr(id, 1, length(id) - 3)").n, 0);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE level = 1 AND parent_id != group_id").n, 0);
  const t = (await G("/tree")).j;
  assert.equal(t.groups.length, 20);
  assert.equal(t.groups.reduce((a, g) => a + g.sectors.length, 0), 120);
  assert.equal(t.totals.products, one("SELECT COUNT(*) AS n FROM tax_nodes WHERE level = 5 AND status != 'deprecated'").n);
  const s23 = t.groups.flatMap(g => g.sectors).find(s => s.id === "S023");
  assert.equal(s23.kids, one("SELECT COUNT(*) AS n FROM tax_nodes WHERE parent_id = 'S023'").n);
  assert.equal(s23.counts.products, one("SELECT COUNT(*) AS n FROM tax_nodes WHERE level = 5 AND status != 'deprecated' AND id LIKE 'S023.%'").n);
  const c = (await G("/tree?parent=S023")).j.children;
  assert.deepEqual(c.map(x => x.id), env().DB.rows("SELECT id FROM tax_nodes WHERE parent_id = 'S023' ORDER BY sort_order, id").map(x => x.id));
  assert.equal(c.reduce((a, x) => a + x.counts.products, 0), s23.counts.products);
  const al = (await G("/tree?parent=S023&all=1")).j.nodes;
  assert.equal(al.length, one("SELECT COUNT(*) AS n FROM tax_nodes WHERE id LIKE 'S023.%'").n);
  assert.equal((await G("/tree?parent=G01")).j.children.length, t.groups.find(g => g.id === "G01").sectors.length);
  assert.equal((await G("/tree?parent=S9")).status, 400);
  assert.equal((await G("/tree?parent=S999")).status, 404);
  /* search: Arabic, English and code; the ancestors come with each match so the tree can open to it */
  const h = (await G("/search?tree=1&q=HDPE")).j;
  assert.ok(h.results.some(x => x.id === "S023.05.01.01.03"));
  for (const r of h.results) for (let i = 4; i < r.id.length; i += 3) assert.ok(h.ancestors.some(a => a.id === r.id.slice(0, i)), "ancestor of " + r.id);
  assert.ok(h.groups.some(g => g.id === "G01"));
  const code = (await G("/search?tree=1&q=s023.05")).j;
  assert.ok(code.results.every(x => x.id.startsWith("S023.05")) && code.results.length >= 1);
  assert.ok((await G("/search?tree=1&q=" + encodeURIComponent("مواسير"))).j.total > 0);
  assert.ok(Array.isArray((await G("/search?q=HDPE")).j.results), "the old search answer is unchanged");
  /* the details panel: activities, products, counts; no admin data for a visitor */
  const n = (await G("/node?id=S023")).j;
  assert.equal(n.products_total, s23.counts.products);
  assert.ok(n.activities.length > 0 && n.activities.every(x => x.level === 3));
  assert.equal(n.admin, false); assert.equal(n.admin_view, undefined);
  assert.equal((await G("/node?id=S023.05.01.01.03")).j.product_roles.length, 3, "HDPE: the canonical item and its two relations");
  assert.ok((await G("/node?id=G01")).j.counts.products > 0);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes").n, 6852);
});

test("khaled 2026-12-12 22:45: an admin's change is a request pending approval; the tree itself never changes", async () => {
  const e = env({ AUTH_SECRET: "test-secret-not-real-0123456789", RESEND_API_KEY: "re_test_dummy" });
  const P = (body, tok) => handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/proposals", { method: "POST", headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: JSON.stringify(body) }), e);
  const before = env().DB.rows("SELECT (SELECT COUNT(*) FROM tax_nodes) AS n, (SELECT COUNT(*) FROM tax_names) AS m, (SELECT group_concat(id || parent_id, ',') FROM tax_nodes) AS h")[0];
  assert.equal((await P({ kind: "ADD_CHILD", node_id: "S023", ar: "س", en: "x", reason: "test reason" })).status, 403, "visitors cannot send requests");
  assert.equal((await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/proposals"), e)).status, 403);
  assert.equal((await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/node?id=S023", { method: "POST" }), e)).status, 405, "every other path stays read only");
  const tok = await adminToken(e);
  const r = await P({ kind: "ADD_CHILD", node_id: "S023.05.01.01", ar: "مواسير تجريبية", en: "Test pipes", reason: "اختبار آلي فقط" }, tok);
  assert.equal(r.status, 201); const rj = await r.json();
  assert.deepEqual([rj.status, rj.applied], ["PENDING_APPROVAL", false]);
  assert.equal((await P({ kind: "EDIT_NAMES", node_id: "S023", en: "Plastics", reason: "اختبار آلي فقط" }, tok)).status, 201);
  assert.equal((await P({ kind: "MOVE_NODE", node_id: "S023.05", new_parent_id: "S106", reason: "اختبار آلي فقط" }, tok)).status, 201);
  for (const [b, code] of [
    [{ kind: "MOVE_NODE", node_id: "S023.05", new_parent_id: "S023.05.01", reason: "اختبار آلي" }, "bad_parent"],
    [{ kind: "MOVE_NODE", node_id: "S023.05", new_parent_id: "S106.03", reason: "اختبار آلي" }, "bad_level"],
    [{ kind: "ADD_CHILD", node_id: "S023.05.01.01.03", ar: "a", en: "b", reason: "اختبار آلي" }, "no_children"],
    [{ kind: "ADD_CHILD", node_id: "S023", ar: "a", en: "b", reason: "" }, "reason_required"],
    [{ kind: "DELETE", node_id: "S023", reason: "اختبار آلي" }, "bad_kind"],
    [{ kind: "EDIT_NAMES", node_id: "S999", ar: "a", reason: "اختبار آلي" }, "not_found"],
  ]) { const x = await P(b, tok); assert.equal((await x.json()).code, code); }
  const list = await (await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/proposals", { headers: { Authorization: "Bearer " + tok } }), e)).json();
  assert.equal(list.rows.length, 3); assert.ok(list.rows.every(x => x.status === "PENDING_APPROVAL" && x.requested_by === ADMIN));
  const nd = await (await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/node?id=S023", { headers: { Authorization: "Bearer " + tok } }), e)).json();
  assert.equal(nd.admin, true); assert.equal(nd.admin_view.proposals.length, 1); assert.ok(Array.isArray(nd.admin_view.history) && Array.isArray(nd.admin_view.pending_suggestions));
  const after = env().DB.rows("SELECT (SELECT COUNT(*) FROM tax_nodes) AS n, (SELECT COUNT(*) FROM tax_names) AS m, (SELECT group_concat(id || parent_id, ',') FROM tax_nodes) AS h")[0];
  assert.deepEqual(after, before, "no node, name or parent changed");
  assert.equal(one("SELECT name FROM tax_names WHERE node_id = 'S023' AND lang = 'en'").name, "Plastics Products");
  env().DB.db.exec("DELETE FROM tax_change_requests");
});
