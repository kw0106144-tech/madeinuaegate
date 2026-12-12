/* The World Bank's procurement notices for the Industrial Intelligence Center (owner 2026-12-12: «Yes, start World Bank»).
   Source: the World Bank "Procurement Notice" dataset (Finances One DS00979, resource RS00909), licensed CC BY 4.0 by the World Bank's
   data catalog; the credit "The World Bank: Procurement Notice" goes with every record a member sees (intel-opps.js CREDIT).
   Countries: the Middle East pilot first, widened on 2026-12-12 (owner: data from Africa, Asia, the Middle East and Europe) to every
   country of config/regions.json; a member still sees only the countries of their plan (intel-access.js). Pure functions: tools/intel_worldbank.mjs fetches
   the pages and writes the SQL that .github/workflows/intel-worldbank.yml runs on D1. Every record goes in as review = 'pending': no
   member sees it until the team checks it with its source and publishes it (functions/_lib/intel-review.js). Nothing is invented: a
   field the notice does not give stays empty. */
import DATA from "./regions-data.js";
import { ISO3 } from "./iso3.js";

export const SOURCE_ID = "world-bank-procurement-notices";
export const CREDIT = "The World Bank: Procurement Notice";
export const API = "https://datacatalogapi.worldbank.org/dexapps/fone/api/apiservice?datasetId=DS00979&resourceId=RS00909&type=json";
export const PAGE = 1000;
export const KEEP_DAYS = 90; // a notice without a deadline, or an award, is kept this long after its publication

const BY = new Map(DATA.countries.map((c) => [c.code, c]));
const GCC = new Set(DATA.countries.filter((c) => c.gcc).map((c) => c.code));
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]+/g, " ").trim();
const NAMES = new Map(DATA.countries.map((c) => [norm(c.name_en), c.code]));
for (const [n, c] of [["egypt arab republic of", "EG"], ["yemen republic of", "YE"], ["iran islamic republic of", "IR"], ["syrian arab republic", "SY"],
  ["west bank and gaza", "PS"], ["turkiye", "TR"], ["turkey", "TR"], ["lebanese republic", "LB"], ["hashemite kingdom of jordan", "JO"], ["republic of iraq", "IQ"],
  ["kingdom of saudi arabia", "SA"], ["united arab emirates", "AE"], ["sultanate of oman", "OM"], ["kingdom of bahrain", "BH"], ["state of kuwait", "KW"], ["state of qatar", "QA"],
  ["congo democratic republic of", "CD"], ["democratic republic of the congo", "CD"], ["congo republic of", "CG"], ["republic of congo", "CG"], ["cote d ivoire", "CI"],
  ["gambia the", "GM"], ["the gambia", "GM"], ["lao people s democratic republic", "LA"], ["korea republic of", "KR"], ["viet nam", "VN"], ["eswatini", "SZ"],
  ["cabo verde", "CV"], ["sao tome and principe", "ST"], ["bahamas the", "BS"], ["venezuela republica bolivariana de", "VE"], ["slovak republic", "SK"],
  ["china people s republic of", "CN"], ["russian federation", ""], ["somalia federal republic of", "SO"], ["egypt", "EG"]]) if (c) NAMES.set(n, c);

/* the ISO alpha-2 code of a notice's country when it is one of config/regions.json's countries, else '' */
export function countryOf(r) {
  const code = String((r && r.country_code) || "").trim().toUpperCase();
  if (BY.has(code)) return code;
  if (ISO3[code]) return ISO3[code];
  return NAMES.get(norm(r && r.country_name)) || "";
}

const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n) => String(n).padStart(2, "0");
const valid = (y, m, d) => y > 1990 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31;
/* YYYY-MM-DD from the date forms the dataset may use ('' when it is none of them) */
export function day(v) {
  if (v == null || v === "") return "";
  if (typeof v === "number") return v > 0 ? new Date(v).toISOString().slice(0, 10) : "";
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m && valid(+m[1], +m[2], +m[3])) return m[1] + "-" + m[2] + "-" + m[3];
  m = /^(\d{1,2})[- ]([A-Za-z]{3})[A-Za-z]*[- ,]+(\d{4})/.exec(s);
  if (m && MON[m[2].toLowerCase()] && valid(+m[3], MON[m[2].toLowerCase()], +m[1])) return m[3] + "-" + pad(MON[m[2].toLowerCase()]) + "-" + pad(m[1]);
  m = /^([A-Za-z]{3})[A-Za-z]* (\d{1,2}),? (\d{4})/.exec(s);
  if (m && MON[m[1].toLowerCase()] && valid(+m[3], MON[m[1].toLowerCase()], +m[2])) return m[3] + "-" + pad(MON[m[1].toLowerCase()]) + "-" + pad(m[2]);
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); // the dataset's US form: MM/DD/YYYY
  if (m && valid(+m[3], +m[1], +m[2])) return m[3] + "-" + pad(m[1]) + "-" + pad(m[2]);
  return "";
}

