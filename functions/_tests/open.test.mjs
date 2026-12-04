// node --test functions/_tests/*.test.mjs — ONE rule for «open» (owner decision 2026-12-04 «مفتوحة لاخر يومها», replacing the
// 2026-11-29 rule «closes today = closed»): a tender / RFQ / buyer request that CLOSES TODAY IS OPEN until the end of that day (UAE time)
// and closed from the next day, everywhere. The audit of that day found the public pages counting such a notice closed while the assistants' index, the
// members' and the owner's e-mails and the admin overview counted it open (the index said 242 open, the pages 223). The rule lives in
// functions/_lib/open.js; this file holds every reader to it: the browser's twin (site.py MIGOPEN / MIGLEFT), the build's counts
// (site.py, tools/daily_media/merge.py), the assistants' search and its index, the opportunities found outside, the daily reports, the
// owner's report and the buyer-request follow-up. Every case has its own clock (nowMs): nothing here depends on the day it runs.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { TZ_HOURS, localDay, isOpen, isClosed, statusOf, daysLeft, lastOpenDay, openOrUndated } from "../_lib/open.js";
import { lookup, setIndex, rowStatus } from "../_lib/lookup.js";
import * as W from "../_lib/webopps.js";
import { isOpen as requestOpen, openUntil } from "../_lib/rfq-followup.js";
import { memberPicks, memberActivity, setAwards } from "../_lib/member-daily.js";
import { memberMatches, daysLeft as dailyDaysLeft, leftText } from "../_lib/sultan-daily.js";
import { openCounts, setOwnerIndex } from "../_lib/owner-report.js";

const read = p => fs.readFileSync(new URL("../../" + p, import.meta.url), "utf8");
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const H = 3600e3, DAYMS = 864e5;
/* local noon of 2026-11-30 */
const NOW = Date.UTC(2026, 10, 30, 12 - TZ_HOURS), TODAY = "2026-11-30", TOMORROW = "2026-12-01", YESTERDAY = "2026-11-29";
const day = n => new Date(Date.parse(TODAY + "T00:00:00Z") + n * DAYMS).toISOString().slice(0, 10);

test("the rule: open = the closing date today or later by the local date; a notice that closes today is open, closed from the next day", () => {
  assert.equal(localDay(NOW), TODAY);
  assert.equal(isOpen(TODAY, NOW), true); assert.equal(isClosed(TODAY, NOW), false); assert.equal(statusOf(TODAY, NOW), "closing_soon"); assert.equal(daysLeft(TODAY, NOW), 0);
  assert.equal(isOpen(TOMORROW, NOW), true); assert.equal(isClosed(TOMORROW, NOW), false); assert.equal(statusOf(TOMORROW, NOW), "closing_soon"); assert.equal(daysLeft(TOMORROW, NOW), 1);
  assert.equal(isOpen(YESTERDAY, NOW), false); assert.equal(isClosed(YESTERDAY, NOW), true); assert.equal(statusOf(YESTERDAY, NOW), "closed"); assert.equal(daysLeft(YESTERDAY, NOW), -1);
  assert.equal(statusOf(day(7), NOW), "closing_soon"); assert.equal(statusOf(day(8), NOW), "open");
  /* a notice without a date is neither open nor closed: its status is unknown, and a list may still show it */
  for (const v of ["", null, undefined, "خلال أسبوع", "soon"]) { assert.equal(isOpen(v, NOW), false); assert.equal(isClosed(v, NOW), false); assert.equal(statusOf(v, NOW), "unknown"); assert.equal(daysLeft(v, NOW), null); assert.equal(openOrUndated(v, NOW), true); }
  assert.equal(openOrUndated(TODAY, NOW), true); assert.equal(openOrUndated(YESTERDAY, NOW), false); assert.equal(openOrUndated(TOMORROW, NOW), true);
  assert.equal(isOpen(TOMORROW + "T10:00:00Z", NOW), true, "a timestamp counts by its day");
  assert.equal(lastOpenDay(TOMORROW), TOMORROW, "its last open day is its closing day"); assert.equal(lastOpenDay(""), "");
  /* the day changes at local midnight, not at UTC midnight and not in the visitor's zone */
  const beforeMidnight = Date.parse(TODAY + "T23:59:00Z") - TZ_HOURS * H, afterMidnight = beforeMidnight + 2 * 60e3;
  assert.equal(isOpen(TODAY, beforeMidnight), true, "open until the last minute of its closing day"); assert.equal(isOpen(TODAY, afterMidnight), false, "closed from the next day");
  assert.equal(isOpen(TOMORROW, afterMidnight), true);
  assert.equal(localDay(afterMidnight), TOMORROW);
});

