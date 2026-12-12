// The members' daily report covers the platform's six sections (owner 2026-12-05): government tenders, SEMI-GOVERNMENT tenders in their
// own section (by the tender's kind), RFQs, projects, news / awards, the media (events still to come, recent videos) and the retail
// offers in force today; and it has a second driver besides GitHub's schedule (the page gate's dailyTick, from 10:00 UAE).
// D1 = node:sqlite with every schema/*.sql; fetch is mocked (never a real e-mail, never a provider).
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { activatePlan } from "../_lib/auth.js";
import { setIndex } from "../_lib/lookup.js";
import { setOppsData } from "../_lib/opps.js";
import { memberDailyRun, setAwards, setPublicData, offerInForce, mediaRows, offerRows, dailyTick, MDAILY } from "../_lib/member-daily.js";
import { onRequest as gate } from "../_middleware.js";

const INDEX = {
  tenders: [
    { id: "G1", kind: "gov", title: "توريد مقاطع ألمنيوم لمبنى حكومي", buyer: "بلدية دبي", market: "ae", place: "دبي", sector: "المعادن", deadline: "2099-12-20", status: "open", url: "/tenders.html" },
    { id: "S1", kind: "semi-gov", title: "توريد كابلات ألمنيوم لمحطة تحويل", buyer: "هيئة كهرباء ومياه دبي (ديوا)", market: "ae", place: "دبي", sector: "الكهرباء", deadline: "2099-12-18", status: "open", url: "/tenders.html" },
    { id: "S2", kind: "semi-gov", title: "صيانة مكيفات", buyer: "شركة مرافق", market: "ae", place: "دبي", sector: "تكييف", deadline: "2099-12-18", status: "open", url: "/tenders.html" },
  ],
  rfqs: [], projects: [], news: [], factories: [], products: [], zones: [],
};
setIndex(INDEX); setOppsData({ v: "t", built: "2026-12-05", d: {} }); setAwards([]);
const DAY = "2026-12-05", D10 = Date.UTC(2026, 11, 5, 6, 30);   // 10:30 UAE
setPublicData({
  events: [
    { id: "alu-expo-2026", name_ar: "معرض الألمنيوم والواجهات 2026", start_date: "2026-12-20", end_date: "2026-12-22", region_code: "DXB", sector_ar: "مواد البناء", about_ar: "معرض للألمنيوم" },
    { id: "alu-old-2026", name_ar: "ملتقى الألمنيوم القديم", start_date: "2026-11-01", end_date: "2026-11-03", region_code: "AUH", sector_ar: "مواد البناء" },
  ],
  videos: [
    { id: "vid1", title_ar: "جولة في مصنع ألمنيوم في جبل علي", date: "2026-12-03", category_ar: "مصانع وجولات", emirate: "DXB" },
    { id: "vid0", title_ar: "فيديو ألمنيوم قديم", date: "2026-10-01", category_ar: "مصانع وجولات" },
  ],
  offers: [
    { id: "ace-alu-ladder", product_ar: "سلم ألمنيوم 6 درجات", store_ar: "إيس", category_ar: "عدد وأدوات", price_aed: 199, old_price_aed: 249, cities_ar: ["دبي"], valid_from: null, valid_to: null, source_checked: "2026-12-04" },
    { id: "old-alu-ladder", product_ar: "سلم ألمنيوم قديم", store_ar: "إيس", price_aed: 99, valid_to: null, source_checked: "2026-11-20" },
    { id: "ended-alu-pan", product_ar: "مقلاة ألمنيوم", store_ar: "متجر", price_aed: 20, valid_to: "2026-12-04" },
  ],
});

function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; }, to(a) { return mail.filter(m => m.to[0] === a); } };
}
async function member(env, email, plan, products) {
  await env.DB.prepare("INSERT INTO inquiries (id, ref, kind, name, company, email, email_key, emirate, plan, payload_json, created_at, updated_at) VALUES (?, ?, 'signup', 'أحمد', ?, ?, ?, 'DXB', ?, ?, ?, ?)")
    .bind("s" + Math.random().toString(36).slice(2, 10), "MUAE-2026-8" + String(Math.floor(Math.random() * 1e5)).padStart(5, "0"), "شركة " + email, email, email, plan,
      JSON.stringify({ products, activity: products, emirate: "DXB", categories: ["steel"], company: "شركة " + email }), "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z").run();
  assert.equal((await activatePlan(env, email, plan, "2099-01-01T00:00:00.000Z")).ok, true);
}

