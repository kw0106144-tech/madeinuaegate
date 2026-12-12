/* The Industrial Intelligence Center as a visitor sees it (owner 2026-12-12, his own words, summarised):
     - government tenders: shown in full, country by country: the entity, the tender's name, its amount, the date it was offered and
       its closing date;
     - semi-government tenders: the company, the tender's name, when it was offered and its amount; the rest asks to register;
     - private-sector projects: the project's name and its supply stage; the contractor, the project's data, contacts and amounts ask
       to register;
     - RFQs (and supply requests): the request's name only;
     - procurement news (government or private): the headline only;
     - awards: the tender's name only; who won it and for how much ask to register.
   "Asks to register" = the card's details button goes to register.html#plans, where the visitor picks a plan. Members keep the full
   view of GET /api/intel/opps for the countries their plan includes (config/intel-access.json).

   GET /api/intel/public[?section=gov|semi|projects|rfq|news|awards][&region=middle_east][&country=SA][&status=open][&q=words][&page=1]
     200 {ok, section, sections, regions, countries, by_country, total, page, per, register, items}
         items: only reviewed, published, not hidden records, with only the fields above for their section. Never: the source
         address, contacts, the reviewer, the record it was inferred from, the dedup key, specifications, quantities.
     429 rate_limited   more than 300 reads an hour from one network
     503 db_off / intel_off
     405 method         anything but GET / HEAD */
import { err } from "./auth.js";
import { rateOk, ipHash } from "./db.js";
import { REGIONS, countriesIn } from "./intel-access.js";
import { statusOf, CREDIT, REGISTER, PER, MAX_PAGE, STATUSES } from "./intel-opps.js";
import DATA from "./regions-data.js";

/* the sections a visitor sees, in the owner's order, with the kinds each one shows */
export const SECTIONS = Object.freeze([
  { key: "gov", kinds: ["gov-tender", "intl"], name_ar: "المناقصات الحكومية", name_en: "Government tenders" },
  { key: "semi", kinds: ["semi-gov-tender"], name_ar: "المناقصات شبه الحكومية", name_en: "Semi-government tenders" },
  { key: "projects", kinds: ["project"], name_ar: "مشاريع القطاع الخاص", name_en: "Private-sector projects" },
  { key: "rfq", kinds: ["private-rfq", "supply"], name_ar: "طلبات عروض الأسعار", name_en: "Requests for quotation" },
  { key: "news", kinds: ["news"], name_ar: "أخبار المشتريات", name_en: "Procurement news" },
  { key: "awards", kinds: ["award"], name_ar: "الترسيات", name_en: "Contract awards" },
]);
const BY_KEY = new Map(SECTIONS.map((s) => [s.key, s]));
const SECTION_OF = new Map(SECTIONS.flatMap((s) => s.kinds.map((k) => [k, s.key])));
const NAME = new Map(DATA.countries.map((c) => [c.code, c]));
const ISO2 = /^[A-Z]{2}$/;
const s = (v) => (v == null ? "" : String(v));
const today = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);
const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

/* one record as a visitor sees it: the shared fields, then only what the owner opened for its section */
export function teaser(r, now = today()) {
  const sec = SECTION_OF.get(r.kind) || "";
  const c = NAME.get(r.country) || {};
  const o = {
    id: r.id, kind: r.kind, section: sec,
    title_ar: s(r.title_ar), title_en: s(r.title_en),
    country: r.country, country_ar: c.name_ar || "", country_en: c.name_en || "",
    status: statusOf(r.closing, s(r.outcome), now),
    verify: ["new", "checking", "verified"].includes(r.verify_state) ? r.verify_state : "new",
    credit: CREDIT[r.source_id] || "",
    locked: true,
  };
  const value = r.value == null ? null : Number(r.value);
  if (sec === "gov") {
    Object.assign(o, { entity_ar: s(r.entity_ar), entity_en: s(r.entity_en), value, currency: s(r.currency), published: s(r.published), closing: s(r.closing) });
  } else if (sec === "semi") {
    Object.assign(o, { entity_ar: s(r.entity_ar), entity_en: s(r.entity_en), value, currency: s(r.currency), published: s(r.published) });
  } else if (sec === "projects") {
    o.supply_level = ["confirmed", "potential", "verified"].includes(r.supply_level) ? r.supply_level : "";
  }
  return o;
}

const HDR = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300",
  "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };

