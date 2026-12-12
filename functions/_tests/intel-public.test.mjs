// What a visitor sees of the Industrial Intelligence Center (owner 2026-12-12): GET /api/intel/public.
//   - government tenders: entity, name, amount, offered and closing dates; semi-government: company, name, amount, offered date;
//     projects: name and supply stage; RFQs, news and awards: the name only; every card is locked behind the plans;
//   - only reviewed, published, not hidden records; never the source address, contacts, specifications, the reviewer;
//   - the sections, the countries with their counts, the filters and the route.
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleIntelPublic, teaser, SECTIONS } from "../_lib/intel-public.js";
import { onRequest as route } from "../api/intel/[[path]].js";

const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const T = new Date().toISOString();
function seed(env) {
  const o = env.DB.db.prepare("INSERT INTO intel_opps (id, kind, source_id, title_ar, title_en, entity_ar, entity_en, country, published, closing, value, currency, source_url, review, reviewed_by, hidden, dedup_key, created_at, updated_at) VALUES (?, ?, 'world-bank-procurement-notices', ?, ?, ?, ?, ?, '2026-12-01', ?, ?, ?, 'https://source.example/secret', ?, 'team@x.example', ?, ?, ?, ?)");
  const d = env.DB.db.prepare("INSERT INTO intel_opp_detail (opp_id, specs_ar, contact_name, contact_email, contact_phone, contact_checked, verify_state, supply_level, outcome, updated_at) VALUES (?, 'مواصفات سرية', 'Contact Person', 'c@x.example', '+000', 1, ?, ?, ?, ?)");
  const rows = [
    ["g1", "gov-tender", "توريد مضخات", "Pumps", "وزارة المياه", "Ministry of Water", "JO", day(20), 500000, "USD", "published", 0, "new", "", ""],
    ["g2", "intl", "توريد كابلات", "Cables", "هيئة الكهرباء", "Power Authority", "SA", day(3), null, "", "published", 0, "verified", "", ""],
    ["s1", "semi-gov-tender", "أنابيب", "Pipes", "شركة شبه حكومية", "Semi Co", "AE", day(30), 120000, "AED", "published", 0, "new", "", ""],
    ["p1", "project", "برج تجاري", "Tower", "مطور خاص", "Developer", "AE", "", 9e7, "AED", "published", 0, "new", "potential", ""],
    ["r1", "private-rfq", "طلب سعر حديد", "Rebar RFQ", "مشتري", "Buyer", "EG", day(10), 40000, "EGP", "published", 0, "new", "", ""],
    ["n1", "news", "خبر شراء معدات", "Equipment purchase news", "جهة", "Entity", "KW", "", null, "", "published", 0, "new", "", ""],
    ["a1", "award", "ترسية طريق", "Road award", "الفائز", "Winner", "OM", "", 3e6, "OMR", "published", 0, "new", "", "awarded"],
    ["x1", "gov-tender", "قيد المراجعة", "Pending", "جهة", "E", "JO", day(20), 1, "USD", "pending", 0, "new", "", ""],
    ["x2", "gov-tender", "مخفية", "Hidden", "جهة", "E", "JO", day(20), 1, "USD", "published", 1, "new", "", ""],
  ];
  for (const r of rows) {
    o.run(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], "k-" + r[0], T, T);
    d.run(r[0], r[12], r[13], r[14], T);
  }
}
const G = async (env, qs) => { const r = await handleIntelPublic(new Request(ORIGIN + "/api/intel/public" + (qs || ""), { headers: { "CF-Connecting-IP": "203.0.113.9" } }), env); const j = await r.json(); return { status: r.status, j, raw: JSON.stringify(j), h: r.headers }; };

