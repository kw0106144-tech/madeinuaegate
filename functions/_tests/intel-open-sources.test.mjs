// The open-licence collectors (owner 2026-12-12: «ابدأ»): TED (EU) and Find a Tender (UK). Parsers only; the API calls run in
// .github/workflows/intel-open-sources.yml, first as a dry run.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as ted from "../_lib/intel-ted.js";
import * as fts from "../_lib/intel-uk-fts.js";
import { recordsSql, estimateLines } from "../_lib/intel-sql.js";
import { CREDIT } from "../_lib/intel-opps.js";
import { envOf } from "./pay-helpers.mjs";

const T0 = "2026-12-12";
const TN = (o = {}) => ({
  "publication-number": "712345-2026", "notice-title": { eng: "Germany – Pumps – Supply of water pumps", deu: "Pumpen" },
  "buyer-name": { deu: ["Stadtwerke Beispiel"] }, "buyer-country": ["DEU"], "publication-date": "2026-12-11+01:00",
  "deadline-receipt-tender-date-lot": ["2027-01-20+01:00", "2027-01-25+01:00"], "classification-cpv": ["42122000", "42122000", "50511000"],
  "contract-nature": ["supplies"], "notice-type": "cn-standard", "estimated-value-lot": [100000, 50000], "estimated-value-cur-lot": ["EUR"],
  links: { html: { ENG: "https://ted.europa.eu/en/notice/-/detail/712345-2026" } }, ...o,
});

test("ted: the query asks only for open-competition supplies and works notices since a day", () => {
  const b = ted.bodyFor("2026-12-09", "");
  assert.match(b.query, /^publication-date>=20261209 AND /);
  assert.match(b.query, /cn-standard/); assert.match(b.query, /supplies/); assert.match(b.query, /works/);
  assert.equal(b.limit, 250); assert.equal(b.paginationMode, "ITERATION"); assert.equal(b.iterationNextToken, undefined);
  assert.equal(ted.bodyFor("2026-12-09", "abc").iterationNextToken, "abc");
});

test("ted: a notice becomes a pending record, the estimate stays an estimate, nothing is invented", () => {
  const r = ted.toRecord(TN(), T0);
  assert.equal(r.opp.id, "ted-712345-2026"); assert.equal(r.opp.dedup_key, "ted:712345-2026"); assert.equal(r.opp.review, "pending");
  assert.equal(r.opp.country, "DE"); assert.equal(r.opp.market, "europe"); assert.equal(r.opp.kind, "gov-tender");
  assert.equal(r.opp.title_en, "Germany – Pumps – Supply of water pumps"); assert.equal(r.opp.entity_en, "Stadtwerke Beispiel");
  assert.equal(r.opp.published, "2026-12-11"); assert.equal(r.opp.closing, "2027-01-25");
  assert.equal(r.opp.value, null);                                    // an estimate is never stored as the value
  assert.match(r.opp.summary_en, /Estimated value given by the buyer, not a purchase order: 150,000 EUR/);
  assert.match(r.opp.summary_ar, /قيمة تقديرية/); assert.match(r.opp.summary_en, /CPV: 42122000, 50511000/);
  assert.equal(r.opp.source_url, "https://ted.europa.eu/en/notice/-/detail/712345-2026");
  assert.equal(r.opp.title_ar, ""); assert.equal(r.opp.entity_ar, "");
});

test("ted: closed, foreign, malformed and untitled notices are left out; a bad link falls back to TED's own page", () => {
  assert.equal(ted.toRecord(TN({ "deadline-receipt-tender-date-lot": ["2026-12-01+01:00"] }), T0), null);
  assert.equal(ted.toRecord(TN({ "buyer-country": ["RUS"] }), T0), null);
  assert.equal(ted.toRecord(TN({ "publication-number": "x'; DROP" }), T0), null);
  assert.equal(ted.toRecord(TN({ "notice-title": {} }), T0), null);
  assert.equal(ted.toRecord(TN({ "deadline-receipt-tender-date-lot": [], "publication-date": "2026-10-01" }), T0), null);
  assert.ok(ted.toRecord(TN({ "deadline-receipt-tender-date-lot": [], "publication-date": "2026-12-05" }), T0));
  assert.equal(ted.toRecord(TN({ links: { html: { ENG: "https://evil.example/x" } } }), T0).opp.source_url, "https://ted.europa.eu/en/notice/-/detail/712345-2026");
  assert.equal(ted.toRecord(TN({ "estimated-value-lot": [] }), T0).opp.summary_en.includes("Estimated"), false);
});

