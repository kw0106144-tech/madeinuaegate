/* «مركز معلومات الأعمال والمشتريات» — the Business & Procurement Intelligence Center (owner 2026-12-12, commands 1-3: «لا أريد مجرد
   صفحة تعرض Excel أو قائمة روابط. أريد نظاماً تفاعلياً حقيقياً»). It reads the platform's own D1 (schema/intel-center.sql and the
   intel_opps / intel_projects tables of the Industrial Intelligence Center): no second database, no second sign-in.

   Seven sections, each a GET under /api/intel/center/:
     buyers      the private buyers directory (Potential Buyer until the team verifies it; Verified Buyer after)
     rfqs        private RFQs and purchase requests: Active RFQ only while its closing date is ahead AND the team checked it with the
                 source; a closed or old one says Closed RFQ; one whose state was not proved is never shown
     projects    projects intelligence (Project Opportunity; the stage says whether a source confirms it)
     supply      supply opportunities of the projects: Potential Supply Requirement, named by the source or an estimate, never a
                 purchase request
     portals     the buyers' supplier-registration and procurement pages (Supplier Registration / Buyer Invitation Required: an
                 open registration form is not an RFQ)
     platforms   the procurement platforms the private buyers use, and which buyers of the directory use them
     connections a member's request to be introduced to a buyer or to offer for a supply need: it goes to the team, which decides;
                 nothing is ever sent to a buyer from here
   plus public (counts for visitors), me (the member's tier) and admin/* (the management's dashboard and decisions).

   Who sees what (the owner's five tiers, 2026-12-12 17:04, config/intel-center.json):
     visitor     → public only: what each section is and counts by country and sector
     registered  → every section's records (profile plan and above)
     qualified   → the details of RFQs and purchase requests, and connection requests (basic and above)
     contacts    → a buyer's published procurement e-mail and phone (premium and above)
     admin       → everything, with the source pages, the evidence, the records under review, and the decisions
   Never to a member: the page a record was collected from (team only, as in the Industrial Intelligence Center), the evidence quote,
   the ownership notes, the records under review, other members' requests. A contact is shown only when the company publishes it on
   its own site for procurement. A record from outside the six countries is never shown.
   On a staging copy (STAGING = "1") an admin may add ?as=<plan> to see the center as that plan sees it.
   Never logs an address, a token or a message. */
import { authMember, effPlan, bearer, isAdminEmail, PLANS } from "./auth.js";
import { ApiError, json, errOut, needDb, readJson, sameOrigin, line, rateOk, ipHash, keyHash, rid, now } from "./db.js";
import { sectorsOf, sectorName, SECTOR_KEYS } from "./taxonomy.js";
import { registeredMembers } from "./rfq-route.js";
import { contactIn, CONTACT_MSG } from "./contacts.js";
import { audit } from "./admin.js";
import CFG from "./intel-center-data.js";

export const PER = 25, MAX_PAGE = 60;
export const COUNTRIES = Object.freeze(CFG.countries.slice());
export const COUNTRY_NAME = Object.freeze({ EG: ["مصر", "Egypt"], SA: ["السعودية", "Saudi Arabia"], AE: ["الإمارات", "UAE"], QA: ["قطر", "Qatar"], OM: ["عُمان", "Oman"], KW: ["الكويت", "Kuwait"] });
export const BUYER_SECTORS = Object.freeze({ contracting: ["مقاولات", "Contracting"], manufacturing: ["صناعة", "Manufacturing"], real_estate: ["تطوير عقاري", "Real estate"],
  oil_energy: ["نفط وطاقة", "Oil & energy"], hospitality: ["ضيافة", "Hospitality"], project_mgmt: ["إدارة مشروعات", "Project management"], logistics: ["لوجستيات", "Logistics"],
  food_retail: ["أغذية وتجزئة", "Food & retail"], telecom_tech: ["اتصالات وتقنية", "Telecom & tech"], healthcare: ["رعاية صحية", "Healthcare"], other: ["أخرى", "Other"] });
export const STAGES = Object.freeze(["announced", "design", "tender", "awarded", "construction", "completed"]);
export const CONN_STATUS = Object.freeze(["new", "under_review", "approved_to_contact", "forwarded", "buyer_replied", "declined", "closed"]);
export const OUTREACH = Object.freeze(["not_contacted", "offer_ready", "contacted", "replied", "interested", "negotiating", "partner"]);
export const LABELS = Object.freeze({
  verified_buyer: ["مشترٍ موثّق", "Verified Buyer"], potential_buyer: ["مشترٍ محتمل", "Potential Buyer"],
  active_rfq: ["طلب أسعار مفتوح", "Active RFQ"], closed_rfq: ["طلب أسعار مغلق", "Closed RFQ"],
  project: ["فرصة مشروع", "Project Opportunity"], supply: ["احتياج توريد محتمل", "Potential Supply Requirement"],
  registration: ["تسجيل موردين", "Supplier Registration"], invitation: ["بدعوة من المشتري", "Buyer Invitation Required"],
  ownership_review: ["ملكية قيد المراجعة", "Ownership under review"],
});
const ID = /^[a-z0-9][a-z0-9._-]{1,99}$/i, DAY = /^\d{4}-\d\d-\d\d$/;
const today = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);
const s = (v) => (v == null ? "" : String(v));
const lab = (k) => ({ key: k, ar: LABELS[k][0], en: LABELS[k][1] });
const err = (st, c, m, x) => new ApiError(st, c, m, x);
const HDR = { "Cache-Control": "private, no-store", Vary: "Authorization", "X-Robots-Tag": "noindex, nofollow" };
const send = (body, status = 200) => json(status, body, HDR);

/* ---------- tiers ---------- */
export function tierOf(plan, admin = false) {
  const p = String(plan || "visitor");
  return { plan: p, admin: !!admin, registered: !!admin || CFG.registered.includes(p), qualified: !!admin || CFG.qualified.includes(p), contacts: !!admin || CFG.contacts.includes(p) };
}
const NEED = {
  registered: "هذا القسم للشركات والمصانع المسجلة في المنصة / This section is for companies and factories registered on the platform",
  qualified: "تفاصيل طلبات الشراء وطلبات التواصل للأعضاء المؤهلين (الباقة الأساسية فأعلى) / Purchase-request details and introductions are for qualified members (Basic and above)",
};
function must(t, level) { if (!t[level]) throw err(t.plan === "visitor" ? 401 : 403, level === "registered" && t.plan === "visitor" ? "unauthorized" : "plan", NEED[level], { register: "register.html#plans", tier: t }); }

