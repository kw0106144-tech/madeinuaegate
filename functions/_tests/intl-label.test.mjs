// node --test functions/_tests/intl-label.test.mjs — records from other countries are labelled «دولية» (owner 2026-12-13 «بدل محلية اكتب
// دولية»): data/regions.js MIGREG.intl / intlLabel decide it from a record's own fields only (no UAE emirate + a country that is not the
// UAE, or a market of its own other than the local one), data/registry.js puts the label where the emirate of a local award is (and in
// the award's column 10), and the opportunities found outside the platform carry intl: true (functions/_lib/webopps.js isIntl).
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { isIntl, teaser } from "../_lib/webopps.js";

const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
function box(lang, files) {
  const b = { MIGLANG: lang }; b.window = b; vm.createContext(b);
  for (const f of files) vm.runInContext(read(f), b);
  return b;
}

test("the rule: a record's own fields, never its title", () => {
  const R = box("ar", ["data/regions.js"]).MIGREG;
  const sa = { title_ar: "طرق في الرياض", region_code: null, country_ar: "السعودية", country_en: "Saudi Arabia", market: "gulf" };
  assert.equal(JSON.stringify(R.intl(sa)), JSON.stringify({ ar: "السعودية", en: "Saudi Arabia" }));
  assert.equal(R.intlLabel(sa), "دولية · السعودية");
  assert.equal(R.intlLabel(sa, "en"), "International · Saudi Arabia");
  assert.equal(R.intl({ region_code: "DXB", title_ar: "مشروع في الرياض", country_ar: "" }), null, "an emirate is local");
  assert.equal(R.intl({ region_code: "AUH", country_ar: "رومانيا" }), null, "an emirate wins over a stray country");
  assert.equal(R.intl({ region_code: null, market: "local" }), null);
  assert.equal(R.intl({ region_code: null, market: "ae" }), null);
  assert.equal(R.intl({ region_code: null, title_ar: "توريد معدات إلى ألمانيا" }), null, "nothing in its fields: left as it is");
  assert.equal(R.intl({ country_ar: "الإمارات العربية المتحدة" }), null);
  assert.equal(R.intl({ country_en: "United Arab Emirates" }), null);
  assert.equal(R.intl({ country_en: "UAE", market: "gulf" }), null);
  assert.equal(R.intl({ country_ar: "الإمارات", market: "gulf" }), null);
  assert.equal(JSON.stringify(R.intl({ market: "africa" })), JSON.stringify({ ar: "", en: "" }), "a market abroad without a country");
  assert.equal(R.intlLabel({ market: "africa" }), "دولية");
  assert.equal(R.intlLabel({ market: "africa" }, "en"), "International");
  assert.equal(R.intlLabel({ region_code: "SHJ" }), "");
  assert.equal(R.intl(null), null); assert.equal(R.intlLabel(undefined), "");
  assert.equal(box("en", ["data/regions.js"]).MIGREG.intlLabel(sa), "International · Saudi Arabia", "the page's language by default");
});

test("the data: every award / notice / news item abroad is labelled, no local one", () => {
  const b = box("ar", ["data/regions.js", "data/real.js"]), R = b.MIGREG, D = b.REAL;
  const aw = D.awards.filter(a => R.intl(a));
  assert.ok(aw.length > 0);
  for (const a of D.awards) {
    if (R.by[a.region_code]) assert.equal(R.intl(a), null, a.title_ar);
    else if (a.country_ar && !/الإمارات/.test(a.country_ar)) assert.ok(R.intl(a), a.title_ar);
  }
  for (const t of D.tenders_intl) assert.ok(R.intlLabel(t).startsWith("دولية"), t.title_ar);
  for (const t of D.tenders) assert.equal(R.intl(t), null, "REAL.tenders is this country's list: " + t.title_ar);
  for (const n of D.news) if (R.by[n.region_code] || !(n.country_ar || n.country_en || n.market)) assert.equal(R.intl(n), null);
});

test("the old lists (data/oldtend.js, data/oldrfq.js) hold no record from abroad: none is labelled", () => {
  const b = box("ar", ["data/regions.js", "data/oldtend.js", "data/oldrfq.js"]);
  for (const x of b.MIGTEND || []) assert.equal(b.MIGREG.intl({ region_code: x[10] }), null);
  for (const x of b.MIGRFQ || []) assert.equal(b.MIGREG.intl({ region_code: x[7] }), null);
});

test("winners: data/registry.js shows «دولية · <country>» where the emirate of a local award is, and keeps it in column 10", () => {
  const b = box("ar", ["data/regions.js", "data/real.js", "data/registry.js"]), REG = b.REG, A = b.REAL.awards;
  assert.equal(REG.awards.length, A.length);
  A.forEach((a, k) => {
    const w = REG.awards[k], c = REG.c(w[3]), g = REG.a(w[2]);
    assert.equal(w[1], a.title_ar);
    if (b.MIGREG.intl(a)) {
      assert.equal(w[10], "دولية · " + a.country_ar);
      const pl = w[10] + (a.city ? " – " + a.city : "");
      assert.equal(c[3], pl); assert.equal(g[3], pl);
      assert.equal(b.MIGREG.of(c[3]), "", "an award abroad is never under an emirate in the filter");
    } else { assert.equal(w[10], ""); assert.equal(c[3], b.MIGREG.name(a.region_code)); }
  });
  const en = box("en", ["data/regions.js", "data/real.js", "data/registry.js"]);
  const k = A.findIndex(a => a.country_en === "Saudi Arabia");
  if (k > -1) assert.equal(en.REG.awards[k][10], "International · Saudi Arabia");
});

test("the opportunities found outside: a country abroad (or Africa / Asia / Europe) is marked intl, the UAE and the Gulf / Arab groups are not", () => {
  assert.equal(isIntl({ market: "sa" }), true); assert.equal(isIntl({ market: "europe" }), true);
  for (const m of ["ae", "", null, "gulf", "arab", "local"]) assert.equal(isIntl({ market: m }), false, String(m));
  const row = { id: "w1", kind: "tenders", title: "t", place: "السعودية", market: "sa", sector: "s", deadline: "2026-12-30", created_day: "2026-12-13" };
  assert.equal(teaser(row).intl, true);
  assert.equal("intl" in teaser({ ...row, market: "ae", place: "دبي" }), false, "a UAE row's teaser is unchanged");
});
