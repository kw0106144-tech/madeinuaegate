// node --test functions/_tests/*.test.mjs — the English version in the browser (full review 2026-11-29):
//   - data/i18n.js: a text made of parts is split at the widest separator first, so a name that itself holds " – " is translated whole;
//   - data/registry.js: an award outside the UAE carries its country and its own currency, never «غير محددة» under «الإمارة»;
//   - home2.part.html: the moving strips run leftwards in English (with the RTL keyframes they slid out of view and went blank);
//   - data/i18n-en.js: the country names a rebrand had broken.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";

const read = p => fs.readFileSync(new URL("../../" + p, import.meta.url), "utf8");

/* data/i18n.js in a bare window: English chosen, the dictionary given, no DOM work (the page is "loading" and never finishes) */
function engine(dict) {
  const store = { "mig-lang": "en" };
  const box = { I18N_EN: dict, location: { search: "", href: "http://x/" }, Intl, WeakMap, NodeFilter: {},
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    document: { readyState: "loading", documentElement: {}, head: { appendChild() {} }, createElement: () => ({}), addEventListener() {}, write() { throw new Error("the dictionary was given"); } },
    MutationObserver: class { observe() {} }, requestAnimationFrame: () => 0 };
  box.window = box; vm.createContext(box); vm.runInContext(read("data/i18n.js"), box);
  return box.MIGTR;
}

test("data/i18n.js: «الجهة – الدولة · المدينة · السوق» is split at « · » first, so an entity whose name holds « – » is translated whole", () => {
  const tr = engine({ "وزارة التعليم – أنغولا (مشروع تمكين الفتيات والتعلم للجميع)": "Ministry of Education – Angola (Girls Empowerment and Learning for All Project)",
    "وزارة التعليم": "Ministry of Education", "أنغولا": "Angola", "الأفريقي": "African", "دبي": "Dubai", "مركز دبي للمعارض": "Dubai Exhibition Centre",
    "مركز دبي للمعارض – مدينة إكسبو دبي": "Dubai Exhibition Centre, Expo City Dubai", "الحالة": "Status", "مفتوح": "Open", "{n} فرصة": "{n} opportunities" });
  assert.equal(tr("وزارة التعليم – أنغولا (مشروع تمكين الفتيات والتعلم للجميع) · Luanda – أنغولا · الأفريقي · ⏳ 2026-12-22"),
    "Ministry of Education – Angola (Girls Empowerment and Learning for All Project) · Luanda – Angola · African · ⏳ 2026-12-22");
  /* a part with no whole entry still falls back to its own « – » parts, as before */
  assert.equal(tr("دبي – وزارة التعليم · الأفريقي"), "Dubai – Ministry of Education · African");
  assert.equal(tr("📍 دبي · مركز دبي للمعارض – مدينة إكسبو دبي"), "📍 Dubai · Dubai Exhibition Centre, Expo City Dubai");
  assert.equal(tr("الحالة: مفتوح"), "Status: Open");
  assert.equal(tr("12 فرصة · دبي"), "12 opportunities · Dubai");
  assert.equal(tr("نص غير معروف · كلام آخر"), "نص غير معروف · كلام آخر", "nothing known: the text is left as it is");
});

test("data/registry.js: an award outside the UAE shows its country, city and own currency; a UAE award keeps its emirate", () => {
  const box = { REAL: { awards: [
    { title_ar: "عقد في فيينا", winner_ar: "شركة أ", awarding_entity_ar: "جهة أ", value_aed_million: null, region_code: null, city: "فيينا", date: "2026-11-24", market: "europe", country_ar: "النمسا", value_million: 21.294, currency: "EUR", source_url: "https://a.example" },
    { title_ar: "عقد في دبي", winner_ar: "شركة ب", awarding_entity_ar: "جهة ب", value_aed_million: 60, region_code: "DXB", city: "دبي", date: "2026-11-20", source_url: "https://b.example" },
    { title_ar: "عقد بلا قيمة", winner_ar: "شركة ج", awarding_entity_ar: "جهة ج", value_aed_million: null, region_code: null, city: "", date: "2026-11-19", market: "gulf", country_ar: "قطر", source_url: "https://c.example" }] },
    MIGREG: { name: c => (c === "DXB" ? "دبي" : "غير محددة"), of: () => "" } };
  box.window = box; vm.createContext(box); vm.runInContext(read("data/registry.js"), box);
  const R = box.REG, loc = id => R.companies.find(c => c[0] === id)[3], aw = id => R.awards.find(w => w[0] === id);
  assert.equal(loc("rc1"), "النمسا – فيينا"); assert.equal(aw("RW-1")[4], 0); assert.equal(aw("RW-1")[9], "21,294,000 EUR");
  assert.equal(loc("rc2"), "دبي"); assert.equal(aw("RW-2")[4], 60e6); assert.equal(aw("RW-2")[9], "");
  assert.equal(loc("rc3"), "قطر"); assert.equal(aw("RW-3")[9], "");
  assert.ok(!R.companies.some(c => /^rc/.test(c[0]) && c[3] === "غير محددة"));
});

test("home page: the moving strips run leftwards in English", () => {
  const h = read("home2.part.html");
  assert.match(h, /@keyframes tickl \{ from \{ transform: translateX\(0\); \} to \{ transform: translateX\(-50%\); \} \}/);
  const rule = /html\[lang="en"\] ([^{]+)\{ animation-name: tickl; \}/.exec(h);
  assert.ok(rule, "the English rule exists");
  /* every element that runs the RTL keyframes is named in it */
  const runs = [...h.matchAll(/([.#][\w.# -]+?) \{[^{}]*animation: tick \d+s/g)].map(m => m[1].trim());
  assert.ok(runs.length >= 4);
  for (const sel of runs) assert.ok(rule[1].includes('html[lang="en"] ' + sel) || rule[1].includes(sel), "the English rule names " + sel);
});

test("data/i18n-en.js: the UAE and Saudi Arabia are named correctly (a rebrand had turned both into «Kingdom of the UAE»)", () => {
  const s = read("data/i18n-en.js"), D = JSON.parse(s.slice(s.indexOf("window.I18N_EN=") + 15).trim().replace(/;$/, ""));
  assert.equal(D["دولة الإمارات العربية المتحدة"], "United Arab Emirates");
  assert.equal(D["المملكة العربية السعودية"], "Kingdom of Saudi Arabia");
  assert.match(D["منصة المنتجات الوطنية بالمملكة العربية السعودية"], /Saudi Arabia$/);
  assert.ok(!Object.values(D).some(v => /Kingdom of the UAE/.test(v)));
  for (const k of ["قريباً", "التجميل والعناية الشخصية", "الإمارة / الدولة", "لا توجد عروض سارية مرصودة حالياً"]) assert.ok(D[k], "English of «" + k + "»");
});