/* who is asking: null for a visitor; the staging copy lets an admin look through another plan's eyes */
export async function viewer(request, env, url) {
  if (!bearer(request)) return { m: null, t: tierOf("visitor") };
  const m = await authMember(request, env);
  if (!m) return { m: null, t: tierOf("visitor") };
  const admin = isAdminEmail(env, m.email);
  const as = url && url.searchParams.get("as");
  if (admin && String(env.STAGING || "") === "1" && as && PLANS.includes(as)) return { m, t: { ...tierOf(as, false), preview: as } };
  return { m, t: tierOf(effPlan(m), admin) };
}

/* the sectors of the taxonomy a member's company works in (its products and activity), for «يناسب نشاطك» */
async function memberSectors(env, m) {
  if (!m) return [];
  try {
    const r = (await registeredMembers(env, Date.now(), " AND m.id = ?", [m.id], 1))[0];
    return r ? sectorsOf(r.words.join(" ")) : [];
  } catch (e) { return []; }
}
const overlap = (a, b) => a.filter((x) => b.includes(x));

/* ---------- SQL helpers ---------- */
function filters(u, cols) {
  const where = [], args = [], q = (k) => line(u.searchParams.get(k), 80);
  const country = q("country").toUpperCase();
  if (country) { if (!COUNTRIES.includes(country)) throw err(400, "bad_country", "دولة غير مدعومة / unsupported country"); where.push(cols.country + " = ?"); args.push(country); }
  else where.push(cols.country + " IN (" + COUNTRIES.map((c) => "'" + c + "'").join(",") + ")");
  if (cols.city && q("city")) { where.push(cols.city + " LIKE ? ESCAPE '\\'"); args.push(like(q("city"))); }
  for (const w of q("q").split(/\s+/).filter((x) => x.length >= 2).slice(0, 5)) {
    where.push("(" + cols.text.map((c) => c + " LIKE ? ESCAPE '\\'").join(" OR ") + ")");
    for (let i = 0; i < cols.text.length; i++) args.push(like(w));
  }
  const page = Math.min(MAX_PAGE, Math.max(1, parseInt(q("page"), 10) || 1));
  return { where, args, page, q };
}
const like = (w) => "%" + String(w).replace(/[\\%_]/g, (c) => "\\" + c) + "%";
async function paged(env, select, from, where, args, order, page) {
  const w = where.length ? " WHERE " + where.join(" AND ") : "";
  const total = Number(await env.DB.prepare("SELECT COUNT(*) AS n " + from + w).bind(...args).first("n")) || 0;
  const rows = (await env.DB.prepare("SELECT " + select + " " + from + w + " ORDER BY " + order + " LIMIT ? OFFSET ?").bind(...args, PER, (page - 1) * PER).all()).results || [];
  return { total, page, per: PER, rows };
}

/* ---------- what a member sees of each record ---------- */
const cname = (c) => ({ code: c, ar: (COUNTRY_NAME[c] || [""])[0], en: (COUNTRY_NAME[c] || ["", ""])[1] });
export function buyerOut(r, t, mine = []) {
  const sup = s(r.supply_sectors).split(",").filter(Boolean);
  const labels = [lab(r.buyer_status === "verified" ? "verified_buyer" : "potential_buyer")];
  if (r.registration_url || r.access_class === "SUPPLIER_REGISTRATION") labels.push(lab("registration"));
  if (r.access_class === "BUYER_INVITATION_REQUIRED") labels.push(lab("invitation"));
  if (r.ownership_review === "pending") labels.push(lab("ownership_review"));
  const o = {
    id: r.id, name_en: s(r.name_en), name_ar: s(r.name_ar), country: cname(r.country), city: s(r.city),
    sector: { key: s(r.sector), ar: (BUYER_SECTORS[r.sector] || ["", ""])[0], en: (BUYER_SECTORS[r.sector] || ["", s(r.sector)])[1] },
    buyer_type: s(r.buyer_type), activity: s(r.activity), website: s(r.website),
    products_bought: s(r.products_bought), products_basis: s(r.products_bought) ? "stated_by_company" : "",
    supply_sectors: sup.map((k) => ({ key: k, ar: sectorName(k, "ar"), en: sectorName(k, "en") })), supply_sectors_basis: "estimate",
    fits_you: mine.length ? overlap(sup, mine).length > 0 : null,
    status: r.buyer_status === "verified" ? "verified" : "potential", labels,
    access: { class: s(r.access_class), registration_url: s(r.registration_url), procurement_url: s(r.procurement_url), rfq_page_url: s(r.rfq_page_url),
      procurement_system: s(r.procurement_system), accepts_new_suppliers: s(r.accepts_new_suppliers), receives_quotes: s(r.receives_quotes), system_sends_rfqs: s(r.system_sends_rfqs) },
    ownership_under_review: r.ownership_review === "pending",
    group_note: s(r.group_note), collected_on: s(r.collected_on), verified_on: s(r.verified_on), verified_by_team: r.buyer_status === "verified",
  };
  if (t.contacts) o.contact = (r.procurement_email || r.procurement_phone) ? { email: s(r.procurement_email), phone: s(r.procurement_phone), note: s(r.contact_note), published_by_company: true } : null;
  else o.contact_locked = !!(r.procurement_email || r.procurement_phone);
  if (t.admin) Object.assign(o, { team: { source_url: s(r.source_url), evidence_quote: s(r.evidence_quote), contact_source_url: s(r.contact_source_url), ownership: s(r.ownership),
    ownership_list: s(r.ownership_list), ownership_note: s(r.ownership_note), ownership_evidence_url: s(r.ownership_evidence_url), same_as: s(r.same_as),
    priority_rank: Number(r.priority_rank) || 0, partnership_approach: s(r.partnership_approach), notes: s(r.notes), review: s(r.review), hidden: !!r.hidden,
    verified_by: s(r.verified_by), verified_at: s(r.verified_at) } });
  return o;
}
/* an RFQ's state: Active only while its closing date is ahead AND the team checked it; anything else that is shown is Closed */
export function rfqState(r, now = today()) {
  const closing = s(r.closing);
  if (r.outcome === "closed" || r.outcome === "awarded" || r.outcome === "cancelled") return "closed";
  if (DAY.test(closing) && closing < now) return "closed";
  if (DAY.test(closing) && r.verify_state === "verified") return "active";
  return "unproven";
}
export function rfqOut(r, t, now = today()) {
  const st = rfqState(r, now);
  const o = { id: r.id, title: s(r.title_en), buyer: s(r.entity_en), country: cname(r.country), state: st, label: lab(st === "active" ? "active_rfq" : "closed_rfq"),
    published: s(r.published), closing: s(r.closing), verified_on: s(r.verified_on), collected_on: s(r.created_at).slice(0, 10) };
  if (t.qualified) o.details = s(r.summary_en); else o.details_locked = true;
  if (t.admin) o.team = { source_url: s(r.source_url), review: s(r.review), verify_state: s(r.verify_state) };
  return o;
}
export function projectOut(r, t) {
  const o = { id: r.id, name: s(r.name_en), owner: s(r.owner_en), country: cname(r.country), city: s(r.city), type: s(r.project_type), label: lab("project"),
    stage: s(r.stage), stage_text: s(r.stage_text), stage_confirmed: s(r.stage_verified) === "opened", stage_date: s(r.stage_source_date),
    contractor: s(r.contractor_en), contractor_confirmed: s(r.contractor_documented) === "yes" && !!s(r.contractor_en),
    value: s(r.value_text), value_from_source: !!s(r.value_source_url), supply_needs: Number(r.n_supply) || 0, verified_on: s(r.verified_on) };
  if (t.admin) o.team = { stage_source_url: s(r.stage_source_url), contractor_source_url: s(r.contractor_source_url), value_source_url: s(r.value_source_url), owner_flag: s(r.owner_flag),
    owner_ownership: s(r.owner_ownership), notes: s(r.notes), review: s(r.review) };
  return o;
}
export function supplyOut(r, t, mine = []) {
  const sec = s(r.sectors).split(",").filter(Boolean), named = r.basis === "source";
  const o = { id: r.id, item: s(r.title_en), category: s(r.specs_en), project_id: s(r.derived_from), project: s(r.p_name), owner: s(r.entity_en), country: cname(r.country),
    label: lab("supply"), certainty: named ? "named_by_source" : "estimate", purchase_request: false,
    sectors: sec.map((k) => ({ key: k, ar: sectorName(k, "ar"), en: sectorName(k, "en") })), fits_you: mine.length ? overlap(sec, mine).length > 0 : null,
    note: s(r.summary_en), verified_on: s(r.verified_on) };
  if (t.admin) o.team = { source_url: s(r.source_url), review: s(r.review) };
  return o;
}

