/* The Industrial Intelligence Center: the members-only opportunities (owner 2026-12-12, Middle East pilot first).
   Who sees what is the owner's rule in config/intel-access.json (functions/_lib/intel-access.js): premium the GCC, partner
   (الشريك الأساسي) the GCC and Africa, strategic the world; visitors, profile and basic nothing until the owner decides.

   GET /api/intel/opps[?region=middle_east][&country=SA][&kind=gov-tender][&status=open][&q=words][&page=1]
       (Authorization: Bearer <member session token>)
     200 {ok, plan, scopes, regions, countries, total, page, per, items}
         items: only reviewed, published, not hidden records from the countries the plan includes. Each says what is confirmed
         from a source and what is an estimate (certainty), its deadline status and its verification state and dates.
         Never in the answer: the source address (owner decision 1, kept server side), the reviewer, the record it was inferred
         from, the dedup key, and contacts that were not checked against the source.
     401 unauthorized {register}   no session / a bad, expired or revoked token
     403 plan {register}           signed in, but the plan in force does not include the center
     403 plan_expired {register, plan_until}
     429 rate_limited              more than 60 reads an hour by one member, or 300 by one network
     503 db_off / auth_off         no D1, no AUTH_SECRET
     405 method                    anything but GET / HEAD
   No member data is in the answer; nothing here logs an address or a token. */
import { authMember, effPlan, bearer, err } from "./auth.js";
import { rateOk, ipHash, keyHash } from "./db.js";
import { REGIONS, scopesOf, canSee, countriesFor, countriesIn } from "./intel-access.js";
import DATA from "./regions-data.js";

export const REGISTER = "register.html#plans";
export const PER = 25, MAX_PAGE = 40;
export const KINDS = Object.freeze(["gov-tender", "semi-gov-tender", "private-rfq", "supply", "project", "award", "intl", "news"]);
export const STATUSES = Object.freeze(["open", "closing_soon", "closed", "no_deadline", "awarded", "cancelled"]);
export const SOON_DAYS = 7;
/* the credit a source's license asks for, shown with each of its records (the World Bank dataset is CC BY 4.0; TED's notices are free
   to reuse with credit; Find a Tender is under the UK Open Government Licence v3.0, which asks for its attribution statement) */
export const CREDIT = Object.freeze({
  "world-bank-procurement-notices": "The World Bank: Procurement Notice",
  "eu-ted": "TED (Tenders Electronic Daily), Publications Office of the European Union",
  "gb-find-a-tender": "Find a Tender (UK). Contains public sector information licensed under the Open Government Licence v3.0.",
});
const NAME = new Map(DATA.countries.map((c) => [c.code, c]));
const ISO2 = /^[A-Z]{2}$/, DAY = /^\d{4}-\d\d-\d\d$/;

const today = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);
const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

/* the deadline status of a record: the source's outcome first, then the closing date against today */
export function statusOf(closing, outcome, now = today()) {
  if (outcome === "awarded" || outcome === "cancelled") return outcome;
  const c = String(closing || "");
  if (!DAY.test(c)) return "no_deadline";
  if (c < now) return "closed";
  return c <= addDays(now, SOON_DAYS) ? "closing_soon" : "open";
}

/* confirmed from a published source, or an estimate (AI-inferred, or a project's potential supply need: never a purchase order) */
export function certaintyOf(basis, supplyLevel) {
  if (basis !== "source") return "estimated";
  return supplyLevel === "potential" ? "estimated" : "confirmed";
}