test("the offers in force and the media rows follow the pages' own rules", () => {
  assert.equal(offerInForce({ valid_to: "2026-12-05" }, DAY), true, "an offer is in force through its last day");
  assert.equal(offerInForce({ valid_to: "2026-12-04" }, DAY), false);
  assert.equal(offerInForce({ valid_from: "2026-12-06", valid_to: "2026-12-10" }, DAY), false, "not started yet");
  assert.equal(offerInForce({ valid_to: null, source_checked: "2026-11-28" }, DAY), true, "no end date: re-checked within 7 days");
  assert.equal(offerInForce({ valid_to: null, source_checked: "2026-11-27" }, DAY), false);
  const pub = { events: [{ id: "e", name_ar: "حدث", start_date: "2026-12-01", end_date: "2026-12-05" }], videos: [{ id: "v", title_ar: "فيديو", date: "2026-11-21" }, { id: "w", title_ar: "قديم", date: "2026-11-20" }], offers: [] };
  assert.deepEqual(mediaRows(pub, DAY).map(x => x.id), ["ev:e", "yt:v"], "an event on its last day, a video of the last 14 days");
  assert.deepEqual(offerRows({ offers: [{ id: "o", product_ar: "منتج", price_aed: 0, valid_to: "2026-12-30" }] }, DAY), [], "no price → not listed");
});

test("the daily e-mail lists all six sections: semi-government tenders on their own, events and videos, retail offers in force; never twice", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await member(env, "basic@alu-six.ae", "basic", "ألمنيوم");
    await member(env, "profile@alu-six2.ae", "profile", "ألمنيوم");
    const r = await memberDailyRun(env, ORIGIN, D10);
    assert.equal(r.body.sent, 2);
    const b = n.to("basic@alu-six.ae").pop().text, p = n.to("profile@alu-six2.ae").pop().text;
    const ar = b.split("\n—\n")[0];
    assert.match(ar, /مناقصات جديدة تطابق نشاطك:\n• توريد مقاطع ألمنيوم لمبنى حكومي — بلدية دبي/);
    assert.match(ar, /مناقصات شبه حكومية \(الشركات الحكومية والمرافق\):\n• توريد كابلات ألمنيوم لمحطة تحويل — هيئة كهرباء ومياه دبي \(ديوا\)/);
    assert.doesNotMatch(b, /صيانة مكيفات/, "only what matches his activity");
    assert.match(ar, /معارض وفعاليات وفيديوهات:/); assert.match(b, /معرض الألمنيوم والواجهات 2026/); assert.match(b, /event\.html#alu-expo-2026/);
    assert.match(b, /جولة في مصنع ألمنيوم في جبل علي/); assert.doesNotMatch(b, /ملتقى الألمنيوم القديم|فيديو ألمنيوم قديم/, "no ended event, no old video");
    assert.match(ar, /عروض التجزئة السارية اليوم:\n• سلم ألمنيوم 6 درجات — 199 درهم \(بدلاً من 249\) — إيس/); assert.match(b, /offer\.html#ace-alu-ladder/);
    assert.doesNotMatch(b, /سلم ألمنيوم قديم|مقلاة ألمنيوم/, "no offer that ended or was not re-checked");
    assert.match(b, /Semi-government tenders \(state-owned companies and utilities\):/); assert.match(b, /Exhibitions, events and videos:/); assert.match(b, /Retail offers in force today:/);
    /* the company-data plan: the tender teasers (no issuer), the public media and offers whole */
    assert.match(p, /توريد كابلات ألمنيوم لمحطة تحويل/); assert.doesNotMatch(p, /ديوا|بلدية دبي/); assert.match(p, /سلم ألمنيوم 6 درجات — 199 درهم/); assert.match(p, /معرض الألمنيوم والواجهات 2026/);
    /* the next day: nothing new → no e-mail */
    const next = await memberDailyRun(env, ORIGIN, D10 + 864e5);
    assert.equal(next.body.sent, 0); assert.equal(next.body.nothing_new, 2);
  } finally { n.restore(); }
});