/* ---------- the sections ---------- */
const BUYER_TEXT = ["b.name_en", "b.name_ar", "b.activity", "b.products_bought", "b.city"];
async function buyers(env, u, t, mine) {
  const f = filters(u, { country: "b.country", city: "b.city", text: BUYER_TEXT });
  if (!t.admin) f.where.push("b.review = 'published'", "b.hidden = 0");
  const sector = f.q("sector"), type = f.q("type"), status = f.q("status"), product = f.q("product"), supply = f.q("supply"), access = f.q("access");
  if (sector) { f.where.push("b.sector = ?"); f.args.push(sector); }
  if (type) { f.where.push("b.buyer_type = ?"); f.args.push(type); }
  if (status === "verified" || status === "potential") { f.where.push("b.buyer_status = ?"); f.args.push(status); }
  if (product) { f.where.push("(b.products_bought LIKE ? ESCAPE '\\' OR b.activity LIKE ? ESCAPE '\\')"); f.args.push(like(product), like(product)); }
  if (SECTOR_KEYS.includes(supply)) { f.where.push("(',' || b.supply_sectors || ',') LIKE ?"); f.args.push("%," + supply + ",%"); }
  if (access === "registration") f.where.push("(b.registration_url <> '' OR b.access_class = 'SUPPLIER_REGISTRATION')");
  else if (access === "contact") f.where.push("(b.procurement_email <> '' OR b.procurement_phone <> '')");
  if (u.searchParams.get("fits") === "1" && mine.length) { f.where.push("(" + mine.map(() => "(',' || b.supply_sectors || ',') LIKE ?").join(" OR ") + ")"); for (const k of mine) f.args.push("%," + k + ",%"); }
  if (t.admin && f.q("review")) { f.where.push("b.review = ?"); f.args.push(f.q("review")); }
  if (t.admin && f.q("top50") === "1") f.where.push("b.priority_rank > 0");
  const r = await paged(env, "b.*", "FROM intel_buyers b", f.where, f.args, "CASE WHEN b.buyer_status = 'verified' THEN 0 ELSE 1 END, CASE WHEN b.priority_rank > 0 THEN b.priority_rank ELSE 999 END, b.name_en", f.page);
  return { total: r.total, page: r.page, per: r.per, items: r.rows.map((x) => buyerOut(x, t, mine)) };
}
async function buyerOne(env, id, t, mine) {
  const b = await env.DB.prepare("SELECT * FROM intel_buyers WHERE id = ?" + (t.admin ? "" : " AND review = 'published' AND hidden = 0")).bind(id).first();
  if (!b || !COUNTRIES.includes(b.country)) throw err(404, "not_found", "غير موجود / not found");
  const first = s(b.name_en).split(/[\s(]+/).filter((w) => w.length >= 3).slice(0, 2).join(" ");
  const projects = first ? ((await env.DB.prepare("SELECT p.*, d.city, d.project_type, d.stage_text, d.stage_verified, d.stage_source_date, d.contractor_documented, d.value_text, d.value_source_url, d.verified_on, (SELECT COUNT(*) FROM intel_opps o WHERE o.derived_from = p.id AND o.kind = 'supply' AND o.review = 'published') AS n_supply FROM intel_projects p LEFT JOIN intel_project_detail d ON d.project_id = p.id WHERE p.dedup_key LIKE 'center|%' AND p.review = 'published' AND p.hidden = 0 AND (p.owner_en LIKE ? ESCAPE '\\' OR p.contractor_en LIKE ? ESCAPE '\\') ORDER BY p.name_en LIMIT 20").bind(like(first), like(first)).all()).results || []) : [];
  const platforms = (await env.DB.prepare("SELECT p.id, p.name, p.url FROM intel_platform_users u JOIN intel_platforms p ON p.id = u.platform_id WHERE u.buyer_id = ? AND p.review = 'published' AND p.hidden = 0").bind(id).all()).results || [];
  const o = { ...buyerOut(b, t, mine), projects: projects.map((p) => projectOut(p, t)), platforms };
  if (t.admin) {
    o.team.history = ((await env.DB.prepare("SELECT action, actor, before_json, after_json, created_at FROM intel_record_history WHERE record_type = 'buyer' AND record_id = ? ORDER BY id DESC LIMIT 50").bind(id).all()).results) || [];
    o.team.outreach = await env.DB.prepare("SELECT * FROM intel_outreach WHERE buyer_id = ?").bind(id).first() || { status: "not_contacted" };
    o.team.matches = await matchFactories(env, s(b.supply_sectors).split(",").filter(Boolean));
  }
  return o;
}
const OPP_SEL = "o.*, d.verify_state, d.verified_on, d.outcome, d.supply_level, d.specs_en";
async function rfqs(env, u, t) {
  const f = filters(u, { country: "o.country", text: ["o.title_en", "o.entity_en", "o.summary_en"] });
  f.where.unshift("o.kind = 'private-rfq'", "o.dedup_key LIKE 'center|%'");
  if (!t.admin) f.where.push("o.review = 'published'", "o.hidden = 0");
  const now = today(), st = f.q("status");
  /* the SQL can only narrow by date; rfqState below decides, and a member never gets an unproven one */
  if (st === "active") { f.where.push("o.closing >= ? AND COALESCE(d.outcome, '') = '' AND d.verify_state = 'verified'"); f.args.push(now); }
  else if (st === "closed") { f.where.push("(COALESCE(d.outcome, '') <> '' OR (o.closing <> '' AND o.closing < ?))"); f.args.push(now); }
  const r = await paged(env, OPP_SEL, "FROM intel_opps o LEFT JOIN intel_opp_detail d ON d.opp_id = o.id", f.where, f.args, "o.closing DESC, o.id", f.page);
  const items = r.rows.filter((x) => t.admin || rfqState(x, now) !== "unproven").map((x) => rfqOut(x, t, now));
  return { total: r.total, page: r.page, per: r.per, active: items.filter((x) => x.state === "active").length, items };
}
const PRJ_SEL = "p.*, d.city, d.project_type, d.owner_ownership, d.owner_flag, d.stage_text, d.stage_source_url, d.stage_source_date, d.stage_verified, d.contractor_documented, d.contractor_source_url, d.value_text, d.value_source_url, d.verified_on, d.notes, (SELECT COUNT(*) FROM intel_opps o WHERE o.derived_from = p.id AND o.kind = 'supply' AND o.review = 'published' AND o.hidden = 0) AS n_supply";
async function projects(env, u, t) {
  const f = filters(u, { country: "p.country", city: "d.city", text: ["p.name_en", "p.owner_en", "p.contractor_en", "d.project_type", "d.city"] });
  f.where.unshift("p.dedup_key LIKE 'center|%'");
  if (!t.admin) f.where.push("p.review = 'published'", "p.hidden = 0");
  if (STAGES.includes(f.q("stage"))) { f.where.push("p.stage = ?"); f.args.push(f.q("stage")); }
  if (f.q("type")) { f.where.push("d.project_type LIKE ? ESCAPE '\\'"); f.args.push(like(f.q("type"))); }
  const r = await paged(env, PRJ_SEL, "FROM intel_projects p LEFT JOIN intel_project_detail d ON d.project_id = p.id", f.where, f.args, "CASE p.stage WHEN 'construction' THEN 0 WHEN 'awarded' THEN 1 WHEN 'tender' THEN 2 WHEN 'design' THEN 3 WHEN 'announced' THEN 4 ELSE 5 END, p.name_en", f.page);
  return { total: r.total, page: r.page, per: r.per, items: r.rows.map((x) => projectOut(x, t)) };
}
async function projectOne(env, id, t, mine) {
  const p = await env.DB.prepare("SELECT " + PRJ_SEL + " FROM intel_projects p LEFT JOIN intel_project_detail d ON d.project_id = p.id WHERE p.id = ? AND p.dedup_key LIKE 'center|%'" + (t.admin ? "" : " AND p.review = 'published' AND p.hidden = 0")).bind(id).first();
  if (!p || !COUNTRIES.includes(p.country)) throw err(404, "not_found", "غير موجود / not found");
  const sup = (await env.DB.prepare("SELECT " + OPP_SEL + ", '' AS p_name FROM intel_opps o LEFT JOIN intel_opp_detail d ON d.opp_id = o.id WHERE o.kind = 'supply' AND o.derived_from = ?" + (t.admin ? "" : " AND o.review = 'published' AND o.hidden = 0") + " ORDER BY o.basis DESC, o.title_en").bind(id).all()).results || [];
  return { ...projectOut(p, t), supply: sup.map((x) => supplyOut({ ...x, p_name: p.name_en }, t, mine)) };
}
async function supply(env, u, t, mine) {
  const f = filters(u, { country: "o.country", text: ["o.title_en", "o.entity_en", "p.name_en", "d.specs_en"] });
  f.where.unshift("o.kind = 'supply'", "o.dedup_key LIKE 'center|%'");
  if (!t.admin) f.where.push("o.review = 'published'", "o.hidden = 0");
  const sec = f.q("sector"), basis = f.q("basis");
  if (SECTOR_KEYS.includes(sec)) { f.where.push("(',' || o.sectors || ',') LIKE ?"); f.args.push("%," + sec + ",%"); }
  if (basis === "named") f.where.push("o.basis = 'source'"); else if (basis === "estimate") f.where.push("o.basis <> 'source'");
  if (f.q("category")) { f.where.push("d.specs_en = ?"); f.args.push(f.q("category")); }
  if (f.q("project")) { f.where.push("o.derived_from = ?"); f.args.push(f.q("project")); }
  if (u.searchParams.get("fits") === "1" && mine.length) { f.where.push("(" + mine.map(() => "(',' || o.sectors || ',') LIKE ?").join(" OR ") + ")"); for (const k of mine) f.args.push("%," + k + ",%"); }
  const r = await paged(env, OPP_SEL + ", p.name_en AS p_name", "FROM intel_opps o LEFT JOIN intel_opp_detail d ON d.opp_id = o.id LEFT JOIN intel_projects p ON p.id = o.derived_from", f.where, f.args, "CASE WHEN o.basis = 'source' THEN 0 ELSE 1 END, p.name_en, o.title_en", f.page);
  return { total: r.total, page: r.page, per: r.per, items: r.rows.map((x) => supplyOut(x, t, mine)) };
}
async function portals(env, u, t) {
  const f = filters(u, { country: "b.country", city: "b.city", text: BUYER_TEXT.concat(["b.procurement_system"]) });
  f.where.push("(b.registration_url <> '' OR b.procurement_url <> '' OR b.rfq_page_url <> '')");
  if (!t.admin) f.where.push("b.review = 'published'", "b.hidden = 0");
  if (f.q("sector")) { f.where.push("b.sector = ?"); f.args.push(f.q("sector")); }
  const r = await paged(env, "b.*", "FROM intel_buyers b", f.where, f.args, "b.country, b.name_en", f.page);
  return { total: r.total, page: r.page, per: r.per, note_ar: "صفحة تسجيل الموردين ليست طلب شراء: التسجيل يضعك في قائمة الموردين، والطلبات يرسلها المشتري لاحقاً لمن يختاره.",
    note_en: "A supplier-registration page is not an RFQ: registering puts you on the buyer's supplier list; the buyer sends requests later to the suppliers it chooses.",
    items: r.rows.map((x) => { const b = buyerOut(x, t); return { id: b.id, name_en: b.name_en, country: b.country, city: b.city, sector: b.sector, labels: b.labels.filter((l) => l.key !== "potential_buyer" && l.key !== "verified_buyer"), access: b.access, verified_on: b.verified_on, ...(t.admin ? { team: b.team } : {}) }; }) };
}
async function platforms(env, u, t) {
  const rows = (await env.DB.prepare("SELECT * FROM intel_platforms" + (t.admin ? "" : " WHERE review = 'published' AND hidden = 0") + " ORDER BY name").all()).results || [];
  const users = (await env.DB.prepare("SELECT u.platform_id, u.company, u.country, u.buyer_id, b.review AS b_review, b.hidden AS b_hidden FROM intel_platform_users u LEFT JOIN intel_buyers b ON b.id = u.buyer_id ORDER BY u.company").all()).results || [];
  const want = line(u.searchParams.get("country"), 2).toUpperCase();
  const items = rows.filter((p) => !want || s(p.countries).toUpperCase().includes(want)).map((p) => {
    const us = users.filter((x) => x.platform_id === p.id).map((x) => ({ company: x.company, country: x.country,
      buyer_id: x.buyer_id && (t.admin || (x.b_review === "published" && !x.b_hidden)) ? x.buyer_id : "" }));
    const o = { id: p.id, name: s(p.name), url: s(p.url), countries: s(p.countries), request_types: s(p.request_types), real_rfqs: s(p.real_rfqs), registration: s(p.registration),
      registration_url: s(p.registration_url), access_conditions: s(p.access_conditions), fee: s(p.fee), integration: s(p.integration), verified_on: s(p.verified_on), users: us };
    if (t.admin) o.team = { terms_on_reuse: s(p.terms_on_reuse), notes: s(p.notes), review: s(p.review) };
    return o;
  });
  return { total: items.length, items };
}

/* ---------- public counts (no sign-in) ---------- */
export async function publicView(env) {
  const one = async (sql) => Number(await env.DB.prepare(sql).first("n")) || 0;
  const IN = " IN (" + COUNTRIES.map((c) => "'" + c + "'").join(",") + ")";
  const byC = ((await env.DB.prepare("SELECT country AS c, COUNT(*) AS n FROM intel_buyers WHERE review = 'published' AND hidden = 0 AND country" + IN + " GROUP BY country").all()).results || []);
  const byS = ((await env.DB.prepare("SELECT sector AS k, COUNT(*) AS n FROM intel_buyers WHERE review = 'published' AND hidden = 0 AND country" + IN + " GROUP BY sector ORDER BY n DESC").all()).results || []);
  const now = today();
  return {
    ok: true, updated: s(await env.DB.prepare("SELECT MAX(created_at) AS t FROM intel_record_history").first("t")).slice(0, 10),
    counts: {
      buyers: await one("SELECT COUNT(*) AS n FROM intel_buyers WHERE review = 'published' AND hidden = 0 AND country" + IN),
      verified_buyers: await one("SELECT COUNT(*) AS n FROM intel_buyers WHERE review = 'published' AND hidden = 0 AND buyer_status = 'verified' AND country" + IN),
      active_rfqs: Number(await env.DB.prepare("SELECT COUNT(*) AS n FROM intel_opps o LEFT JOIN intel_opp_detail d ON d.opp_id = o.id WHERE o.kind = 'private-rfq' AND o.dedup_key LIKE 'center|%' AND o.review = 'published' AND o.hidden = 0 AND o.closing >= ? AND COALESCE(d.outcome, '') = '' AND d.verify_state = 'verified'").bind(now).first("n")) || 0,
      projects: await one("SELECT COUNT(*) AS n FROM intel_projects WHERE dedup_key LIKE 'center|%' AND review = 'published' AND hidden = 0 AND country" + IN),
      supply_needs: await one("SELECT COUNT(*) AS n FROM intel_opps WHERE kind = 'supply' AND dedup_key LIKE 'center|%' AND review = 'published' AND hidden = 0 AND country" + IN),
      portals: await one("SELECT COUNT(*) AS n FROM intel_buyers WHERE review = 'published' AND hidden = 0 AND (registration_url <> '' OR procurement_url <> '' OR rfq_page_url <> '') AND country" + IN),
      platforms: await one("SELECT COUNT(*) AS n FROM intel_platforms WHERE review = 'published' AND hidden = 0"),
    },
    by_country: COUNTRIES.map((c) => ({ ...cname(c), buyers: Number((byC.find((x) => x.c === c) || {}).n) || 0 })),
    by_sector: byS.map((x) => ({ key: x.k, ar: (BUYER_SECTORS[x.k] || ["", ""])[0], en: (BUYER_SECTORS[x.k] || ["", x.k])[1], buyers: Number(x.n) || 0 })),
    labels: Object.keys(LABELS).map(lab), register: "register.html#plans",
  };
}

/* ---------- matching factories (the team's view): registered members whose activity falls in the sectors ---------- */
export async function matchFactories(env, sectors, limit = 30) {
  if (!sectors.length) return [];
  let ms = []; try { ms = await registeredMembers(env); } catch (e) { return []; }
  return ms.map((m) => { const mk = sectorsOf(m.words.join(" ")); const hit = overlap(sectors, mk); return { member_id: m.id, company: m.company || m.name, email: m.email, plan: m.plan, sectors: hit, score: hit.length }; })
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score || String(a.company).localeCompare(String(b.company))).slice(0, limit);
}

