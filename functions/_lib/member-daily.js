/* «التقرير اليومي للأعضاء» — the 10:00 (UAE) e-mail to every REGISTERED member whose plan is in force (owner decision 2026-11-28):
   the NEW opportunities that match his products / sector / emirate — tenders (in the markets his plan includes), RFQs, projects,
   procurement news, contract awards — the matching industry news, and his own activity on the platform (buyer requests routed to him in
   the last day, requests still waiting for his answer). Members-only details go only to a plan that includes them (functions/_lib/opps.js:
   the Basic plan or above; an international tender only in a market of his plan); the «company data only» plan gets the teaser of each
   opportunity (title, emirate, deadline) with the upgrade link. Nothing to report → no e-mail. A one-click stop link («daily») in each.
   A partner member (Core / Strategic Partner in force) gets this report INSIDE Sultan's 06:15 morning e-mail with its PDF (sultan-daily.js,
   owner decision 2026-11-28: one daily e-mail), not at 10:00 — unless he stopped Sultan's report: then here, as before.
     POST /api/mail/daily-run[?limit=N] — public on purpose (.github/workflows/member-daily.yml calls it at 10:00 UAE and again until it
       answers more:false): it never sends before 10:00 UAE, never twice to a member on one UAE day (the day row is claimed in D1 BEFORE the
       e-mail goes out), only NEW items, and never to an address that pressed «إيقاف». A call handles at most N members (default 25).
   Only the platform's own data; links go to the platform's pages, never to a source. No address, subject or body is ever logged.
   The six sections of the platform (owner 2026-12-05: «كل عضو مشترك يوصله إيميل يومي بالجديد في الأقسام الستة اللي تخصه»): government
   tenders, semi-government tenders (state-owned companies and utilities: their own section, by the tender's `kind`), RFQs, projects,
   news with the procurement news and the contract awards, the media (exhibitions / events still to come and the latest videos), and the
   retail offers in force today (data/offers.js by the pages' own rule MIGOFFOK) — the media and the offers are public, so every plan
   gets them whole.
   GitHub's schedule fires late, early or not at all (2026-12-01: no run; 12-02 and 12-03: before 10:00 UAE, so nothing was sent), so
   the report has a second driver: a page answered by functions/_middleware.js starts dailyTick (from 10:00 UAE, at most once every
   MDAILY.tickSec seconds in all, a few members a call, never throwing), and the workflow calls it several times a day (idempotent). */
import { lookup, tenderKinds } from "./lookup.js";
import { sendMail, bilingual, mailOn } from "./mail.js";
import { now, line, rateOk } from "./db.js";
import { grade, daysLeft, itemKey, leftText } from "./sultan-daily.js";
import { openOrUndated } from "./open.js";
import { PLAN_LV, PLAN_MARKETS, oppsData, NEED } from "./opps.js";
import { registeredMembers, closingDate } from "./rfq-route.js";
import { SITE, uaeDay, uaeHour, isStopped, stopParts } from "./mail-center.js";
import { firstName, SULTAN_PLANS } from "./sultan.js";
import { canSee } from "./intel-access.js";
import { sectorsOf } from "./taxonomy.js";
import { CREDIT } from "./intel-opps.js";
import REGIONS from "./regions-data.js";

export const MDAILY = Object.freeze({ hourUae: 10, batch: 25, maxBatch: 60, tickSec: 300, tickMembers: 3, videoDays: 14,
  intelScan: 400, perSection: { intel: 5, tenders: 5, semigov: 3, rfqs: 3, projects: 3, procurement: 3, awards: 3, news: 3, media: 3, offers: 3 }, maxKeywords: 8 });