/* the browser's helpers as site.py writes them into every page (EARLY_JS), run on a fixed clock */
function early(nowMs) {
  const src = read("site.py"), a = src.indexOf("EARLY_JS = ("), b = src.indexOf("</script>')", a);
  assert.ok(a > 0 && b > a, "EARLY_JS found in site.py");
  const js = [...src.slice(a, b).matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\\\/g, "\\")).join("").replace(/^<script>/, "");
  class FakeDate extends Date { constructor(...x) { if (x.length) super(...x); else super(nowMs); } static now() { return nowMs; } }
  const box = { Date: FakeDate, Math, String, RegExp, decodeURIComponent };
  box.window = box; vm.createContext(box); vm.runInContext(js, box);
  return box;
}
test("the pages' MIGOPEN / MIGLEFT (site.py) are the same rule as the server's open.js, at every hour of the day", () => {
  for (const at of [NOW, Date.parse(TODAY + "T00:00:30Z") - TZ_HOURS * H, Date.parse(TODAY + "T23:59:30Z") - TZ_HOURS * H, NOW + 6 * H, NOW - 9 * H]) {
    const b = early(at);
    assert.equal(b.MIGTODAY(), localDay(at));
    for (let n = -5; n <= 12; n++) {
      const d = new Date(Date.parse(localDay(at) + "T00:00:00Z") + n * DAYMS).toISOString().slice(0, 10);
      assert.equal(b.MIGOPEN(d), isOpen(d, at), `MIGOPEN(${d}) at ${new Date(at).toISOString()}`);
      assert.equal(b.MIGLEFT(d), daysLeft(d, at), `MIGLEFT(${d})`);
    }
    for (const v of ["", null, undefined, "قريباً"]) { assert.equal(b.MIGOPEN(v), false); assert.equal(b.MIGLEFT(v), null); }
  }
  assert.equal(early(NOW).MIGOPEN(TODAY), true, "a notice that closes today is open on the pages"); assert.equal(early(NOW).MIGOPEN(YESTERDAY), false);
});

test("every page and the build use that rule: every page counts a notice that closes today as open, none counts yesterday's", () => {
  const site = read("site.py");
  /* «today» is the same local day in the three runtimes: the Functions (open.js), the pages (MIGTODAY) and the build (site.py, merge.py) */
  assert.equal(+/^COUNT_TZ = (\d+)/m.exec(site)[1], TZ_HOURS, "site.py COUNT_TZ");
  assert.equal(+/window\.MIGTODAY=function\(\)\{return new Date\(Date\.now\(\)\+(\d+e\d+)\)/.exec(site)[1], TZ_HOURS * H, "site.py MIGTODAY");
  assert.equal(+/^TODAY = .*timedelta\(hours=(\d+)\)/m.exec(read("tools/daily_media/merge.py"))[1], TZ_HOURS, "merge.py TODAY");
  assert.equal((site.match(/\(t\.get\('closing_date'\) or ''\) >= _td/g) || []).length, 2, "site.py N_OPEN: closing date on or after the build day");
  assert.match(read("tools/daily_media/merge.py"), /if cd < TODAY: return 'closing_date %s is before today/);
  assert.match(site, /d>=MIGTODAY\(\)\}/, "site.py MIGOPEN: today or later");
  for (const [f, rx] of [["oldlists.part.py", /MIGOPEN\(o\.close\)/], ["dash.part.html", /MIGOPEN\(o\.close\)/], ["map.part.py", /MIGOPEN\(t\.closing_date\)/], ["home2.part.html", /MIGOPEN\(o\[13\]\)/],
    ["pages.part.py", /MIGOPEN\(o\[13\]\)/], ["exportmarket.part.py", /MIGOPEN\(o\[13\]\)/], ["data/admin.js", /W\.MIGOPEN\(d\)/]]) assert.match(read(f), rx, f + " uses MIGOPEN");
  /* the old comparisons that counted «closes today» as closed are gone (their fallbacks without MIGOPEN follow the same rule) */
  for (const f of ["home2.part.html", "pages.part.py", "exportmarket.part.py"]) assert.doesNotMatch(read(f), /o\[7\] > 0|t\[7\] > 0/, f);
  assert.doesNotMatch(read("map.part.py"), /closing_date \+ "T00:00:00"\) > now/);
  assert.doesNotMatch(read("data/admin.js"), /slice\(0, 10\) > today/);
  assert.doesNotMatch(read("oldlists.part.py"), /ddays\(o\.close\) > 0/);
  assert.doesNotMatch(read("dash.part.html"), /days\(o\.close\) > 0/);
  /* a notice on its last day says so, never «يُغلق بعد 0 يوم» */
  for (const f of ["home2.part.html", "pages.part.py", "exportmarket.part.py"]) assert.match(read(f), /آخر يوم اليوم/, f + ": «آخر يوم اليوم»");
  /* the server readers import the rule (none keeps its own comparison) */
  for (const f of ["lookup.js", "webopps.js", "sultan-daily.js", "member-daily.js", "rfq-followup.js", "owner-report.js"]) assert.match(read("functions/_lib/" + f), /from "\.\/open\.js"/, f + " imports open.js");
  assert.match(read("tools/build_index.mjs"), /from "\.\.\/functions\/_lib\/open\.js"/);
  assert.match(read("functions/_lib/webopps.js"), /deadline >= \?/); assert.doesNotMatch(read("functions/_lib/webopps.js"), /deadline > \?/);
});

