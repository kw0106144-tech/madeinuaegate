// Fetches open EU tenders from TED's search API (functions/_lib/intel-ted.js) and prints the SQL for D1 on stdout; a summary and three
// sample records go to stderr. Run by .github/workflows/intel-open-sources.yml once a day. One request at a time, with a pause.
// Usage: node tools/intel_ted.mjs [days back, default 3] [max pages, default 40] > ted.sql
import { API, bodyFor, toRecord, SOURCE_ID } from "../functions/_lib/intel-ted.js";
import { recordsSql, addDays } from "../functions/_lib/intel-sql.js";

const DAYS = Math.max(1, Math.min(30, parseInt(process.argv[2], 10) || 3));
const MAX = Math.max(1, Math.min(60, parseInt(process.argv[3], 10) || 40));
const today = new Date().toISOString().slice(0, 10), stamp = new Date().toISOString(), from = addDays(today, -DAYS);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const head = { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "MadeInGate-intel/1.0 (+https://madeinuaegate.ae)" };
async function page(token) {
  for (let t = 1; t <= 3; t++) {
    try {
      const r = await fetch(API, { method: "POST", headers: head, body: JSON.stringify(bodyFor(from, token)), signal: AbortSignal.timeout(60000) });
      if (!r.ok) { const b = (await r.text()).slice(0, 1500); throw new Error("HTTP " + r.status + " " + b); }
      return await r.json();
    } catch (e) { console.error("try " + t + ": " + e.message); if (t < 3) await sleep(5000 * t); }
  }
  return null;
}
const seen = new Set(), keep = [];
let found = 0, pages = 0, token = "", total = null;
while (pages < MAX) {
  const j = await page(token);
  if (j === null) { console.error("stopping: page " + (pages + 1) + " could not be read"); if (!pages) process.exit(1); break; }
  pages++;
  if (total === null) total = j.totalNoticeCount;
  const rows = Array.isArray(j.notices) ? j.notices : [];
  if (pages === 1 && rows[0]) console.error("first notice as the API gives it: " + JSON.stringify(rows[0]).slice(0, 1500));
  for (const n of rows) { found++; const rec = toRecord(n, today); if (rec && !seen.has(rec.opp.id)) { seen.add(rec.opp.id); keep.push(rec); } }
  token = j.iterationNextToken || "";
  if (!rows.length || !token) break;
  await sleep(1500);
}
process.stdout.write(recordsSql(keep, stamp, found, SOURCE_ID));
const by = {}; for (const k of keep) by[k.opp.country] = (by[k.opp.country] || 0) + 1;
for (const k of keep.slice(0, 3)) console.error("sample: " + JSON.stringify(k.opp));
console.error(JSON.stringify({ source: SOURCE_ID, from, total, pages, found, kept: keep.length, by_country: by }));