export async function handleIntelPublic(request, env, nowMs = Date.now()) {
  env = env || {};
  const M = request.method;
  if (M !== "GET" && M !== "HEAD") return err(405, "method", "GET فقط / GET only");
  if (!env.DB) return err(503, "db_off", "الخدمة غير متاحة مؤقتاً / service temporarily unavailable");
  try {
    if (!(await rateOk(env, "intelpub|ip|" + (await ipHash(request, env)), 300, 3600))) return err(429, "rate_limited", "طلبات كثيرة، حاول بعد قليل / too many requests, try again later");
  } catch (e) { /* the limiter needs the schema; the answer below holds only what visitors may see */ }

  const u = new URL(request.url), q = (k) => String(u.searchParams.get(k) || "").trim();
  const sec = BY_KEY.get(q("section")) || SECTIONS[0];
  const region = REGIONS.some((r) => r.key === q("region")) ? q("region") : "";
  const country = ISO2.test(q("country").toUpperCase()) && NAME.has(q("country").toUpperCase()) ? q("country").toUpperCase() : "";
  const status = STATUSES.includes(q("status")) ? q("status") : "";
  const words = q("q").slice(0, 80).split(/\s+/).filter((w) => w.length >= 2).slice(0, 5);
  const page = Math.min(MAX_PAGE, Math.max(1, parseInt(q("page"), 10) || 1));
  const now = today(nowMs);

  const where = ["o.review = 'published'", "o.hidden = 0", "o.dedup_key NOT LIKE 'center|%'", "o.kind IN (" + sec.kinds.map((k) => "'" + k + "'").join(",") + ")"], args = [];
  if (region) {
    const inR = countriesIn(region).filter((c) => ISO2.test(c));
    where.push(inR.length ? "o.country IN (" + inR.map((c) => "'" + c + "'").join(",") + ")" : "0");
  }
  const facetWhere = where.slice(), facetArgs = args.slice();
  if (country) { where.push("o.country = ?"); args.push(country); }
  if (status === "awarded" || status === "cancelled") { where.push("d.outcome = ?"); args.push(status); }
  else if (status) {
    where.push("COALESCE(d.outcome, '') NOT IN ('awarded', 'cancelled')");
    if (status === "no_deadline") where.push("o.closing = ''");
    else if (status === "closed") { where.push("o.closing <> '' AND o.closing < ?"); args.push(now); }
    else if (status === "closing_soon") { where.push("o.closing >= ? AND o.closing <= ?"); args.push(now, addDays(now, 7)); }
    else { where.push("o.closing > ?"); args.push(addDays(now, 7)); }
  }
  /* visitors search the names they can see: the title, and the entity where their section shows it */
  for (const w of words) {
    const like = "%" + w.replace(/[\\%_]/g, (c) => "\\" + c) + "%";
    const cols = ["o.title_ar", "o.title_en"].concat(sec.key === "gov" || sec.key === "semi" ? ["o.entity_ar", "o.entity_en"] : []);
    where.push("(" + cols.map((c) => c + " LIKE ? ESCAPE '\\'").join(" OR ") + ")");
    for (let i = 0; i < cols.length; i++) args.push(like);
  }
  const join = " FROM intel_opps o LEFT JOIN intel_opp_detail d ON d.opp_id = o.id WHERE ";
  const send = (body) => new Response(M === "HEAD" ? null : JSON.stringify(body), { status: 200, headers: HDR });
  try {
    const total = Number(await env.DB.prepare("SELECT COUNT(*) AS n" + join + where.join(" AND ")).bind(...args).first("n")) || 0;
    const rows = (await env.DB.prepare("SELECT o.id, o.kind, o.title_ar, o.title_en, o.entity_ar, o.entity_en, o.country, o.published, o.closing, o.value, o.currency, o.source_id, d.outcome, d.verify_state, d.supply_level"
      + join + where.join(" AND ") + " ORDER BY CASE WHEN o.closing >= ? THEN 0 ELSE 1 END, o.closing ASC, o.published DESC, o.id LIMIT ? OFFSET ?").bind(...args, now, PER, (page - 1) * PER).all()).results || [];
    const facets = (await env.DB.prepare("SELECT o.country AS c, COUNT(*) AS n" + join + facetWhere.join(" AND ") + " GROUP BY o.country ORDER BY n DESC").bind(...facetArgs).all()).results || [];
    const by_country = facets.filter((f) => NAME.has(f.c)).map((f) => ({ code: f.c, name_ar: NAME.get(f.c).name_ar || "", name_en: NAME.get(f.c).name_en || "", n: Number(f.n) || 0 }));
    return send({
      ok: true, section: sec.key,
      sections: SECTIONS.map((x) => ({ key: x.key, name_ar: x.name_ar, name_en: x.name_en })),
      regions: REGIONS.map((r) => ({ key: r.key, name_ar: r.name_ar, name_en: r.name_en })),
      by_country, total, page, per: PER, register: REGISTER,
      items: rows.map((r) => teaser(r, now)),
    });
  } catch (e) {
    console.error("intel public", e && e.message);
    return err(503, "intel_off", "المركز غير متاح مؤقتاً / the center is temporarily unavailable");
  }
}
