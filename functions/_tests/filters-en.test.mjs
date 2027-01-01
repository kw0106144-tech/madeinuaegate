// node --test functions/_tests/*.test.mjs — the lists' filters and search boxes on the English version (found live 2027-01-01: on the
// English factories page «Steel pipes and tubes» gave 0 of its 6 companies, because the option's translated label was compared with Arabic data):
//   - site.py MIGOPT: a data-built option keeps the Arabic text as its value, whatever data/i18n.js makes of its label;
//   - site.py MIGHAY: a search box looks in the Arabic text and, on the English version, in its English too.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";

const read = p => fs.readFileSync(new URL("../../" + p, import.meta.url), "utf8");
function early(extra) {
  const src = read("site.py"), a = src.indexOf("EARLY_JS = ("), b = src.indexOf("</script>')", a) + 10;
  const js = [...src.slice(a, b).matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\\\/g, "\\")).join("").replace(/^<script>|<\/script>$/g, "");
  const box = { ...extra }; box.window = box; vm.createContext(box); vm.runInContext(js, box); return box;
}

test("MIGOPT: the value is the Arabic data text, quotes escaped", () => {
  const w = early({});
  assert.equal(w.MIGOPT("مواسير وأنابيب فولاذية"), '<option value="مواسير وأنابيب فولاذية">مواسير وأنابيب فولاذية</option>');
  assert.match(w.MIGOPT('أنابيب 2"'), /value="أنابيب 2&quot;"/);
});

test("MIGHAY: Arabic only on the Arabic version; Arabic and English, lower case, on the English one", () => {
  assert.equal(early({ MIGLANG: "ar" }).MIGHAY(["مواسير", "ERW"]), "مواسير erw ");
  const w = early({ MIGLANG: "en", MIGTR: s => (s === "مواسير" ? "Steel Pipes" : s) });
  const h = w.MIGHAY(["مواسير", "", null]);
  assert.ok(h.includes("مواسير") && h.includes("steel pipes"));
});

test("no list page builds a data option without a value any more", () => {
  for (const f of ["pages.part.py", "projects.part.py", "registry.part.py", "sellers.part.py", "media2.part.py"])
    assert.doesNotMatch(read(f), /"<option>" \+ (?:esc\()?[a-z]\)? \+ "<\/option>"/, f);
  assert.equal((read("home2.part.html").match(/"<option>" \+ [a-z] \+ "<\/option>"/g) || []).length, 0);
});