const s = (v) => (v == null ? "" : String(v));
/* one record as a member sees it */
export function out(r, now = today()) {
  const d = r.d_opp_id ? r : null;
  const o = {
    id: r.id, kind: r.kind, certainty: certaintyOf(r.basis, d ? r.supply_level : ""),
    confidence: r.basis === "source" ? null : Number(r.confidence) || 0,
    ref: s(r.ref), title_ar: s(r.title_ar), title_en: s(r.title_en), entity_ar: s(r.entity_ar), entity_en: s(r.entity_en),
    country: r.country, country_ar: (NAME.get(r.country) || {}).name_ar || "", country_en: (NAME.get(r.country) || {}).name_en || "",
    sectors: s(r.sectors) ? s(r.sectors).split(",").filter(Boolean) : [], hs: s(r.hs),
    summary_ar: s(r.summary_ar), summary_en: s(r.summary_en),
    published: s(r.published), closing: s(r.closing), value: r.value == null ? null : Number(r.value), currency: s(r.currency),
    status: statusOf(r.closing, d ? r.outcome : "", now),
    source_id: s(r.source_id), has_source_link: !!s(r.source_url),
    credit: CREDIT[r.source_id] || "",
    collected_on: s(r.created_at).slice(0, 10),
    verify: d ? (["new", "checking", "verified"].includes(r.verify_state) ? r.verify_state : "new") : "new",
    verified_on: d ? s(r.verified_on) : "",
  };
  if (d) {
    Object.assign(o, {
      product_ar: s(r.product_ar), product_en: s(r.product_en), specs_ar: s(r.specs_ar), specs_en: s(r.specs_en),
      quantity: s(r.quantity), unit: s(r.unit), city: s(r.city), delivery_ar: s(r.delivery_ar), delivery_en: s(r.delivery_en),
      supply_level: ["confirmed", "potential", "verified"].includes(r.supply_level) ? r.supply_level : "",
    });
    if (Number(r.contact_checked) === 1) o.contact = { name: s(r.contact_name), email: s(r.contact_email), phone: s(r.contact_phone) };
  }
  return o;
}

/* the countries a request may read: the plan's, narrowed by the region and the country asked for */
export function allowedCountries(plan, region, country) {
  let c = countriesFor(plan);
  if (region) { const inR = new Set(countriesIn(region)); c = c.filter((x) => inR.has(x)); }
  if (country) c = c.filter((x) => x === country);
  return c.filter((x) => ISO2.test(x));
}

const HDR = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, max-age=300", Vary: "Authorization",
  "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" };