/* ---------- connections (a member asks; the team decides; nothing is sent to a buyer from here) ---------- */
export const CONN = Object.freeze({ perDay: 10, message: 1000, products: 300 });
async function connect(env, m, t, b, ih) {
  must(t, "qualified");
  if (t.preview) throw err(403, "preview", "معاينة فقط: لا تُحفظ طلبات في وضع المعاينة / preview only: nothing is saved in preview mode");
  const kind = b && b.kind === "offer" ? "offer" : b && b.kind === "intro" ? "intro" : "";
  if (!kind) throw err(400, "bad_kind", "نوع الطلب: تعريف بمشترٍ أو عرض لاحتياج / kind: intro or offer");
  const buyer = line(b.buyer_id, 100), opp = line(b.opp_id, 100), project = line(b.project_id, 100);
  if (kind === "intro" && !ID.test(buyer)) throw err(400, "bad_buyer", "اختر المشتري / choose the buyer");
  if (kind === "offer" && !ID.test(opp)) throw err(400, "bad_opp", "اختر الاحتياج / choose the supply need");
  if (buyer && !(await env.DB.prepare("SELECT 1 AS x FROM intel_buyers WHERE id = ? AND review = 'published' AND hidden = 0").bind(buyer).first("x"))) throw err(404, "not_found", "المشتري غير موجود / buyer not found");
  if (opp && !(await env.DB.prepare("SELECT 1 AS x FROM intel_opps WHERE id = ? AND kind = 'supply' AND review = 'published' AND hidden = 0").bind(opp).first("x"))) throw err(404, "not_found", "الاحتياج غير موجود / supply need not found");
  const msg = line(b.message, CONN.message), products = line(b.products, CONN.products);
  if (contactIn(msg) || contactIn(products)) throw err(400, "contact_in_text", CONTACT_MSG.ar + " / " + CONTACT_MSG.en);
  if (!(await rateOk(env, "icc|" + (await keyHash(env, m.id)), CONN.perDay, 86400))) throw err(429, "rate_limited", "وصلت للحد اليومي للطلبات / daily limit reached");
  const dup = await env.DB.prepare("SELECT id FROM intel_connections WHERE member_id = ? AND kind = ? AND buyer_id = ? AND opp_id = ? AND status IN ('new', 'under_review', 'approved_to_contact', 'forwarded')").bind(m.id, kind, buyer, opp).first("id");
  if (dup) return { ok: true, id: dup, duplicate: true };
  const id = "ic" + rid(14), t0 = now();
  await env.DB.prepare("INSERT INTO intel_connections (id, member_id, kind, buyer_id, opp_id, project_id, products, message, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?)")
    .bind(id, m.id, kind, buyer, opp, project, products, msg, t0, t0).run();
  await history(env, "connection", id, "created", "member:" + m.id, null, { kind, buyer_id: buyer, opp_id: opp });
  return { ok: true, id, status: "new" };
}
async function myConnections(env, m) {
  const rows = (await env.DB.prepare("SELECT c.id, c.kind, c.buyer_id, c.opp_id, c.project_id, c.products, c.status, c.created_at, c.updated_at, b.name_en AS buyer, o.title_en AS need FROM intel_connections c LEFT JOIN intel_buyers b ON b.id = c.buyer_id LEFT JOIN intel_opps o ON o.id = c.opp_id WHERE c.member_id = ? ORDER BY c.created_at DESC LIMIT 100").bind(m.id).all()).results || [];
  return { ok: true, items: rows };
}

