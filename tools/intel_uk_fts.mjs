// Fetches open UK tenders from Find a Tender's OCDS API (functions/_lib/intel-uk-fts.js) and prints the SQL for D1 on stdout; a summary
// and three sample records go to stderr. Run by .github/workflows/intel-open-sources.yml once a day. One request at a time, with a pause.
// Usage: node tools/intel_uk_fts.mjs [days back, default 3] [max pages, default 60] > fts.sql
import { firstUrl, nextUrl, releasesOf, toRecord, SOURCE_ID } from "../functions/_lib/intel-uk-fts.js";
import { recordsSql, addDays } from "../functions/_lib/intel-sql.js";

const DAYS = Math.max(1, Math.min(30, parseInt(process.argv[2], 10) || 3));
const MAX = Math.max(1, Math.min(200, parseInt(process.argv[3], 10) || 60));
const today = new Date().toISOString().slice(0, 10), stamp = new Date().toISOString(), from = addDays(today, -DAYS);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const head = { Accept: "application/json", "User-Agent": "MadeInGate-intel/1.0 (+https://madeinuaegate.ae)" };
async function get(url) {
  for (let t = 1; t <= 3; t++) {
    try {
      const r = await fetch(url, { headers: head, signal: AbortSignal.timeout(60000) });
      if (r.status === 429) { await sleep(15000 * t); throw new Error("HTTP 429"); }
      if (!r.ok) throw new Error("HTTP " + r.status + " " + (await r.text()).slice(0, 800));
      return await r.json();
    } catch (e) { console.error("try " + t + ": " + e.message); if (t < 3) await sleep(5000 * t); }
  }
  return null;
}
const seen = new Set(), keep = [];
let found = 0, pages = 0, url = firstUrl(from);
while (url && pages < MAX) {
  const pkg = await get(url);
  if (pkg === null) { console.error("stopping: page " + (pages + 1) + " could not be read"); if (!pages) process.exit(1); break; }
  pages++;
  const rows = releasesOf(pkg);
  if (pages === 1 && rows[0]) console.error("first release as the API gives it: " + JSON.stringify(rows[0]).slice(0, 1500));
  for (const rel of rows) { found++; const rec = toRecord(rel, today); if (rec && !seen.has(rec.opp.id)) { seen.add(rec.opp.id); keep.push(rec); } }
  url = nextUrl(pkg);
  if (!rows.length) break;
  await sleep(1500);
}
process.stdout.write(recordsSql(keep, stamp, found, SOURCE_ID));
for (const k of keep.slice(0, 3)) console.error("sample: " + JSON.stringify(k.opp));
console.error(JSON.stringify({ source: SOURCE_ID, from, pages, found, kept: keep.length }));