const INDEX = {
  tenders: [
    { id: "t-today", title: "توريد ألمنيوم يغلق اليوم", buyer: "جهة أ", market: "", deadline: TODAY, status: "closed", url: "/tenders.html" },        // a wrong stored status never wins over the date
    { id: "t-tom", title: "توريد ألمنيوم يغلق غداً", buyer: "جهة ب", market: "", deadline: TOMORROW, status: "open", url: "/tenders.html" },
    { id: "t-far", title: "توريد ألمنيوم بعد شهر", buyer: "جهة ج", market: "", deadline: day(30), status: "closed", url: "/tenders.html" },            // a wrong stored status never wins over the date
    { id: "t-past", title: "توريد ألمنيوم قديم", buyer: "جهة د", market: "", deadline: YESTERDAY, status: "open", url: "/tenders.html" },
    { id: "t-old", title: "توريد ألمنيوم منتهية بلا تاريخ", buyer: "جهة هـ", market: "", deadline: "", status: "closed", url: "/tenders.html" },
    { id: "t-none", title: "توريد ألمنيوم بلا موعد", buyer: "جهة و", market: "", deadline: "", status: "unknown", url: "/tenders.html" },
  ],
  rfqs: [
    { id: "q-today", title: "طلب سعر ألمنيوم اليوم", about: "", place: "دبي", emirate: "دبي", deadline: TODAY, status: "open", url: "/rfqs.html" },
    { id: "q-tom", title: "طلب سعر ألمنيوم غداً", about: "", place: "دبي", emirate: "دبي", deadline: TOMORROW, status: "open", url: "/rfqs.html" },
  ],
  projects: [], news: [], factories: [], products: [], zones: [],
};
setIndex(INDEX); setOwnerIndex(INDEX); setAwards([]);

