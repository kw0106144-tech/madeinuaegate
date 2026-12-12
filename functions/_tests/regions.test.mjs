// The regional networks, Middle East pilot (owner 2026-12-12):
//   - config/regions.json holds the five regions and every country of the owner's five regional sheets;
//   - the Middle East sheet's 13 sources are all in the registry, none collected automatically, each with the sheet's status as it is;
//   - the access rule is the owner's own: premium the GCC, partner the GCC and Africa, strategic the world, nobody else anything;
//   - none of it is served as a file.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { canSee, countriesFor, countriesIn, scopesOf, REGIONS } from "../_lib/intel-access.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const REG = JSON.parse(read("config/regions.json"));
const GCC = ["AE", "BH", "KW", "OM", "QA", "SA"];

test("five regions, the Middle East is the pilot", () => {
  assert.deepEqual(REGIONS.map((r) => r.key), ["middle_east", "africa", "asia", "europe", "americas"]);
  assert.deepEqual(REGIONS.filter((r) => r.pilot).map((r) => r.key), ["middle_east"]);
});

test("countries as the owner's sheets list them", () => {
  assert.equal(REG.countries.length, 151); // 153 sheet rows; Egypt and Türkiye sit in two regions
  assert.equal(countriesIn("middle_east").length, 16);
  assert.equal(countriesIn("africa").length, 52);
  assert.equal(countriesIn("asia").length, 25);
  assert.equal(countriesIn("europe").length, 31);
  assert.equal(countriesIn("americas").length, 29);
  assert.deepEqual(REG.countries.filter((c) => c.gcc).map((c) => c.code).sort(), GCC);
  for (const c of ["EG", "TR"]) assert.equal(REG.countries.find((x) => x.code === c).regions.length, 2, c);
});

test("Middle East sheet sources: in the registry, never automatic, sheet status kept", () => {
  const { sources } = JSON.parse(read("config/intel-sources.json"));
  const byId = new Map(sources.map((s) => [s.id, s]));
  const rows = REG.region_sources.filter((r) => r.region === "middle_east");
  assert.equal(rows.length, 13);
  for (const r of rows) {
    assert.ok(byId.has(r.source_id), r.source_id);
    assert.match(r.sheet_status, /^(مصدر معروف|يحتاج تحقق)/, r.source_id);
  }
  for (const id of ["sa-etimad", "eg-etenders", "qa-monaqasat", "kw-capt", "om-esnad", "bh-tender-board", "jo-joneps", "iq-mop-notices", "tr-ekap"]) {
    assert.ok(["manual", "link"].includes(byId.get(id).collect), id);   // never automatic (Iraq: link only, per its copyright page)
    assert.equal(byId.get(id).in_daily, 0, id);
    assert.equal(byId.get(id).checked_on, "2026-12-12", id);           // terms and robots checked (or found unreadable) on that day
  }
  for (const id of ["eg-etenders", "qa-monaqasat", "kw-capt", "om-esnad", "bh-tender-board", "jo-joneps", "tr-ekap"]) assert.equal(byId.get(id).collect, "manual", id);
});

test("access: the owner's rule", () => {
  for (const p of ["visitor", "profile", "basic", "", undefined, "admin", "__proto__"]) assert.equal(countriesFor(p).length, 0, String(p));
  assert.deepEqual(countriesFor("premium"), GCC);
  for (const c of GCC) assert.ok(canSee("premium", c), c);
  for (const c of ["EG", "JO", "NG", "IN", "DE", "US"]) assert.ok(!canSee("premium", c), c);
  for (const c of [...GCC, "EG", "NG", "ZA", "ma"]) assert.ok(canSee("partner", c), c);
  for (const c of ["JO", "IQ", "TR", "IN", "DE", "US"]) assert.ok(!canSee("partner", c), c);
  assert.equal(countriesFor("partner").length, 6 + 52);
  assert.equal(countriesFor("strategic").length, 151);
  assert.ok(!canSee("strategic", "XX"));
  assert.deepEqual(scopesOf("strategic"), ["world"]);
});

test("seed loads and matches the config", () => {
  const db = new DatabaseSync(":memory:");
  const files = fs.readdirSync(path.join(ROOT, "schema")).filter((f) => f.endsWith(".sql")).sort();
  for (let i = 0; i < 2; i++) for (const f of files) db.exec(read("schema/" + f));
  assert.equal(db.prepare("SELECT COUNT(*) n FROM intel_countries").get().n, 151);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM intel_country_regions").get().n, 153);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM intel_source_regions").get().n, 13);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM intel_source_regions r LEFT JOIN intel_sources s ON s.id = r.source_id WHERE s.id IS NULL").get().n, 0);
  assert.deepEqual(db.prepare("SELECT plan, scope FROM intel_plan_access ORDER BY plan, scope").all().map((r) => r.plan + ":" + r.scope),
    ["partner:africa", "partner:gcc", "premium:gcc", "strategic:world"]);
});

test("nothing of it is a served file", () => {
  const build = read("deploy/build.sh");
  assert.doesNotMatch(build, /config\/(regions|intel-access)/);
});