const REL = (o = {}, t = {}) => ({
  id: "041234-2026", ocid: "ocds-h6vhtk-061abc", date: "2026-12-11T10:00:00Z", tag: ["tender"], buyer: { name: "Example NHS Trust" },
  tender: { title: "Supply of hospital beds", status: "active", mainProcurementCategory: "goods", tenderPeriod: { endDate: "2027-01-15T12:00:00Z" },
    value: { amount: 2500000, currency: "GBP" }, classification: { id: "33192000", description: "Medical furniture" }, ...t }, ...o,
});

test("find a tender: a release becomes a pending GB record with the notice's own page", () => {
  const r = fts.toRecord(REL(), T0);
  assert.equal(r.opp.id, "fts-ocds-h6vhtk-061abc"); assert.equal(r.opp.dedup_key, "fts:ocds-h6vhtk-061abc"); assert.equal(r.opp.ref, "041234-2026");
  assert.equal(r.opp.country, "GB"); assert.equal(r.opp.market, "europe"); assert.equal(r.opp.review, "pending");
  assert.equal(r.opp.closing, "2027-01-15"); assert.equal(r.opp.published, "2026-12-11"); assert.equal(r.opp.value, null);
  assert.match(r.opp.summary_en, /not a purchase order: 2,500,000 GBP/);
  assert.equal(r.opp.source_url, "https://www.find-tender.service.gov.uk/Notice/041234-2026");
});

test("find a tender: services, closed, cancelled and malformed releases are left out; only the service's own next page is followed", () => {
  assert.equal(fts.toRecord(REL({}, { mainProcurementCategory: "services" }), T0), null);
  assert.equal(fts.toRecord(REL({}, { tenderPeriod: { endDate: "2026-12-01T00:00:00Z" } }), T0), null);
  assert.equal(fts.toRecord(REL({}, { status: "cancelled" }), T0), null);
  assert.equal(fts.toRecord(REL({ id: "../x" }), T0), null);
  assert.equal(fts.toRecord(REL({}, { title: "" }), T0), null);
  assert.ok(fts.toRecord(REL({}, { mainProcurementCategory: "works" }), T0));
  assert.equal(fts.nextUrl({ links: { next: fts.API + "?cursor=abc" } }), fts.API + "?cursor=abc");
  assert.equal(fts.nextUrl({ links: { next: "https://evil.example/api?x" } }), "");
  assert.match(fts.firstUrl("2026-12-09"), /stages=tender&limit=100&updatedFrom=2026-12-09T00:00:00$/);
});

test("open sources: their credits are shown, estimates read as estimates, and the SQL lands in D1 without duplicates", () => {
  assert.match(CREDIT["eu-ted"], /TED/); assert.match(CREDIT["gb-find-a-tender"], /Open Government Licence v3\.0/);
  assert.deepEqual(estimateLines(0, "EUR"), { ar: "", en: "" });
  const env = envOf();
  const recs = [ted.toRecord(TN(), T0), fts.toRecord(REL(), T0)];
  env.DB.db.exec(recordsSql(recs, "2026-12-12T04:00:00.000Z", 2, ted.SOURCE_ID));
  env.DB.db.exec(recordsSql(recs, "2026-12-13T04:00:00.000Z", 2, ted.SOURCE_ID));   // the next day's run adds nothing twice
  const n = env.DB.db.prepare("SELECT COUNT(*) AS n FROM intel_opps WHERE id IN ('ted-712345-2026', 'fts-ocds-h6vhtk-061abc') AND review = 'pending'").get().n;
  assert.equal(n, 2);
  assert.equal(env.DB.db.prepare("SELECT COUNT(*) AS n FROM intel_jobs WHERE source_id = 'eu-ted'").get().n, 2);
});