test("the assistants' search: the status is computed from the closing date when it is asked — a notice that closes today is offered as open, its last day", async () => {
  assert.equal(rowStatus(INDEX.tenders[0], NOW), "closing_soon"); assert.equal(rowStatus(INDEX.tenders[1], NOW), "closing_soon"); assert.equal(rowStatus(INDEX.tenders[3], NOW), "closed"); assert.equal(rowStatus(INDEX.tenders[2], NOW), "open");
  assert.equal(rowStatus(INDEX.tenders[4], NOW), "closed"); assert.equal(rowStatus(INDEX.tenders[5], NOW), "unknown");
  for (const [opts, who] of [[{ full: true, nowMs: NOW }, "a member (Sultan)"], [{ nowMs: NOW }, "a visitor (Sheikha)"], [{ full: true, persona: "advisor", nowMs: NOW }, "the advisor persona"]]) {
    const r = await lookup({}, ORIGIN, { section: "tenders", query: "ألمنيوم", limit: 10 }, opts);
    assert.deepEqual(r.results.map(x => x.id).sort(), ["t-far", "t-none", "t-today", "t-tom"], who);
    assert.equal(r.total, 4);
    const by = Object.fromEntries(r.results.map(x => [x.id, x.status]));
    assert.equal(by["t-today"], "قربت تقفل"); assert.equal(by["t-tom"], "قربت تقفل"); assert.equal(by["t-far"], "مفتوحة"); assert.equal(by["t-none"], "الموعد غير منشور");
    const q = await lookup({}, ORIGIN, { section: "rfqs", query: "ألمنيوم" }, opts);
    assert.deepEqual(q.results.map(x => x.id).sort(), ["q-today", "q-tom"], who + ": RFQs");
  }
  /* asked for the closed ones too: it is listed AS closed */
  const all = await lookup({}, ORIGIN, { section: "tenders", query: "ألمنيوم", limit: 10, include_closed: true }, { full: true, nowMs: NOW });
  assert.equal(all.results.find(x => x.id === "t-today").status, "قربت تقفل"); assert.equal(all.results.find(x => x.id === "t-past").status, "مقفولة");
  /* the next day today's tender is closed, and the one that closes «tomorrow» is on its last day, with the same index */
  const next = await lookup({}, ORIGIN, { section: "tenders", query: "ألمنيوم", limit: 10 }, { full: true, nowMs: NOW + DAYMS });
  assert.deepEqual(next.results.map(x => x.id).sort(), ["t-far", "t-none", "t-tom"]);
  const after = await lookup({}, ORIGIN, { section: "tenders", query: "ألمنيوم", limit: 10 }, { full: true, nowMs: NOW + 2 * DAYMS });
  assert.deepEqual(after.results.map(x => x.id).sort(), ["t-far", "t-none"]);
});

test("the index the build writes (tools/build_index.mjs) marks every dated tender and RFQ by the same rule", () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "idx-")), "index.json");
  const r = spawnSync(process.execPath, [path.join(ROOT, "tools/build_index.mjs"), out], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const idx = JSON.parse(fs.readFileSync(out, "utf8")); fs.rmSync(path.dirname(out), { recursive: true, force: true });
  assert.match(idx.built, /^\d{4}-\d{2}-\d{2}$/);
  const at = Date.parse(idx.built + "T12:00:00Z") - TZ_HOURS * H;                        // noon of the index's own build day
  let dated = 0;
  for (const x of [...idx.tenders, ...idx.rfqs]) if (/^\d{4}-\d{2}-\d{2}$/.test(x.deadline || "")) {
    dated++;
    assert.equal(x.status, statusOf(x.deadline, at), `${x.id}: ${x.deadline} on ${idx.built}`);
    if (x.deadline < idx.built) assert.equal(x.status, "closed", `${x.id} closes before the build day: closed`);
    if (x.deadline === idx.built) assert.equal(x.status, "closing_soon", `${x.id} closes on the build day: open, its last day`);
  }
  assert.ok(dated > 0, "the data has dated notices");
  const m = /(\d+) tenders \((\d+) open\)/.exec(r.stdout);
  assert.ok(m, "the summary line"); assert.equal(+m[2], idx.tenders.filter(t => /^\d{4}/.test(t.deadline || "") && t.deadline >= idx.built).length, "«N open» counts closing dates on or after the build day");
});

test("the opportunities found outside: listed through their closing day", async () => {
  assert.equal(W.statusOf(TODAY, NOW), "closing_soon"); assert.equal(W.statusOf(YESTERDAY, NOW), "closed"); assert.equal(W.statusOf(TOMORROW, NOW), "closing_soon"); assert.equal(W.statusOf(day(9), NOW), "open"); assert.equal(W.statusOf("", NOW), "unknown");
  const env = envOf();
  const ins = (id, deadline) => env.DB.prepare("INSERT INTO web_opps (id, kind, tkey, title, place, market, deadline, url, host, about, created_at, created_day) VALUES (?, 'tenders', ?, ?, '', '', ?, ?, 'procurement.gov.example', '', ?, ?)")
    .bind(id, id, "مناقصة " + id, deadline, "https://procurement.gov.example/" + id, new Date(NOW).toISOString(), TODAY).run();
  await ins("wtoday", TODAY); await ins("wtom", TOMORROW); await ins("wpast", YESTERDAY);
  assert.deepEqual((await W.webOpps(env, NOW)).map(r => r.id).sort(), ["wtoday", "wtom"]);
  const r = await W.handleWebList(new Request(ORIGIN + "/api/opps/web"), env, NOW);
  assert.deepEqual((await r.json()).items.map(x => [x.id, x.status]).sort(), [["wtoday", "closing_soon"], ["wtom", "closing_soon"]]);
});