export async function handleIntelOpps(request, env, nowMs = Date.now()) {
  env = env || {};
  const M = request.method;
  if (M !== "GET" && M !== "HEAD") return err(405, "method", "GET فقط / GET only");
  if (!env.DB) return err(503, "db_off", "الخدمة غير متاحة مؤقتاً / service temporarily unavailable");
  if (!String(env.AUTH_SECRET || "").trim()) return err(503, "auth_off", "الدخول غير مفعّل بعد / sign-in is not switched on yet");
  const reg = { register: REGISTER };
  if (!bearer(request)) return err(401, "unauthorized", "مركز المعلومات الصناعية للأعضاء — سجّل الدخول / The intelligence center is for members — sign in", reg);
  try {
    if (!(await rateOk(env, "intel|ip|" + (await ipHash(request, env)), 300, 3600))) return err(429, "rate_limited", "طلبات كثيرة، حاول بعد قليل / too many requests, try again later");
  } catch (e) { /* the limiter needs the schema; the session check below still applies */ }
  const m = await authMember(request, env);
  if (!m) return err(401, "unauthorized", "انتهت الجلسة — سجّل الدخول مرة أخرى / Your session ended — sign in again", reg);
  try {
    if (!(await rateOk(env, "intel|m|" + (await keyHash(env, m.id)), 60, 3600))) return err(429, "rate_limited", "طلبات كثيرة، حاول بعد قليل / too many requests, try again later");
  } catch (e) { /* as above */ }
  const plan = effPlan(m), scopes = scopesOf(plan);
  if (!scopes.length) {
    if (m.plan && m.plan !== "visitor" && plan === "visitor") return err(403, "plan_expired", "انتهى اشتراكك — جدّد لتفتح المركز / Your plan has ended — renew to open the center", { register: REGISTER, plan_until: m.plan_until || "" });
    return err(403, "plan", "مركز المعلومات الصناعية لا تشمله باقتك الحالية / Your current plan does not include the intelligence center", reg);
  }

  const u = new URL(request.url), q = (k) => String(u.searchParams.get(k) || "").trim();
  const region = REGIONS.some((r) => r.key === q("region")) ? q("region") : "";
  const country = ISO2.test(q("country").toUpperCase()) ? q("country").toUpperCase() : "";
  const kind = KINDS.includes(q("kind")) ? q("kind") : "";
  const status = STATUSES.includes(q("status")) ? q("status") : "";
  const words = q("q").slice(0, 80).split(/\s+/).filter((w) => w.length >= 2).slice(0, 5);
  const page = Math.min(MAX_PAGE, Math.max(1, parseInt(q("page"), 10) || 1));
  const now = today(nowMs);

  const mine = countriesFor(plan), list = allowedCountries(plan, region, country);
  const regions = REGIONS.filter((r) => countriesIn(r.key).some((c) => mine.includes(c))).map((r) => ({ key: r.key, name_ar: r.name_ar, name_en: r.name_en, pilot: r.pilot }));
  const countries = mine.map((c) => ({ code: c, name_ar: (NAME.get(c) || {}).name_ar || "", name_en: (NAME.get(c) || {}).name_en || "" }));
  const base = { ok: true, plan, scopes, regions, countries, page, per: PER };
  const send = (body) => new Response(M === "HEAD" ? null : JSON.stringify(body), { status: 200, headers: HDR });
  if (!list.length) return send({ ...base, total: 0, items: [] });

  /* the codes come from our own country list and are checked as two capital letters, so they are safe inside the SQL; binding
     them would pass D1's limit of bound values for the world plan */
  const where = ["o.review = 'published'", "o.hidden = 0", "o.country IN (" + list.map((c) => "'" + c + "'").join(",") + ")"], args = [];
  if (kind) { where.push("o.kind = ?"); args.push(kind); }
  if (status === "awarded" || status === "cancelled") { where.push("d.outcome = ?"); args.push(status); }
  else if (status) {
    where.push("COALESCE(d.outcome, '') NOT IN ('awarded', 'cancelled')");
    if (status === "no_deadline") where.push("o.closing = ''");
    else if (status === "closed") { where.push("o.closing <> '' AND o.closing < ?"); args.push(now); }
    else if (status === "closing_soon") { where.push("o.closing >= ? AND o.closing <= ?"); args.push(now, addDays(now, SOON_DAYS)); }
    else { where.push("o.closing > ?"); args.push(addDays(now, SOON_DAYS)); }
  }
  for (const w of words) {
    where.push("(o.title_ar LIKE ? ESCAPE '\\' OR o.title_en LIKE ? ESCAPE '\\' OR o.entity_ar LIKE ? ESCAPE '\\' OR o.entity_en LIKE ? ESCAPE '\\' OR o.summary_ar LIKE ? ESCAPE '\\' OR o.summary_en LIKE ? ESCAPE '\\')");
    const like = "%" + w.replace(/[\\%_]/g, (c) => "\\" + c) + "%";
    args.push(like, like, like, like, like, like);
  }
  const from = " FROM intel_opps o LEFT JOIN intel_opp_detail d ON d.opp_id = o.id WHERE " + where.join(" AND ");
  try {
    const total = Number(await env.DB.prepare("SELECT COUNT(*) AS n" + from).bind(...args).first("n")) || 0;
    const rows = (await env.DB.prepare("SELECT o.*, d.opp_id AS d_opp_id, d.product_ar, d.product_en, d.specs_ar, d.specs_en, d.quantity, d.unit, d.city, d.delivery_ar, d.delivery_en, d.contact_name, d.contact_email, d.contact_phone, d.contact_checked, d.verify_state, d.verified_on, d.outcome, d.supply_level"
      + from + " ORDER BY CASE WHEN o.closing >= ? THEN 0 ELSE 1 END, o.closing ASC, o.published DESC, o.id LIMIT ? OFFSET ?").bind(...args, now, PER, (page - 1) * PER).all()).results || [];
    /* a second gate on every row, in case a filter above is ever wrong */
    const items = rows.filter((r) => canSee(plan, r.country)).map((r) => out(r, now));
    return send({ ...base, total, items });
  } catch (e) {
    console.error("intel opps", e && e.message);
    return err(503, "intel_off", "المركز غير متاح مؤقتاً / the center is temporarily unavailable");
  }
}