export const SECTIONS = { tenders: ["مناقصات جديدة تطابق نشاطك", "New tenders that match your activity"],
  semigov: ["مناقصات شبه حكومية (الشركات الحكومية والمرافق)", "Semi-government tenders (state-owned companies and utilities)"],
  intel: ["فرص دولية من مركز المعلومات الصناعية", "International opportunities from the Industrial Intelligence Center"], rfqs: ["طلبات عروض أسعار", "Requests for quotation"],
  projects: ["مشاريع تحتاج منتجاتك", "Projects that need your products"], procurement: ["أخبار المشتريات", "Procurement news"], awards: ["ترسيات العقود", "Contract awards"],
  news: ["أخبار القطاع والمشتريات", "Industry and procurement news"], media: ["معارض وفعاليات وفيديوهات", "Exhibitions, events and videos"],
  offers: ["عروض التجزئة السارية اليوم", "Retail offers in force today"] };
/* the plan's markets (data/plan.js) as the search's market codes (functions/_lib/lookup.js MARKETS) */
const MK = { local: "ae", gulf: "gcc", africa: "africa", asia: "asia", europe: "europe" };
const EM = { AUH: "أبوظبي", DXB: "دبي", SHJ: "الشارقة", AJM: "عجمان", UAQ: "أم القيوين", RAK: "رأس الخيمة", FUJ: "الفجيرة" };
const abs = u => { const s = String(u || ""); if (/^https?:\/\/([a-z0-9-]+\.)*madeinuaegate\.(ae|pages\.dev)\//i.test(s)) return s; if (/^https?:/i.test(s) || !s) return SITE + "/"; return SITE + "/" + s.replace(/^\/+/, ""); };
/* the key this report stored before 2026-11-29 (an item without an id: its title): still read, so an item sent under it is not sent
   again; new rows are stored under itemKey (sultan-daily.js) */
const oldKey = (s, it) => s + ":" + (it.id || it.open_url && it.open_url.includes("#") && it.open_url || it.title || it.name || "");

/* the contract awards: their public teaser (the site's /data/real.js) and, for a plan that includes them, the details (functions/_gen/opps.js) */
let AW = null, AW_AT = 0;
export function setAwards(list) { AW = list; AW_AT = list ? Date.now() + 1e12 : 0; }
export async function awards(env, origin) {
  if (AW && Date.now() - AW_AT < 30 * 60e3) return AW;
  let list = [];
  try {
    const r = env && env.ASSETS ? await env.ASSETS.fetch(new Request(origin + "/data/real.js")) : null;
    const t = r && r.ok ? await r.text() : "", i = t.indexOf("window.REAL="), j = i < 0 ? -1 : t.indexOf("};\n", i);
    const real = i >= 0 && j > i ? JSON.parse(t.slice(i + 12, j + 1)) : {};
    list = (real.awards || []).map(a => ({ key: String(a.date || "") + "|" + String(a.title_ar || "").trim().slice(0, 40), title: a.title_ar || "", place: EM[a.region_code] || a.city || "", date: a.date || "" })).filter(a => a.title);
  } catch (e) { list = []; }
  AW = list; AW_AT = Date.now();
  return list;
}

/* the public media and retail offers of the site's own data files (/data/real.js events, /data/videos.js, /data/offers.js) as report rows:
   the events that have not ended, the videos of the last MDAILY.videoDays days, the offers in force today (site.py MIGOFFOK: started, and
   valid_to today or later, or — no published end — re-checked within 7 days) */
let PUB = null, PUB_AT = 0;
export function setPublicData(d) { PUB = d; PUB_AT = d ? Date.now() + 1e12 : 0; }
const OFF_FRESH_DAYS = 7, DAY = /^\d{4}-\d\d-\d\d$/;
const jsVar = (t, name) => { for (const l of String(t || "").split("\n")) if (l.startsWith("window." + name + "=")) { try { return JSON.parse(l.slice(name.length + 8).trim().replace(/;$/, "")); } catch (e) { return null; } } return null; };
async function publicData(env, origin) {
  if (PUB && Date.now() - PUB_AT < 30 * 60e3) return PUB;
  const get = async f => { try { const r = env && env.ASSETS ? await env.ASSETS.fetch(new Request(origin + "/data/" + f)) : null; return r && r.ok ? await r.text() : ""; } catch (e) { return ""; } };
  const real = jsVar(await get("real.js"), "REAL") || {}, vids = jsVar(await get("videos.js"), "MIGVIDS") || [], offs = jsVar(await get("offers.js"), "MIGOFFERS") || [];
  PUB = { events: real.events || [], videos: vids, offers: offs }; PUB_AT = Date.now();
  return PUB;
}
export function offerInForce(o, day) {
  if (!o) return false;
  const f = String(o.valid_from || ""), e = String(o.valid_to || ""), c = String(o.source_checked || "");
  if (DAY.test(f) && f > day) return false;
  if (e) return DAY.test(e) && e >= day;
  return DAY.test(c) && (Date.parse(day + "T00:00:00Z") - Date.parse(c + "T00:00:00Z")) / 864e5 <= OFF_FRESH_DAYS;
}
export function mediaRows(pub, day) {
  const since = new Date(Date.parse(day + "T00:00:00Z") - MDAILY.videoDays * 864e5).toISOString().slice(0, 10);
  const ev = (pub.events || []).filter(e => e && e.id && DAY.test(String(e.end_date || e.start_date || "")) && String(e.end_date || e.start_date) >= day)
    .map(e => ({ id: "ev:" + e.id, title: String(e.name_ar || ""), place: EM[e.region_code] || String(e.city || ""), date: String(e.start_date || ""), sector: String(e.sector_ar || ""),
      about: String(e.about_ar || "").slice(0, 300), open_url: "/event.html#" + encodeURIComponent(e.id) }));
  const vd = (pub.videos || []).filter(v => v && v.id && DAY.test(String(v.date || "")) && v.date >= since && v.date <= day)
    .map(v => ({ id: "yt:" + v.id, title: String(v.title_ar || ""), date: String(v.date), sector: String(v.category_ar || ""), place: EM[v.emirate] || "", open_url: "/videos.html" }));
  return ev.concat(vd).filter(x => x.title);
}
export function offerRows(pub, day) {
  return (pub.offers || []).filter(o => o && o.id && offerInForce(o, day) && Number(o.price_aed) > 0).map(o => {
    const was = Number(o.old_price_aed) > Number(o.price_aed) ? ` (بدلاً من ${o.old_price_aed})` : "";
    return { id: "of:" + o.id, title: `${String(o.product_ar || "")} — ${o.price_aed} درهم${was}`, store: String(o.store_ar || ""), brand: String(o.brand || ""),
      sector: String(o.category_ar || ""), place: (o.cities_ar || []).join("، "), deadline: DAY.test(String(o.valid_to || "")) ? o.valid_to : "", open_url: "/offer.html#" + encodeURIComponent(o.id) };
  }).filter(x => x.title);
}

/* the Industrial Intelligence Center's opportunities (owner 2026-12-12: «الفرص في الإيميل اليومي»): only what the team published and did
   not hide, still open (no closing date, or closing today or later; never awarded or cancelled), awards excluded (their own section).
   A record from a country his plan includes (config/intel-access.json) comes with its issuer, summary and value; any other is the
   public teaser only (title, country, closing date), locked, with the upgrade link. The link is the platform's own page, never the
   source. Each says whether it is verified yet and whether it is an estimate, and carries the source's credit. A record matches his
   products by its words (any language) or, failing that, by sector (config/taxonomy.json, Arabic and English words), since the
   international notices are in English. */
const CNAME = new Map(REGIONS.countries.map(c => [c.code, c]));
const IDAY = /^\d{4}-\d\d-\d\d$/;
export const SECTOR_MATCH = Object.freeze({ ar: "مطابقة لقطاع نشاطك", en: "Matches your sector", rank: 1 });
export async function intelRows(env, nowMs) {
  if (!env || !env.DB || typeof env.DB.prepare !== "function") return [];
  const day = new Date(nowMs).toISOString().slice(0, 10);
  try {
    return (await env.DB.prepare("SELECT o.id, o.kind, o.basis, o.title_ar, o.title_en, o.entity_ar, o.entity_en, o.country, o.sectors, o.summary_ar, o.summary_en, o.closing, o.value, o.currency, o.source_id, d.verify_state"
      + " FROM intel_opps o LEFT JOIN intel_opp_detail d ON d.opp_id = o.id WHERE o.review = 'published' AND o.hidden = 0 AND o.kind <> 'award'"
      + " AND (o.closing = '' OR o.closing >= ?) AND COALESCE(d.outcome, '') NOT IN ('awarded', 'cancelled') ORDER BY o.created_at DESC LIMIT ?").bind(day, MDAILY.intelScan).all()).results || [];
  } catch (e) { if (/no such table/i.test(String(e && e.message))) return []; throw e; }
}
/* one record as a report row for a member on this plan; the flags are not enumerable, so the matching reads only what the e-mail shows */
export function intelItem(r, plan) {
  const c = CNAME.get(r.country) || {}, open = canSee(plan, r.country), t = r.title_ar || r.title_en || "";
  const it = { id: "io:" + r.id, title: t, place: c.name_ar || c.name_en || r.country, deadline: IDAY.test(String(r.closing || "")) ? r.closing : "", open_url: "/intel.html" };
  if (open) {
    Object.assign(it, { buyer: r.entity_ar || r.entity_en || "", summary: String(r.summary_ar || r.summary_en || "").slice(0, 300) });
    if (r.value != null && Number(r.value) > 0) it.value = Number(r.value).toLocaleString("en-US") + (r.currency ? " " + r.currency : "");
  } else it.members_only = true;
  const hide = { intel: true, locked_plan: !open, unverified: r.verify_state !== "verified", estimated: r.basis !== "source", credit: CREDIT[r.source_id] || "",
    sec: String(r.sectors || "") ? String(r.sectors).split(",").filter(Boolean) : sectorsOf([r.title_ar, r.title_en, r.summary_ar, r.summary_en].join(" ")) };
  for (const [k, v] of Object.entries(hide)) Object.defineProperty(it, k, { value: v, enumerable: false });
  return it;
}

/* the member's new matches, section by section ({section: [{s, it, g, k, d}]}) */
export async function memberPicks(env, origin, m, nowMs, seen) {
  const lv = PLAN_LV[m.plan] || 0, full = lv >= PLAN_LV[NEED], words = m.words.slice(0, MDAILY.maxKeywords), q = words.join(" "), picked = {};
  const take = (s, rows, n, gr = it => grade(it, words)) => { picked[s] = rows.map(it => ({ s, it, g: gr(it), k: itemKey(s, it), k0: oldKey(s, it), d: daysLeft(it.deadline, nowMs) }))
    .filter(x => x.g && !seen.has(x.k) && !seen.has(x.k0) && openOrUndated(x.it.deadline, nowMs)).sort((a, b) => b.g.rank - a.g.rank).slice(0, n); };
  const place = EM[m.emirate] || "";
  /* the intelligence center's opportunities: by his plan's countries, matched by his words or his sector */
  const mine = new Set(sectorsOf(words.join(" ")));
  take("intel", (await intelRows(env, nowMs)).map(r => intelItem(r, m.plan)), MDAILY.perSection.intel,
    it => grade(it, words) || (it.sec.some(k => mine.has(k)) ? SECTOR_MATCH : null));
  /* tenders: only the markets of his plan; a «company data only» member: the UAE teaser */
  const mks = full ? (PLAN_MARKETS[m.plan] || []).map(x => MK[x]).filter(Boolean) : ["ae"];
  let tenders = [];
  for (const mk of [...new Set(mks)]) tenders = tenders.concat((await lookup(env, origin, { section: "tenders", query: q, market: mk, limit: 10 }, { full, nowMs })).results || []);
  /* the semi-government tenders (state-owned companies and utilities) are their own section */
  const kinds = await tenderKinds(env, origin), semi = t => kinds.get(String(t.id || "")) === "semi-gov";
  take("semigov", tenders.filter(semi), MDAILY.perSection.semigov);
  take("tenders", tenders.filter(t => !semi(t)), MDAILY.perSection.tenders);
  take("rfqs", (await lookup(env, origin, { section: "rfqs", query: q, emirate: place, limit: 10 }, { full, nowMs })).results || [], MDAILY.perSection.rfqs);
  take("projects", (await lookup(env, origin, { section: "projects", query: q, emirate: place, limit: 10 }, { full, nowMs })).results || [], MDAILY.perSection.projects);
  /* news: a plan without the details gets the procurement news as locked teasers; a plan with them gets every matching news with its text */
  const news = (await lookup(env, origin, { section: "news", query: q, limit: 10 }, { full, nowMs })).results || [];
  take("procurement", news.filter(n => n.members_only), MDAILY.perSection.procurement);
  take("news", news.filter(n => !n.members_only), MDAILY.perSection.news);
  /* contract awards */
  const aws = await awards(env, origin), det = full ? ((await oppsData()) || { d: {} }).d.aw || {} : {};
  take("awards", aws.map(a => ({ id: a.key, title: a.title, place: a.place, date: a.date, ...(full && det[a.key] ? { winner: det[a.key].winner_ar || "", entity: det[a.key].awarding_entity_ar || "" } : { members_only: !full }), open_url: "/winners.html" })),
    MDAILY.perSection.awards);
  /* the media and the retail offers: public, whole for every plan */
  const pub = await publicData(env, origin), day = uaeDay(nowMs);
  take("media", mediaRows(pub, day), MDAILY.perSection.media);
  take("offers", offerRows(pub, day), MDAILY.perSection.offers);
  return picked;
}

/* his activity: requests routed to him in the last day, and requests still waiting for his answer (last 14 days, still open: the closing date today or later) */
export async function memberActivity(env, m, nowMs) {
  try {
    const dayAgo = new Date(nowMs - 864e5).toISOString(), since = new Date(nowMs - 14 * 864e5).toISOString();
    const rs = (await env.DB.prepare("SELECT r.inquiry_ref, r.tier, r.replies, r.created_at, i.subject, i.payload_json FROM rfq_routes r JOIN inquiries i ON i.ref = r.inquiry_ref WHERE (r.member_id = ? OR r.to_email = ?) AND r.status = 'sent' AND r.created_at > ? ORDER BY r.created_at DESC LIMIT 50")
      .bind(m.id, m.email, since).all()).results || [];
    const fresh = rs.filter(r => r.created_at > dayAgo), pending = rs.filter(r => r.tier === "full" && !(r.replies > 0)).filter(r => {
      let f = {}; try { f = JSON.parse(r.payload_json || "{}"); } catch (e) { f = {}; }
      return openOrUndated(closingDate(f.deadline, r.created_at) || f.deadline, nowMs);   // a request is open through its closing day (functions/_lib/open.js)
    });
    return { fresh: fresh.length, pending: pending.map(r => ({ ref: r.inquiry_ref, title: line(r.subject, 90) })).slice(0, 10) };
  } catch (e) { return { fresh: 0, pending: [] }; }
}

/* the report's sections and the member's activity, as lines ({n, ar, en, groups}: groups = the rows listed, per section); `hide` = titles already listed in the same e-mail (Sultan's
   part of a partner's one morning e-mail, sultan-daily.js), so an item is never shown twice */
export function memberDailyLines(m, picked, act, hide) {
  const lv = PLAN_LV[m.plan] || 0, full = lv >= PLAN_LV[NEED], A = [], E = [], groups = [];
  let n = 0;
  for (const s of Object.keys(SECTIONS)) {
    const rows = (picked[s] || []).filter(x => !(hide && hide.has(x.it.title || x.it.name))); if (!rows.length) continue;
    groups.push({ label: SECTIONS[s], rows });
    A.push("\n" + SECTIONS[s][0] + ":"); E.push("\n" + SECTIONS[s][1] + ":");
    for (const { it, g, d } of rows) {
      n++;
      const t = it.title || it.name, url = abs(it.open_url), lock = it.members_only;
      const who = it.buyer || it.owner || it.store || (it.winner ? "الفائز: " + it.winner + (it.entity ? "، الجهة: " + it.entity : "") : ""), whoEn = it.buyer || it.owner || it.store || (it.winner ? "winner: " + it.winner + (it.entity ? ", entity: " + it.entity : "") : "");
      const left = leftText(d, false), leftEn = leftText(d, true);
      /* an intelligence center row: its value, whether it is verified or an estimate, its source's credit, and its own lock (a higher plan) */
      const tag = it.intel ? `${it.value ? " · القيمة " + it.value : ""}${it.estimated ? " · تقديرية" : ""}${it.unverified ? " · لم يتم التحقق منها بعد" : ""}${it.credit ? " · المصدر: " + it.credit : ""}` : "";
      const tagEn = it.intel ? `${it.value ? " · value " + it.value : ""}${it.estimated ? " · estimated" : ""}${it.unverified ? " · not verified yet" : ""}${it.credit ? " · source: " + it.credit : ""}` : "";
      const lockAr = it.locked_plan ? " · 🔒 التفاصيل في باقة تشمل هذه الدولة" : " · 🔒 التفاصيل للأعضاء", lockEn = it.locked_plan ? " · 🔒 details in a plan that includes this country" : " · 🔒 details for members";
      const where = it.place ? " · " + it.place : "";
      A.push(`• ${t}${who ? " — " + who : ""}${where}${it.deadline ? " · آخر موعد " + it.deadline : it.date ? " · " + it.date : ""}${left}${tag} · ${g.ar}${lock ? lockAr : ""}\n  ${url}`);
      E.push(`• ${t}${whoEn ? " — " + whoEn : ""}${where}${it.deadline ? " · deadline " + it.deadline : it.date ? " · " + it.date : ""}${leftEn}${tagEn} · ${g.en}${lock ? lockEn : ""}\n  ${url}`);
    }
  }
  if (act.fresh || act.pending.length) {
    A.push("\nنشاطكم على المنصة:"); E.push("\nYour activity on the platform:");
    if (act.fresh) { A.push(`• طلبات مشترين وصلتكم خلال آخر يوم: ${act.fresh}`); E.push(`• Buyer requests you received in the last day: ${act.fresh}`); }
    if (act.pending.length) {
      A.push(`• طلبات تنتظر ردّكم: ${act.pending.length}`); E.push(`• Requests waiting for your answer: ${act.pending.length}`);
      for (const p of act.pending) { A.push(`  - ${p.ref}: ${p.title}`); E.push(`  - ${p.ref}: ${p.title}`); }
      A.push(`  ردّوا من لوحة المصنع: ${SITE}/dashboard.html#myrfq`); E.push(`  Answer from your dashboard: ${SITE}/dashboard.html#myrfq`);
    }
  }
  if ((picked.intel || []).some(x => x.it.locked_plan && !(hide && hide.has(x.it.title)))) {
    A.push("\nفرص مركز المعلومات الصناعية بتفاصيلها حسب دول باقتك: بريميوم دول الخليج، الشريك الأساسي الخليج وأفريقيا، الشريك الاستراتيجي كل العالم: " + SITE + "/register.html#plans");
    E.push("\nThe Industrial Intelligence Center's opportunities in full, by your plan's countries: Premium the GCC, Partner the GCC and Africa, Strategic the whole world: " + SITE + "/register.html#plans");
  }
  if (!full && n) { A.push("\nتفاصيل الفرص (الجهة الطارحة والمستندات والقيمة) لمشتركي الباقة الأساسية فأعلى: " + SITE + "/register.html#basic"); E.push("\nThe details of the opportunities (issuing entity, documents, value) are for the Basic plan or above: " + SITE + "/register.html#basic"); }
  return { n, ar: A, en: E, groups };
}

export function composeMemberDaily(m, picked, act, stop, day) {
  const fn = firstName(m.name), A = [], E = [];
  A.push(`صباح الخير${fn ? " " + fn : ""}، هذا تقريركم اليومي من منصة صنع في الإمارات لشركة ${line(m.company, 160) || "شركتكم"} (${day}).`);
  E.push(`Good morning${fn ? " " + fn : ""}, here is your daily report from Made in UAE Gate for ${line(m.company, 160) || "your company"} (${day}).`);
  const b = memberDailyLines(m, picked, act), n = b.n;
  A.push(...b.ar); E.push(...b.en);
  const subject = n ? `تقريركم اليومي: ${n} جديد يطابق نشاطكم · ${day}` : `تقريركم اليومي: نشاطكم على المنصة · ${day}`;
  return { n, subject, ...bilingual({ lang: "ar", ar: A.join("\n"), en: E.join("\n"), stop,
    footAr: "منصة صنع في الإمارات — التقرير اليومي لأعضاء المنصة المسجّلين.", footEn: "Made in UAE Gate — the daily report of the platform's registered members.",
    button: { url: SITE + "/dashboard.html", ar: "افتح لوحة المصنع", en: "Open your dashboard" } }) };
}

/* the members the morning report serves (sultan-daily.js dailyRun: a partner plan in force, his «إيقاف» of Sultan's report not pressed) */
const morningSql = () => " AND NOT (m.plan IN (" + SULTAN_PLANS.map(() => "?").join(",") + ") AND m.plan_until > ? AND m.id NOT IN (SELECT member_id FROM sultan_daily_prefs WHERE stopped = 1))";

/* this report's part of a partner member's one morning e-mail (sultan-daily.js), under this report's own rules: his address has not
   stopped it (kind "daily"), once a day (the member_daily row is claimed here, before the e-mail goes out), only items not sent before
   (member_daily_items), the details of his plan. → null (stopped / not registered / already today) | {m, picked, all, act, stop, fin} */
export async function memberDailyPart(env, origin, id, nowMs, day, stamp) {
  const rows = await registeredMembers(env, nowMs, " AND m.id = ?", [id], 1), m = rows[0];
  if (!m || !m.email || (await isStopped(env, m.email, "daily"))) return null;
  const claim = await env.DB.prepare("INSERT OR IGNORE INTO member_daily (member_id, day, status, items, created_at) VALUES (?, ?, 'claimed', 0, ?)").bind(m.id, day, stamp).run();
  if (!claim.meta || !claim.meta.changes) return null;
  const fin = (status, items, mid) => env.DB.prepare("UPDATE member_daily SET status = ?, items = ?, mail_id = ? WHERE member_id = ? AND day = ?").bind(status, items, mid || "", m.id, day).run();
  try {
    const seen = new Set();
    try { for (const r of (await env.DB.prepare("SELECT item_key FROM member_daily_items WHERE member_id = ?").bind(m.id).all()).results || []) seen.add(r.item_key); } catch (e) { /* first run */ }
    const picked = m.words.length ? await memberPicks(env, origin, m, nowMs, seen) : {};
    return { m, picked, all: Object.values(picked).flat(), act: await memberActivity(env, m, nowMs), stop: await stopParts(env, "daily", m.email), fin };
  } catch (e) { await fin("failed", 0).catch(() => null); throw e; }
}
/* after the morning e-mail went out (or not): the items are never sent again, the day row says what happened */
export async function memberDailyDone(env, part, sent, mailId, stamp) {
  if (!sent) return part.fin("failed", 0);
  for (const x of part.all) await env.DB.prepare("INSERT OR IGNORE INTO member_daily_items (member_id, item_key, sent_at) VALUES (?, ?, ?)").bind(part.m.id, x.k, stamp).run();
  return part.fin(part.all.length || part.act.fresh || part.act.pending.length ? "sent" : "nothing_new", part.all.length, mailId);
}

export async function memberDailyRun(env, origin, nowMs = Date.now(), opts = {}) {
  if (!env.DB) return { status: 503, body: { error: "db_off", code: "db_off" } };
  if (uaeHour(nowMs) < MDAILY.hourUae) return { status: 200, body: { ok: true, skipped: "before_10am_uae", more: false } };
  if (!mailOn(env)) return { status: 200, body: { ok: true, skipped: "mail_off", more: false } };
  const day = uaeDay(nowMs), stamp = now(), lim = Math.min(MDAILY.maxBatch, Math.max(1, opts.limit | 0 || MDAILY.batch));
  let ms;
  /* a partner member whose morning report is on gets this report inside it (one e-mail a day: sultan-daily.js), never a second one here */
  try { ms = await registeredMembers(env, nowMs, " AND m.id NOT IN (SELECT member_id FROM member_daily WHERE day = ?)" + morningSql(), [day, ...SULTAN_PLANS, new Date(nowMs).toISOString()], lim); }
  catch (e) { if (/no such table/i.test(String(e && e.message))) return { status: 503, body: { error: "store_off", code: "store_off" } }; throw e; }
  const out = { ok: true, day, members: 0, sent: 0, nothing_new: 0, stopped: 0, already: 0, failed: 0, more: ms.length >= lim };
  for (const m of ms) {
    out.members++;
    const claim = await env.DB.prepare("INSERT OR IGNORE INTO member_daily (member_id, day, status, items, created_at) VALUES (?, ?, 'claimed', 0, ?)").bind(m.id, day, stamp).run();
    if (!claim.meta || !claim.meta.changes) { out.already++; continue; }
    const fin = (status, items, id) => env.DB.prepare("UPDATE member_daily SET status = ?, items = ?, mail_id = ? WHERE member_id = ? AND day = ?").bind(status, items, id || "", m.id, day).run();
    try {
      if (!m.email || (await isStopped(env, m.email, "daily"))) { out.stopped++; await fin("stopped", 0); continue; }
      const seen = new Set();
      try { for (const r of (await env.DB.prepare("SELECT item_key FROM member_daily_items WHERE member_id = ?").bind(m.id).all()).results || []) seen.add(r.item_key); } catch (e) { /* first run */ }
      const picked = m.words.length ? await memberPicks(env, origin, m, nowMs, seen) : {};
      const all = Object.values(picked).flat(), act = await memberActivity(env, m, nowMs);
      if (!all.length && !act.fresh && !act.pending.length) { out.nothing_new++; await fin("nothing_new", 0); continue; }
      const sp = await stopParts(env, "daily", m.email);
      const c = composeMemberDaily(m, picked, act, sp.stop, day);
      const r = await sendMail(env, { to: m.email, id: "mdaily-" + m.id + "-" + day, subject: c.subject, text: c.text, html: c.html, headers: sp.headers,
        log: { kind: "member_daily", company: m.company, what: c.subject } });
      if (!r.sent) { out.failed++; await fin("failed", 0); continue; }
      for (const x of all) await env.DB.prepare("INSERT OR IGNORE INTO member_daily_items (member_id, item_key, sent_at) VALUES (?, ?, ?)").bind(m.id, x.k, stamp).run();
      out.sent++; await fin("sent", all.length, r.id);
    } catch (e) { out.failed++; try { await fin("failed", 0); } catch (e2) { /* ignore */ } console.warn("member daily: member failed", String(e && e.name)); }
  }
  return { status: 200, body: out };
}

/* the second driver of the 10:00 report (functions/_middleware.js: a page answered, in the background): from 10:00 UAE, at most once every
   MDAILY.tickSec seconds in all (one counter in the rate table in D1, whichever isolate asks), MDAILY.tickMembers members a call, under
   every rule of the run (once a day per member, only new items, the stops); only with D1 and the mail key; never throws (null when it did
   not run) */
export async function dailyTick(env, origin, nowMs = Date.now()) {
  try {
    if (!env || !env.DB || typeof env.DB.prepare !== "function" || !mailOn(env) || uaeHour(nowMs) < MDAILY.hourUae) return null;
    if (!(await rateOk(env, "mdaily|tick", 1, MDAILY.tickSec, nowMs))) return null;
    const r = await memberDailyRun(env, origin, nowMs, { limit: MDAILY.tickMembers });
    return r && r.body && typeof r.body === "object" ? r.body : null;
  } catch (e) { console.warn("member daily tick failed", e && e.name); return null; }
}