/* ---------- history ---------- */
async function history(env, type, id, action, actor, before, after) {
  await env.DB.prepare("INSERT INTO intel_record_history (record_type, record_id, action, actor, before_json, after_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(type, id, action, actor, before ? JSON.stringify(before).slice(0, 4000) : "", after ? JSON.stringify(after).slice(0, 4000) : "", now()).run();
}

/* ---------- the management ---------- */
export async function dashboard(env, nowIso = now()) {
  const d = nowIso.slice(0, 10), q = async (sql, ...a) => ((await env.DB.prepare(sql).bind(...a).all()).results || []);
  const n = async (sql, ...a) => Number(await env.DB.prepare(sql).bind(...a).first("n")) || 0;
  const rq = "FROM intel_opps o LEFT JOIN intel_opp_detail d ON d.opp_id = o.id WHERE o.kind = 'private-rfq' AND o.dedup_key LIKE 'center|%' AND o.hidden = 0";
  return {
    ok: true,
    totals: {
      buyers: await n("SELECT COUNT(*) AS n FROM intel_buyers WHERE hidden = 0"),
      buyers_published: await n("SELECT COUNT(*) AS n FROM intel_buyers WHERE hidden = 0 AND review = 'published'"),
      verified_buyers: await n("SELECT COUNT(*) AS n FROM intel_buyers WHERE hidden = 0 AND buyer_status = 'verified'"),
      potential_buyers: await n("SELECT COUNT(*) AS n FROM intel_buyers WHERE hidden = 0 AND buyer_status <> 'verified'"),
      open_rfqs: await n("SELECT COUNT(*) AS n " + rq + " AND o.review = 'published' AND o.closing >= ? AND COALESCE(d.outcome, '') = '' AND d.verify_state = 'verified'", d),
      closed_rfqs: await n("SELECT COUNT(*) AS n " + rq + " AND o.review = 'published' AND (COALESCE(d.outcome, '') <> '' OR (o.closing <> '' AND o.closing < ?))", d),
      rfqs_unproven: await n("SELECT COUNT(*) AS n " + rq + " AND o.review = 'pending'"),
      active_projects: await n("SELECT COUNT(*) AS n FROM intel_projects WHERE dedup_key LIKE 'center|%' AND hidden = 0 AND review = 'published' AND stage IN ('design', 'tender', 'awarded', 'construction')"),
      projects: await n("SELECT COUNT(*) AS n FROM intel_projects WHERE dedup_key LIKE 'center|%' AND hidden = 0"),
      supply_named: await n("SELECT COUNT(*) AS n FROM intel_opps WHERE kind = 'supply' AND dedup_key LIKE 'center|%' AND hidden = 0 AND basis = 'source'"),
      supply_estimated: await n("SELECT COUNT(*) AS n FROM intel_opps WHERE kind = 'supply' AND dedup_key LIKE 'center|%' AND hidden = 0 AND basis <> 'source'"),
      platforms: await n("SELECT COUNT(*) AS n FROM intel_platforms WHERE hidden = 0"),
      connections_new: await n("SELECT COUNT(*) AS n FROM intel_connections WHERE status IN ('new', 'under_review')"),
    },
    by_country: await q("SELECT country, COUNT(*) AS buyers, SUM(buyer_status = 'verified') AS verified, SUM(review = 'pending') AS under_review FROM intel_buyers WHERE hidden = 0 GROUP BY country ORDER BY buyers DESC"),
    by_sector: await q("SELECT sector, COUNT(*) AS buyers, SUM(review = 'published') AS published FROM intel_buyers WHERE hidden = 0 GROUP BY sector ORDER BY buyers DESC"),
    sources: await q("SELECT record_type, actor, COUNT(*) AS records, MAX(created_at) AS last_update FROM intel_record_history WHERE action IN ('imported', 'review', 'buyer_status', 'ownership') GROUP BY record_type, actor ORDER BY last_update DESC LIMIT 40"),
    needs_review: {
      buyers_ownership: await n("SELECT COUNT(*) AS n FROM intel_buyers WHERE hidden = 0 AND (review = 'pending' OR ownership_review = 'pending')"),
      rfqs: await n("SELECT COUNT(*) AS n FROM intel_opps WHERE kind = 'private-rfq' AND dedup_key LIKE 'center|%' AND hidden = 0 AND review = 'pending'"),
      projects: await n("SELECT COUNT(*) AS n FROM intel_projects WHERE dedup_key LIKE 'center|%' AND hidden = 0 AND review = 'pending'"),
      supply: await n("SELECT COUNT(*) AS n FROM intel_opps WHERE kind = 'supply' AND dedup_key LIKE 'center|%' AND hidden = 0 AND review = 'pending'"),
      connections: await n("SELECT COUNT(*) AS n FROM intel_connections WHERE status = 'new'"),
    },
    outreach: await q("SELECT status, COUNT(*) AS n FROM intel_outreach GROUP BY status"),
  };
}
const TABLE = { buyer: "intel_buyers", rfq: "intel_opps", supply: "intel_opps", project: "intel_projects", platform: "intel_platforms" };
/* a decision on one record: publish / refuse / hide / unhide; for a buyer also verify / unverify and the ownership decision */
export async function decide(env, actor, type, id, b) {
  const tb = TABLE[type]; if (!tb || !ID.test(id)) throw err(400, "bad_target", "سجل غير صحيح / bad record");
  const before = await env.DB.prepare("SELECT * FROM " + tb + " WHERE id = ?").bind(id).first();
  if (!before) throw err(404, "not_found", "غير موجود / not found");
  const act = line(b && b.action, 30), note = line(b && b.note, 500), t0 = now();
  let set = "", args = [], action = act;
  if (act === "publish" || act === "refuse") {
    if (type === "buyer" && act === "publish" && before.ownership_list !== "private") throw err(409, "ownership_first", "قرار الملكية أولاً: هذه الشركة في قائمة مراجعة الملكية / decide the ownership first: this company is on the ownership-review list");
    if (type === "rfq" && act === "publish") {
      const d = await env.DB.prepare("SELECT verify_state, outcome FROM intel_opp_detail WHERE opp_id = ?").bind(id).first() || {};
      if (rfqState({ ...before, ...d }, t0.slice(0, 10)) === "unproven") throw err(409, "unproven", "لا يُنشر طلب لم تثبت حالته: سجّل أنه مفتوح وتم التحقق منه، أو أنه مغلق / a request whose state is not proved is not published: record it as checked-open or closed first");
    }
    set = "review = ?"; args = [act === "publish" ? "published" : "refused"]; action = "review";
  } else if (act === "hide" || act === "unhide") { set = "hidden = ?"; args = [act === "hide" ? 1 : 0]; action = "hidden"; }
  else if (type === "buyer" && (act === "verify" || act === "unverify")) {
    if (act === "verify" && !note) throw err(400, "note_needed", "اكتب كيف تم التحقق (مثلاً: تواصل رسمي، صفحة المشتريات) / say how it was verified");
    set = "buyer_status = ?, verified_by = ?, verified_at = ?"; args = act === "verify" ? ["verified", actor, t0] : ["potential", "", ""]; action = "buyer_status";
  } else if (type === "buyer" && (act === "ownership_private" || act === "ownership_state")) {
    if (!note) throw err(400, "note_needed", "اكتب قرار الإدارة وسببه / write the management's decision and why");
    set = act === "ownership_private" ? "ownership_list = 'private', ownership_review = 'clear', ownership_note = ?" : "ownership_list = 'state_review', ownership_review = 'clear', review = 'pending', ownership_note = ?";
    args = [note]; action = "ownership";
  } else if ((type === "rfq") && (act === "mark_closed" || act === "mark_checked_open")) {
    await env.DB.prepare(act === "mark_closed" ? "UPDATE intel_opp_detail SET outcome = 'closed', verify_state = 'verified', verified_on = ?, updated_at = ? WHERE opp_id = ?" : "UPDATE intel_opp_detail SET verify_state = 'verified', verified_on = ?, updated_at = ? WHERE opp_id = ?").bind(t0.slice(0, 10), t0, id).run();
    await history(env, type, id, "verify", actor, null, { action: act, note });
    return { before: { id }, after: { id, action: act } };
  } else throw err(400, "bad_action", "إجراء غير معروف / unknown action");
  await env.DB.prepare("UPDATE " + tb + " SET " + set + ", updated_at = ? WHERE id = ?").bind(...args, t0, id).run();
  const after = await env.DB.prepare("SELECT * FROM " + tb + " WHERE id = ?").bind(id).first();
  const pick = (r) => ({ review: r.review, hidden: r.hidden, buyer_status: r.buyer_status, ownership_list: r.ownership_list, ownership_review: r.ownership_review });
  await history(env, type, id, action, actor, pick(before), { ...pick(after), note });
  return { before: pick(before), after: { id, ...pick(after) } };
}
async function adminConnections(env) {
  const rows = (await env.DB.prepare("SELECT c.*, m.email, m.company, b.name_en AS buyer, o.title_en AS need FROM intel_connections c LEFT JOIN members m ON m.id = c.member_id LEFT JOIN intel_buyers b ON b.id = c.buyer_id LEFT JOIN intel_opps o ON o.id = c.opp_id ORDER BY c.created_at DESC LIMIT 300").all()).results || [];
  return { ok: true, statuses: CONN_STATUS, items: rows };
}
async function setConnection(env, actor, id, b) {
  const st = line(b && b.status, 30); if (!CONN_STATUS.includes(st)) throw err(400, "bad_status", "حالة غير معروفة / unknown status");
  const before = await env.DB.prepare("SELECT status, team_note FROM intel_connections WHERE id = ?").bind(id).first();
  if (!before) throw err(404, "not_found", "غير موجود / not found");
  const note = line(b.note, 500) || before.team_note;
  await env.DB.prepare("UPDATE intel_connections SET status = ?, team_note = ?, handled_by = ?, updated_at = ? WHERE id = ?").bind(st, note, actor, now(), id).run();
  await history(env, "connection", id, "status", actor, before, { status: st, team_note: note });
  return { before, after: { id, status: st, team_note: note } };
}
async function outreachList(env, u) {
  const top = u.searchParams.get("top50") === "1";
  const rows = (await env.DB.prepare("SELECT b.id, b.name_en, b.country, b.sector, b.website, b.procurement_email, b.procurement_phone, b.registration_url, b.procurement_url, b.priority_rank, b.partnership_approach, b.ownership_list, b.ownership_review, COALESCE(o.status, 'not_contacted') AS status, o.channel, o.next_step, o.follow_up_on, o.note, o.updated_by, o.updated_at FROM intel_buyers b LEFT JOIN intel_outreach o ON o.buyer_id = b.id WHERE b.hidden = 0" + (top ? " AND b.priority_rank > 0" : "") + " ORDER BY CASE WHEN b.priority_rank > 0 THEN b.priority_rank ELSE 999 END, b.name_en LIMIT 500").all()).results || [];
  return { ok: true, statuses: OUTREACH, sends_email: false, items: rows };
}
async function setOutreach(env, actor, id, b) {
  const st = line(b && b.status, 30); if (!OUTREACH.includes(st)) throw err(400, "bad_status", "حالة غير معروفة / unknown status");
  if (!(await env.DB.prepare("SELECT 1 AS x FROM intel_buyers WHERE id = ?").bind(id).first("x"))) throw err(404, "not_found", "غير موجود / not found");
  const fu = line(b.follow_up_on, 10); if (fu && !DAY.test(fu)) throw err(400, "bad_date", "تاريخ المتابعة YYYY-MM-DD / follow-up date YYYY-MM-DD");
  const before = await env.DB.prepare("SELECT * FROM intel_outreach WHERE buyer_id = ?").bind(id).first();
  const row = { status: st, channel: line(b.channel, 40), next_step: line(b.next_step, 300), follow_up_on: fu, note: line(b.note, 500) };
  await env.DB.prepare("INSERT INTO intel_outreach (buyer_id, status, channel, next_step, follow_up_on, note, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(buyer_id) DO UPDATE SET status = excluded.status, channel = excluded.channel, next_step = excluded.next_step, follow_up_on = excluded.follow_up_on, note = excluded.note, updated_by = excluded.updated_by, updated_at = excluded.updated_at")
    .bind(id, row.status, row.channel, row.next_step, row.follow_up_on, row.note, actor, now()).run();
  await history(env, "buyer", id, "outreach", actor, before, row);
  return { before, after: { buyer_id: id, ...row } };
}

/* ---------- the router: /api/intel/center/* ---------- */
export async function handleIntelCenter(request, env) {
  env = env || {};
  const url = new URL(request.url), p = url.pathname.replace(/^\/api\/intel\/center/, "").replace(/\/+$/, "") || "/", M = request.method;
  try {
    needDb(env);
    if (M !== "GET" && M !== "POST") throw err(405, "method", "GET / POST only");
    if (p === "/public") {
      if (!(await rateOk(env, "icp|" + (await ipHash(request, env)), 300, 3600))) throw err(429, "rate_limited", "طلبات كثيرة، حاول بعد قليل / too many requests, try again later");
      return send(await publicView(env));
    }
    if (!String(env.AUTH_SECRET || "").trim()) throw err(503, "auth_off", "الدخول غير مفعّل بعد / sign-in is not switched on yet");
    const { m, t } = await viewer(request, env, url);
    if (!(await rateOk(env, "ic|" + (m ? "m|" + (await keyHash(env, m.id)) : "ip|" + (await ipHash(request, env))), t.admin ? 1500 : 240, 3600))) throw err(429, "rate_limited", "طلبات كثيرة، حاول بعد قليل / too many requests, try again later");
    if (p.startsWith("/admin")) {
      if (!m || !t.admin) throw err(m ? 403 : 401, m ? "not_admin" : "unauthorized", "لإدارة المنصة فقط / for the platform's management only");
      const actor = String(m.email).toLowerCase(), ih = await ipHash(request, env), a = p.slice(6) || "/";
      if (M === "GET") {
        if (a === "/" || a === "/dashboard") return send(await dashboard(env));
        if (a === "/connections") return send(await adminConnections(env));
        if (a === "/outreach") return send(await outreachList(env, url));
        if (a === "/matches") { const sec = line(url.searchParams.get("sectors"), 300).split(",").filter((k) => SECTOR_KEYS.includes(k)); return send({ ok: true, items: await matchFactories(env, sec) }); }
        throw err(404, "not_found", "غير موجود / not found");
      }
      sameOrigin(request, url);
      const body = await readJson(request, 8192);
      let c = /^\/records\/(buyer|rfq|supply|project|platform)\/([A-Za-z0-9._-]{1,100})$/.exec(a);
      if (c) { const r = await decide(env, actor, c[1], c[2], body); await audit(env, actor, "intel_center_" + c[1], c[2], r.before, r.after, ih); return send({ ok: true, ...r.after }); }
      c = /^\/connections\/([A-Za-z0-9]{2,40})$/.exec(a);
      if (c) { const r = await setConnection(env, actor, c[1], body); await audit(env, actor, "intel_center_connection", c[1], r.before, r.after, ih); return send({ ok: true, ...r.after }); }
      c = /^\/outreach\/([A-Za-z0-9._-]{1,100})$/.exec(a);
      if (c) { const r = await setOutreach(env, actor, c[1], body); await audit(env, actor, "intel_center_outreach", c[1], r.before, r.after, ih); return send({ ok: true, ...r.after }); }
      throw err(404, "not_found", "غير موجود / not found");
    }
    if (p === "/me") return send({ ok: true, signed_in: !!m, tier: t, staging: String(env.STAGING || "") === "1", sectors: await memberSectors(env, m), labels: Object.keys(LABELS).map(lab),
      lists: { countries: COUNTRIES.map(cname), buyer_sectors: Object.keys(BUYER_SECTORS).map((k) => ({ key: k, ar: BUYER_SECTORS[k][0], en: BUYER_SECTORS[k][1] })),
        supply_sectors: SECTOR_KEYS.map((k) => ({ key: k, ar: sectorName(k, "ar"), en: sectorName(k, "en") })), stages: STAGES, plans: PLANS } });
    if (M === "POST") {
      if (p !== "/connections") throw err(404, "not_found", "غير موجود / not found");
      if (!m) throw err(401, "unauthorized", "سجّل الدخول أولاً / sign in first", { register: "register.html#plans" });
      sameOrigin(request, url);
      return send(await connect(env, m, t, await readJson(request, 8192), await ipHash(request, env)), 201);
    }
    if (p === "/connections") { if (!m) throw err(401, "unauthorized", "سجّل الدخول أولاً / sign in first"); return send(await myConnections(env, m)); }
    must(t, "registered");
    const mine = t.admin || t.preview ? [] : await memberSectors(env, m);
    const base = { ok: true, tier: t };
    if (p === "/buyers") return send({ ...base, ...(await buyers(env, url, t, mine)) });
    let c = /^\/buyers\/([A-Za-z0-9._-]{1,100})$/.exec(p);
    if (c) return send({ ...base, item: await buyerOne(env, c[1], t, mine) });
    if (p === "/rfqs") return send({ ...base, ...(await rfqs(env, url, t)) });
    if (p === "/projects") return send({ ...base, ...(await projects(env, url, t)) });
    c = /^\/projects\/([A-Za-z0-9._-]{1,100})$/.exec(p);
    if (c) return send({ ...base, item: await projectOne(env, c[1], t, mine) });
    if (p === "/supply") return send({ ...base, ...(await supply(env, url, t, mine)) });
    if (p === "/portals") return send({ ...base, ...(await portals(env, url, t)) });
    if (p === "/platforms") return send({ ...base, ...(await platforms(env, url, t)) });
    throw err(404, "not_found", "غير موجود / not found");
  } catch (e) { return errOut(e, "intel-center"); }
}
