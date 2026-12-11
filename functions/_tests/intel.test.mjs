// The Industrial Intelligence Center, phase 2 (tables, source registry, taxonomy):
//   - schema/intel.sql + the generated source seed load on node:sqlite next to every other schema file, and pass deploy/check_schema.py;
//   - the seed and functions/_lib/taxonomy-data.js are current (tools/intel_sources.py --check);
//   - the registry: unique ids, known sections, https links, paid sources are never collected automatically;
//   - the taxonomy covers every sector string the site's own data uses (factories, members, tenders, awards, projects, events).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { sectorsOf, hsOf, sectorName, norm, SECTOR_KEYS, TAXONOMY } from "../_lib/taxonomy.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("intel schema + seed: load on sqlite, idempotent, pass check_schema", () => {
  const db = new DatabaseSync(":memory:");
  const files = fs.readdirSync(path.join(ROOT, "schema")).filter((f) => f.endsWith(".sql")).sort();
  for (let i = 0; i < 2; i++) for (const f of files) db.exec(read("schema/" + f)); // twice: every deploy re-applies them
  const n = db.prepare("SELECT COUNT(*) AS n FROM intel_sources").get().n;
  assert.equal(n, JSON.parse(read("config/intel-sources.json")).sources.length);
  for (const t of ["intel_jobs", "intel_opps", "intel_projects", "intel_matches", "intel_saved", "intel_requests", "intel_notify", "admin_roles"])
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(t), t);
  // an AI estimate is stored as such, never as a sourced opportunity
  db.prepare("INSERT INTO intel_opps (id, kind, basis, title_ar, dedup_key, created_at, updated_at) VALUES ('x1','supply_need','ai_inferred','احتياج متوقع','k1','2026-12-11','2026-12-11')").run();
  assert.equal(db.prepare("SELECT basis, review FROM intel_opps WHERE id='x1'").get().basis, "ai_inferred");
  execFileSync("python3", [path.join(ROOT, "deploy/check_schema.py"), path.join(ROOT, "schema")], { stdio: "pipe" });
});

test("generated files are current", () => {
  execFileSync("python3", [path.join(ROOT, "tools/intel_sources.py"), "--check"], { stdio: "pipe" });
});

test("source registry rules", () => {
  const { sources } = JSON.parse(read("config/intel-sources.json"));
  const ids = new Set();
  for (const s of sources) {
    assert.ok(!ids.has(s.id), "duplicate " + s.id); ids.add(s.id);
    if (s.access === "not reachable") assert.equal(s.collect, "manual", s.id);
    else assert.match(s.official_url, /^https:\/\//, s.id);
    assert.ok(["auto", "link", "manual"].includes(s.collect), s.id);
    assert.ok([1, 2, 3].includes(s.priority), s.id);
    if (/paid|subscription|مدفوع|اشتراك/i.test(s.access)) assert.notEqual(s.collect, "auto", "paid source collected automatically: " + s.id);
  }
});

test("taxonomy: matching rules", () => {
  assert.equal(SECTOR_KEYS.length, TAXONOMY.sectors.length);
  assert.deepEqual(sectorsOf("حواجز أمنية وبوابات"), ["safety_security"]);
  assert.deepEqual(sectorsOf("الإلكترونيات"), ["it_telecom"]);
  assert.deepEqual(sectorsOf("بالألمنيوم"), ["metals"]);
  assert.deepEqual(sectorsOf("الآلات الصناعية"), ["machinery"]);
  assert.ok(sectorsOf("Supply of bollards and road blockers").includes("safety_security"));
  assert.ok(!sectorsOf("نقل الكهرباء").includes("vehicles_transport"));
  for (const s of ["تحديد المواقع", "بطاقات", "رياض", ""]) assert.deepEqual(sectorsOf(s), [], s);
  assert.equal(norm("الإمارات"), norm("الامارات"));
  assert.ok(hsOf(["metals"]).includes("76"));
  assert.equal(sectorName("metals", "en").length > 0, true);
});

test("taxonomy covers every sector string of the site's data", () => {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  for (const f of ["oldfac", "factories", "real", "projects"]) vm.runInContext(read("data/" + f + ".js"), ctx);
  const seen = new Map(), add = (s, from) => { if (typeof s === "string" && s.trim()) seen.set(s.trim(), from); };
  (ctx.MIGOLDFAC || []).forEach((r) => add(r[1], "members"));
  (ctx.MIGFAC || []).forEach((r) => add(r.sector_ar, "factories"));
  for (const [k, v] of Object.entries(ctx.REAL || {})) if (Array.isArray(v) && k !== "market") v.forEach((x) => x && add(x.sector_ar || x.sector, k));
  ((ctx.MIG || {}).PROJECTS_REAL || []).forEach((p) => add(p.sector_ar || p.sector || p.type, "projects"));
  // general labels with no single industry (kept explicit so a new uncovered string fails here)
  const GENERAL = new Set(["العلامات التجارية الخاصة والتصنيع التعاقدي"]);
  const miss = [...seen].filter(([s]) => !GENERAL.has(s) && !sectorsOf(s).length).map(([s, f]) => f + ": " + s);
  assert.ok(seen.size > 400, "sector strings found: " + seen.size);
  assert.deepEqual(miss, []);
});