/* the kind of the notice: an award, a general notice of upcoming procurement (project), or a tender / expression of interest */
export function kindOf(type) {
  const t = String(type || "").toLowerCase();
  if (/award/.test(t)) return "award";
  if (/general procurement notice/.test(t)) return "project";
  return "gov-tender";
}
/* the Middle East keeps the pilot's markets; elsewhere the market is the country's region (the schema's africa | asia | europe), or world */
export function marketOf(c) {
  if (c === "AE") return "local";
  if (GCC.has(c)) return "gulf";
  const regions = (BY.get(c) || { regions: [] }).regions;
  if (regions.includes("middle_east")) return ["IL", "IR", "TR"].includes(c) ? "world" : "arab";
  for (const r of ["africa", "asia", "europe"]) if (regions.includes(r)) return r;
  return "world";
}
const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const txt = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const okUrl = (u) => (/^https:\/\/[a-z0-9.-]*worldbank\.org\//i.test(String(u || "")) ? String(u).slice(0, 500) : "");

/* one notice → the intel_opps and intel_opp_detail fields, or null when its country is not one of ours, it is past, or it has no title */
export function toRecord(r, today) {
  if (!r || typeof r !== "object") return null;
  const id = txt(r.id, 60), title = txt(r.bid_description, 400), country = countryOf(r);
  if (!id || !/^[A-Za-z0-9._-]+$/.test(id) || !title || !country) return null;
  const published = day(r.publication_date), closing = day(r.deadline_date), kind = kindOf(r.notice_type);
  if (closing) { if (closing < today) return null; }
  else if (!published || published < addDays(today, -KEEP_DAYS)) return null;
  if (kind === "award" && (!published || published < addDays(today, -KEEP_DAYS))) return null;
  const type = txt(r.notice_type, 80), method = txt(r.procurement_method, 120), cat = txt(r.procurement_category, 80), sector = txt(r.sector, 160), project = txt(r.project_id, 20);
  const en = [project && "World Bank financed project " + project + ".", type && "Notice: " + type + ".", method && "Method: " + method + ".", cat && "Category: " + cat + ".", sector && "Sector: " + sector + "."].filter(Boolean).join(" ");
  const ar = [project && "مشروع بتمويل البنك الدولي رقم " + project + ".", type && "نوع الإعلان: " + type + ".", method && "طريقة الشراء: " + method + ".", cat && "الفئة: " + cat + ".", sector && "القطاع: " + sector + "."].filter(Boolean).join(" ");
  return {
    opp: { id: "wb-" + id, kind, basis: "source", confidence: 100, source_id: SOURCE_ID, ref: id, title_ar: "", title_en: title, entity_ar: "", entity_en: "",
      market: marketOf(country), country, region_code: "", sectors: "", hs: "", summary_ar: ar, summary_en: en, published, closing, value: null, currency: "",
      source_url: okUrl(r.url), derived_from: "", review: "pending", reviewed_by: "", hidden: 0, dedup_key: "wb:" + id },
    detail: { opp_id: "wb-" + id, verify_state: "new", verified_on: "", outcome: kind === "award" ? "awarded" : "", supply_level: "" },
  };
}

/* the rows of one API answer, whatever key the dataset puts them under */
export function rowsOf(j) {
  if (Array.isArray(j)) return j;
  if (!j || typeof j !== "object") return [];
  for (const k of ["data", "value", "results", "rows", "Data"]) if (Array.isArray(j[k])) return j[k];
  return [];
}

/* the dataset's total row count, from a page's top-level "count" (0 when it has none) */
export function countOf(j) {
  const n = j && typeof j === "object" && !Array.isArray(j) ? Number(j.count) : NaN;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/* The dataset lists the oldest notices first (2005 on page one), so the job reads from the newest end: the skip of each page,
   newest page first, at most max pages; [] when the count is unknown. */
export function skipsFromEnd(count, max) {
  const out = [];
  for (let p = 1; p <= max; p++) {
    const skip = count - p * PAGE;
    if (skip <= -PAGE) break;
    out.push(Math.max(0, skip));
    if (skip <= 0) break;
  }
  return out;
}

/* true when no row of a page was published within the last `days` days of today: the pages before it are older still */
export function allOlder(rows, today, days) {
  const cut = new Date(Date.parse(today + "T00:00:00Z") - days * 86400000).toISOString().slice(0, 10);
  let any = false;
  for (const r of rows) { const d = day(r && r.publication_date); if (d) { any = true; if (d >= cut) return false; } }
  return any;
}

const q = (v) => (v == null ? "NULL" : typeof v === "number" ? String(v) : "'" + String(v).replace(/'/g, "''") + "'");
/* the SQL for D1: new notices only (INSERT OR IGNORE on the id and the dedup key), never an update of a reviewed record */
export function toSql(records, stamp, found) {
  const out = [];
  for (const { opp, detail } of records) {
    const o = { ...opp, created_at: stamp, updated_at: stamp }, d = { ...detail, updated_at: stamp };
    out.push("INSERT OR IGNORE INTO intel_opps (" + Object.keys(o).join(", ") + ") VALUES (" + Object.values(o).map(q).join(", ") + ");");
    out.push("INSERT OR IGNORE INTO intel_opp_detail (" + Object.keys(d).join(", ") + ") VALUES (" + Object.values(d).map(q).join(", ") + ");");
  }
  out.push("INSERT INTO intel_jobs (source_id, started_at, finished_at, status, found, added, run_by) VALUES (" + [SOURCE_ID, stamp, stamp, "ok", found, records.length, "scheduler"].map(q).join(", ") + ");");
  return out.join("\n") + "\n";
}
