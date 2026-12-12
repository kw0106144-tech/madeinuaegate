/* EU tenders from TED (Tenders Electronic Daily) for the Industrial Intelligence Center (owner 2026-12-12: «ابدأ» to starting with
   open-licence sources). TED's legal notice (read 2026-12-12, https://ted.europa.eu/en/legal-notice): procurement notices "can be
   freely reused, for commercial or non-commercial purposes" unless otherwise noted; the credit below goes with every record, and TED's
   logo is not used. The search API needs no key (docs.ted.europa.eu). Collected: contract notices for supplies and works, published
   in the last few days, still open. Every record goes in as review = 'pending': nobody sees it until it is published. A field the
   notice does not give stays empty; the buyer's estimated value is shown only as an estimate. Pure functions: tools/intel_ted.mjs
   fetches and writes the SQL that .github/workflows/intel-open-sources.yml runs. */
import DATA from "./regions-data.js";
import { ISO3 } from "./iso3.js";
import { day, marketOf } from "./intel-worldbank.js";
import { txt, addDays, estimateLines } from "./intel-sql.js";

export const SOURCE_ID = "eu-ted";
export const CREDIT = "TED (Tenders Electronic Daily), Publications Office of the European Union";
export const API = "https://api.ted.europa.eu/v3/notices/search";
export const LIMIT = 250; // the API's largest page
export const FIELDS = Object.freeze(["publication-number", "notice-title", "buyer-name", "buyer-country", "publication-date",
  "deadline-receipt-tender-date-lot", "classification-cpv", "contract-nature", "notice-type", "estimated-value-lot", "estimated-value-cur-lot"]);
export const NO_DEADLINE_DAYS = 30;
const OURS = new Set(DATA.countries.map((c) => c.code));

/* the expert query: open-competition contract notices for supplies or works, published on or after `from` (YYYY-MM-DD) */
export function queryFor(from) {
  return "publication-date>=" + from.replace(/-/g, "") + " AND (notice-type=cn-standard OR notice-type=cn-social) AND (contract-nature=supplies OR contract-nature=works)";
}
export function bodyFor(from, token) {
  const b = { query: queryFor(from), fields: [...FIELDS], limit: LIMIT, paginationMode: "ITERATION" };
  if (token) b.iterationNextToken = token;
  return b;
}

/* a field's values as a flat list of strings or numbers, whatever shape the API gives (a value, a list, or a map by language) */
export function values(v, lang) {
  if (v == null || v === "") return [];
  if (Array.isArray(v)) return v.flatMap((x) => values(x, lang));
  if (typeof v === "object") {
    const keys = Object.keys(v);
    const k = keys.find((x) => x.toLowerCase() === (lang || "eng")) || keys.find((x) => x.toLowerCase() === "eng") || keys[0];
    return k === undefined ? [] : values(v[k], lang);
  }
  return [v];
}
const first = (v) => { const a = values(v); return a.length ? a[0] : ""; };
const okUrl = (u) => (/^https:\/\/([a-z0-9-]+\.)*ted\.europa\.eu\//i.test(String(u || "")) ? String(u).slice(0, 500) : "");

/* the notice's page on TED: the link the API gives, else TED's own detail address for the publication number */
export function linkOf(n, pub) {
  const l = (n && n.links) || {};
  for (const kind of ["html", "htmlDirect", "pdf", "pdfs"]) {
    const u = okUrl(first(l[kind] ? { ...l[kind] } : ""));
    if (u) return u;
  }
  return "https://ted.europa.eu/en/notice/-/detail/" + pub;
}

/* one notice → the intel_opps and intel_opp_detail fields, or null when it is closed, not in one of our countries, or has no title */
export function toRecord(n, today) {
  if (!n || typeof n !== "object") return null;
  const pub = txt(first(n["publication-number"]), 20);
  if (!/^\d{1,8}-\d{4}$/.test(pub)) return null;
  const title = txt(first(n["notice-title"]), 400), buyer = txt(first(n["buyer-name"]), 200);
  const c3 = String(first(n["buyer-country"]) || "").toUpperCase(), country = ISO3[c3] || (OURS.has(c3) ? c3 : "");
  if (!title || !country || !OURS.has(country)) return null;
  const published = day(first(n["publication-date"]));
  const deadlines = values(n["deadline-receipt-tender-date-lot"]).map(day).filter(Boolean).sort();
  const closing = deadlines.length ? deadlines[deadlines.length - 1] : "";
  if (closing) { if (closing < today) return null; }
  else if (!published || published < addDays(today, -NO_DEADLINE_DAYS)) return null;
  const nature = txt(first(n["contract-nature"]), 30), cpv = [...new Set(values(n["classification-cpv"]).map((x) => txt(x, 12)))].slice(0, 5).join(", ");
  const amounts = values(n["estimated-value-lot"]).map(Number).filter((x) => Number.isFinite(x) && x > 0);
  const est = estimateLines(amounts.length ? amounts.reduce((a, b) => a + b, 0) : NaN, first(n["estimated-value-cur-lot"]));
  const natAr = { supplies: "توريدات", works: "أعمال" }[nature] || nature;
  const en = ["EU public tender (TED " + pub + ").", nature && "Contract type: " + nature + ".", cpv && "CPV: " + cpv + ".", est.en].filter(Boolean).join(" ");
  const ar = ["مناقصة عامة أوروبية (TED رقم " + pub + ").", nature && "نوع العقد: " + natAr + ".", cpv && "رمز CPV: " + cpv + ".", est.ar].filter(Boolean).join(" ");
  return {
    opp: { id: "ted-" + pub, kind: "gov-tender", basis: "source", confidence: 100, source_id: SOURCE_ID, ref: pub, title_ar: "", title_en: title,
      entity_ar: "", entity_en: buyer, market: marketOf(country), country, region_code: "", sectors: "", hs: "", summary_ar: ar, summary_en: en,
      published, closing, value: null, currency: "", source_url: linkOf(n, pub), derived_from: "", review: "pending", reviewed_by: "", hidden: 0,
      dedup_key: "ted:" + pub },
    detail: { opp_id: "ted-" + pub, verify_state: "new", verified_on: "", outcome: "", supply_level: "" },
  };
}