test("/api/intel/public: each section shows only what the owner opened to visitors", async () => {
  const env = envOf(); seed(env);
  const gov = await G(env, "?section=gov");
  assert.equal(gov.status, 200);
  assert.deepEqual(gov.j.items.map((i) => i.id), ["g2", "g1"]);
  const g1 = gov.j.items.find((i) => i.id === "g1");
  assert.equal(g1.entity_ar, "وزارة المياه"); assert.equal(g1.value, 500000); assert.equal(g1.currency, "USD");
  assert.equal(g1.published, "2026-12-01"); assert.equal(g1.closing, day(20)); assert.equal(g1.locked, true); assert.equal(g1.credit, "The World Bank: Procurement Notice");
  assert.equal(g1.country_en, "Jordan");
  assert.deepEqual(gov.j.sections.map((s) => s.key), ["gov", "semi", "projects", "rfq", "news", "awards"]);
  assert.deepEqual(gov.j.by_country.map((c) => [c.code, c.n]).sort(), [["JO", 1], ["SA", 1]]);
  assert.equal(gov.h.get("Cache-Control"), "public, max-age=300");

  const semi = (await G(env, "?section=semi")).j.items[0];
  assert.equal(semi.entity_en, "Semi Co"); assert.equal(semi.value, 120000); assert.equal(semi.published, "2026-12-01"); assert.equal(semi.closing, undefined);

  const proj = (await G(env, "?section=projects")).j.items[0];
  assert.equal(proj.title_ar, "برج تجاري"); assert.equal(proj.supply_level, "potential");
  for (const k of ["entity_ar", "entity_en", "value", "currency", "published", "closing"]) assert.equal(proj[k], undefined, "project hides " + k);

  for (const [sec, id] of [["rfq", "r1"], ["news", "n1"], ["awards", "a1"]]) {
    const it = (await G(env, "?section=" + sec)).j.items;
    assert.deepEqual(it.map((i) => i.id), [id]);
    for (const k of ["entity_ar", "entity_en", "value", "currency", "published", "closing", "supply_level"]) assert.equal(it[0][k], undefined, sec + " hides " + k);
  }
  assert.equal((await G(env, "?section=awards")).j.items[0].status, "awarded");

  /* nothing private, ever */
  for (const sec of SECTIONS.map((s) => s.key)) {
    const raw = (await G(env, "?section=" + sec)).raw;
    for (const bad of ["secret", "Contact Person", "c@x.example", "+000", "مواصفات سرية", "team@x.example", "k-", "Pending", "Hidden"]) assert.ok(!raw.includes(bad), sec + " leaks " + bad);
  }
});

test("/api/intel/public: filters, the default section, the route and errors", async () => {
  const env = envOf(); seed(env);
  assert.equal((await G(env, "?section=bogus")).j.section, "gov");
  assert.deepEqual((await G(env, "?country=jo")).j.items.map((i) => i.id), ["g1"]);
  assert.deepEqual((await G(env, "?status=closing_soon")).j.items.map((i) => i.id), ["g2"]);
  assert.deepEqual((await G(env, "?q=Ministry")).j.items.map((i) => i.id), ["g1"]);
  assert.deepEqual((await G(env, "?section=projects&q=Developer")).j.items, [], "a project's entity is not searchable by visitors");
  assert.deepEqual((await G(env, "?region=nowhere")).j.items.length, 2);
  const r = await route({ request: new Request(ORIGIN + "/api/intel/public?section=semi", { headers: { "CF-Connecting-IP": "203.0.113.9" } }), env });
  assert.equal(r.status, 200); assert.equal((await r.json()).items[0].id, "s1");
  assert.equal((await route({ request: new Request(ORIGIN + "/api/intel/nothing"), env })).status, 404);
  assert.equal((await handleIntelPublic(new Request(ORIGIN + "/api/intel/public", { method: "POST" }), env)).status, 405);
  assert.equal((await handleIntelPublic(new Request(ORIGIN + "/api/intel/public"), {})).status, 503);
  assert.equal(teaser({ id: "z", kind: "unknown", country: "AE" }).section, "");
});