test("the page gate's daily tick: from 10:00 UAE, a few members a call, once per few minutes in all; never before 10:00, without D1 or the mail key; never throws", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    for (let i = 0; i < MDAILY.tickMembers + 1; i++) await member(env, `m${i}@alu-tick${i}.ae`, "basic", "ألمنيوم");
    assert.equal(await dailyTick(env, ORIGIN, Date.UTC(2026, 11, 5, 5, 0)), null, "09:00 UAE: not yet");
    const t1 = await dailyTick(env, ORIGIN, D10);
    assert.equal(t1.sent, MDAILY.tickMembers); assert.equal(t1.more, true);
    assert.equal(await dailyTick(env, ORIGIN, D10 + 1000), null, "once per few minutes in all");
    const t2 = await dailyTick(env, ORIGIN, D10 + (MDAILY.tickSec + 1) * 1000);
    assert.equal(t2.sent, 1); assert.equal(t2.more, false);
    assert.equal(n.mail.length, MDAILY.tickMembers + 1, "each member once that day");
    assert.equal(await dailyTick(null, ORIGIN, D10), null);
    assert.equal(await dailyTick(envOf(), ORIGIN, D10), null, "no mail key");
    assert.equal(await dailyTick({ RESEND_API_KEY: "re_test_dummy", DB: { prepare() { throw new Error("D1 is down"); } } }, ORIGIN, D10), null);
    /* the page gate starts it in the background with a page answered (never for /api/) */
    const waits = [], H = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0", "Accept-Language": "ar,en;q=0.8", "Sec-Fetch-Mode": "navigate", "CF-Connecting-IP": "203.0.113.41" };
    const page = () => new Response("<html></html>", { status: 200, headers: { "Content-Type": "text/html" } });
    assert.equal((await gate({ request: new Request(ORIGIN + "/api/mail/health", { headers: H }), env, next: async () => page(), waitUntil: p => waits.push(p) })).status, 200);
    assert.equal(waits.length, 0);
    assert.equal((await gate({ request: new Request(ORIGIN + "/", { headers: H }), env, next: async () => page(), waitUntil: p => waits.push(p) })).status, 200);
    assert.equal(waits.length, 2, "the buyer-request follow-up and the members' daily report");
    await Promise.all(waits);
  } finally { n.restore(); }
});

// The Industrial Intelligence Center's opportunities in the daily e-mail (owner 2026-12-12: «الفرص في الإيميل اليومي»): only published,
// not hidden, still open records; matched by words or, for an English notice, by sector; the plan's countries in full, any other
// country as a locked teaser with the upgrade link; never the source's link; each says it is not verified yet and credits its source.
test("the daily e-mail carries the intelligence center's opportunities by the plan's countries", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  const opp = (id, country, title, closing, review = "published", hidden = 0) => env.DB.prepare("INSERT INTO intel_opps (id, kind, basis, source_id, title_ar, title_en, entity_ar, entity_en, country, closing, value, currency, source_url, review, hidden, dedup_key, created_at, updated_at) VALUES (?, 'intl', 'source', 'world-bank-procurement-notices', '', ?, '', ?, ?, ?, ?, 'USD', 'https://projects.worldbank.org/x', ?, ?, ?, '2026-12-04T00:00:00Z', '2026-12-04T00:00:00Z')")
    .bind(id, title, "Ministry of " + id, country, closing, 250000, review, hidden, "k-" + id).run();
  try {
    await opp("SA1", "SA", "Supply of aluminium window profiles", "2099-12-31");
    await opp("KE1", "KE", "Supply of aluminium profiles for school buildings", "");
    await opp("LB1", "LB", "Supply of medical gloves", "2099-12-31");
    await opp("OLD", "SA", "Supply of aluminium doors", "2020-01-01");
    await opp("PEND", "SA", "Supply of aluminium sheets", "2099-12-31", "pending");
    await opp("HID", "SA", "Supply of aluminium bars", "2099-12-31", "published", 1);
    await member(env, "premium@alu-intel.ae", "premium", "ألمنيوم");
    await member(env, "basic@alu-intel2.ae", "basic", "ألمنيوم");
    const r = await memberDailyRun(env, ORIGIN, D10);
    assert.equal(r.body.sent, 2);
    const pr = n.to("premium@alu-intel.ae").pop().text, b = n.to("basic@alu-intel2.ae").pop().text;
    assert.match(pr, /فرص دولية من مركز المعلومات الصناعية:/);
    assert.match(pr, /• Supply of aluminium window profiles — Ministry of SA1 · السعودية · آخر موعد 2099-12-31/, "his plan's country (the GCC) in full");
    assert.match(pr, /القيمة 250,000 USD · لم يتم التحقق منها بعد · المصدر: The World Bank: Procurement Notice · مطابقة لقطاع نشاطك/);
    assert.match(pr, /Supply of aluminium profiles for school buildings · Kenya · لم يتم التحقق منها بعد · المصدر: The World Bank: Procurement Notice · مطابقة لقطاع نشاطك · 🔒 التفاصيل في باقة تشمل هذه الدولة/, "a country outside his plan: the teaser, locked");
    assert.doesNotMatch(pr, /Ministry of KE1/);
    assert.match(pr, /register\.html#plans/); assert.match(pr, /intel\.html/);
    assert.doesNotMatch(pr + b, /medical gloves|aluminium doors|aluminium sheets|aluminium bars|projects\.worldbank\.org/, "only matching, open, published, shown records; never the source link");
    assert.match(b, /Supply of aluminium window profiles · السعودية/); assert.doesNotMatch(b, /Ministry of SA1|250,000/, "the basic plan has no country of the center: teasers only");
    assert.match(b, /International opportunities from the Industrial Intelligence Center:/);
    const next = await memberDailyRun(env, ORIGIN, D10 + 864e5);
    assert.equal(next.body.sent, 0, "never twice");
  } finally { n.restore(); }
});
