/* UK tenders from Find a Tender (the UK government's service for higher-value public procurement) for the Industrial Intelligence
   Center (owner 2026-12-12: «ابدأ» to starting with open-licence sources). The service's developer page (read 2026-12-12,
   https://www.find-tender.service.gov.uk/Developer/Documentation): "Notice data is available under the Open Government Licence"
   v3.0, which allows commercial reuse with the attribution statement below. Read through its public OCDS API, tender stage only.
   Collected: notices for goods and works still open. Every record goes in as review = 'pending'. A field the notice does not give
   stays empty; the buyer's estimated value is shown only as an estimate. Pure functions: tools/intel_uk_fts.mjs fetches. */
import { day } from "./intel-worldbank.js";
import { txt, addDays, estimateLines } from "./intel-sql.js";

export const SOURCE_ID = "gb-find-a-tender";
export const CREDIT = "Find a Tender (UK). Contains public sector information licensed under the Open Government Licence v3.0.";
export const HOST = "https://www.find-tender.service.gov.uk";
export const API = HOST + "/api/1.0/ocdsReleasePackages";
export const CATEGORIES = Object.freeze(["goods", "works"]);
export const NO_DEADLINE_DAYS = 30;

/* the first page of releases updated on or after `from` (YYYY-MM-DD) */
export const firstUrl = (from) => API + "?stages=tender&limit=100&updatedFrom=" + from + "T00:00:00";
/* the next page the package links to, only when it is on the service's own API */
export function nextUrl(pkg) {
  const u = String((pkg && pkg.links && pkg.links.next) || "");
  return u.startsWith(API + "?") ? u : "";
}
export const releasesOf = (pkg) => (pkg && Array.isArray(pkg.releases) ? pkg.releases : []);

/* one OCDS release → the intel_opps and intel_opp_detail fields, or null when it is closed, not goods or works, or has no title */
export function toRecord(rel, today) {
  if (!rel || typeof rel !== "object") return null;
  const id = txt(rel.id, 40), ocid = txt(rel.ocid, 60), t = rel.tender || {};
  if (!/^[A-Za-z0-9-]+$/.test(id) || (ocid && !/^[A-Za-z0-9-]+$/.test(ocid))) return null;
  const status = String(t.status || "").toLowerCase(), cat = String(t.mainProcurementCategory || "").toLowerCase();
  if (status && status !== "active") return null;
  if (!CATEGORIES.includes(cat)) return null;
  const title = txt(t.title, 400);
  if (!title) return null;
  const published = day(rel.date), closing = day(t.tenderPeriod && t.tenderPeriod.endDate);
  if (closing) { if (closing < today) return null; }
  else if (!published || published < addDays(today, -NO_DEADLINE_DAYS)) return null;
  const buyer = txt(rel.buyer && rel.buyer.name, 200);
  const cls = t.classification || {}, cpv = txt(cls.id, 12), cpvName = txt(cls.description, 120);
  const est = estimateLines(t.value && t.value.amount, t.value && t.value.currency);
  const catAr = { goods: "توريدات", works: "أعمال" }[cat];
  const en = ["UK public tender (Find a Tender " + id + ").", "Category: " + cat + ".", cpv && "CPV: " + cpv + (cpvName ? " " + cpvName : "") + ".", est.en].filter(Boolean).join(" ");
  const ar = ["مناقصة عامة بريطانية (Find a Tender رقم " + id + ").", "الفئة: " + catAr + ".", cpv && "رمز CPV: " + cpv + ".", est.ar].filter(Boolean).join(" ");
  const key = ocid || id;
  return {
    opp: { id: "fts-" + key, kind: "gov-tender", basis: "source", confidence: 100, source_id: SOURCE_ID, ref: id, title_ar: "", title_en: title,
      entity_ar: "", entity_en: buyer, market: "europe", country: "GB", region_code: "", sectors: "", hs: "", summary_ar: ar, summary_en: en,
      published, closing, value: null, currency: "", source_url: HOST + "/Notice/" + id, derived_from: "", review: "pending", reviewed_by: "",
      hidden: 0, dedup_key: "fts:" + key },
    detail: { opp_id: "fts-" + key, verify_state: "new", verified_on: "", outcome: "", supply_level: "" },
  };
}