test("a buyer request that closes today is still open for the follow-up; the buyer is told its closing day as the last open day", () => {
  const created = new Date(NOW - 2 * DAYMS).toISOString(), q = c => ({ ref: "R", status: "new", created_at: created, closes: c });
  assert.equal(requestOpen(q(TODAY), NOW), true); assert.equal(requestOpen(q(TOMORROW), NOW), true); assert.equal(requestOpen(q(YESTERDAY), NOW), false);
  assert.equal(requestOpen(q(""), NOW), true, "no closing date: open for 30 days");
  assert.equal(openUntil(q(day(5))), day(5), "«حتى <date>» is the closing date: open through that day");
  assert.equal(openUntil(q(day(90))), new Date(Date.parse(created) + 30 * DAYMS + 4 * H).toISOString().slice(0, 10), "at most 30 days after it was sent");
});

test("the daily reports: a notice that closes today is sent as an opportunity on its last day; yesterday's is not", async () => {
  assert.equal(dailyDaysLeft, daysLeft, "one function for the days left");
  assert.match(leftText(0, false), /آخر يوم اليوم/); assert.match(leftText(0, true), /closes today/); assert.equal(leftText(-1, false), ""); assert.match(leftText(1, false), /باقي 1 يوم/); assert.match(leftText(3, true), /3 days left/); assert.equal(leftText(null, true), "");
  const m = { id: "m1", email: "m@factory.test", plan: "partner", words: ["ألمنيوم"], emirate: "", name: "عضو", company: "شركة" };
  const picked = await memberPicks({}, ORIGIN, m, NOW, new Set());
  assert.deepEqual(picked.tenders.map(x => x.it.id).sort(), ["t-far", "t-none", "t-today", "t-tom"]);
  assert.equal(picked.tenders.find(x => x.it.id === "t-tom").d, 1);
  assert.deepEqual(picked.rfqs.map(x => x.it.id).sort(), ["q-today", "q-tom"]);
  const env = envOf();
  const sm = await memberMatches(env, ORIGIN, m, ["ألمنيوم"], NOW);
  assert.ok(!sm.tenders.some(x => x.it.id === "t-past")); assert.ok(sm.tenders.some(x => x.it.id === "t-tom")); assert.ok(sm.tenders.some(x => x.it.id === "t-today"));
  assert.deepEqual(sm.rfqs.map(x => x.it.id).sort(), ["q-today", "q-tom"]);
  /* his activity: a routed request that closes today is still «waiting for your answer» (its last day) */
  const t = new Date(NOW - 3 * H).toISOString();
  for (const [ref, deadline] of [["MUAE-2026-000901", TODAY], ["MUAE-2026-000902", TOMORROW], ["MUAE-2026-000903", ""]]) {
    await env.DB.prepare("INSERT INTO inquiries (id, ref, kind, name, company, email, email_key, subject, payload_json, created_at, updated_at) VALUES (?, ?, 'rfq', 'مشترٍ', 'شركة', 'b@buyer.test', 'b@buyer.test', ?, ?, ?, ?)")
      .bind("i" + ref.slice(-3), ref, "طلب " + ref.slice(-3), JSON.stringify({ product: "ألمنيوم", deadline }), t, t).run();
    await env.DB.prepare("INSERT INTO rfq_routes (inquiry_ref, to_email, member_id, company, tier, day, status, created_at) VALUES (?, ?, ?, 'شركة', 'full', ?, 'sent', ?)").bind(ref, m.email, m.id, TODAY, t).run();
  }
  const act = await memberActivity(env, m, NOW);
  assert.deepEqual(act.pending.map(p => p.ref).sort(), ["MUAE-2026-000901", "MUAE-2026-000902", "MUAE-2026-000903"]);
});

test("the owner's report counts what is open on its day by the same rule", async () => {
  assert.deepEqual(await openCounts({}, ORIGIN, TODAY), { tenders: 3, rfqs: 2 });      // t-today, t-tom, t-far · q-today, q-tom (undated rows are not «open»)
  assert.deepEqual(await openCounts({}, ORIGIN, TOMORROW), { tenders: 2, rfqs: 1 });   // the next day, today's closings are closed
  assert.deepEqual(await openCounts({}, ORIGIN, YESTERDAY), { tenders: 4, rfqs: 2 });  // the day before, yesterday's closing was open too
});
