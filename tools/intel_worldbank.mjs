// Fetches the World Bank's procurement notices (functions/_lib/intel-worldbank.js) and prints the SQL for D1 on stdout; a summary goes
// to stderr. Run by .github/workflows/intel-worldbank.yml once a day. Reads only the licensed dataset's public API, one page at a time,
// with a pause between pages. Usage: node tools/intel_worldbank.mjs [maxPages] > wb.sql
import { API, PAGE, toRecord, rowsOf, toSql } from "../functions/_lib/intel-worldbank.js";

const MAX = Math.max(1, Math.min(400, parseInt(process.argv[2], 10) || 200));
const today = new Date().toISOString().slice(0, 10), stamp = new Date().toISOString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const seen = new Set(), keep = [];
let found = 0, pages = 0;
for (let p = 0; p < MAX; p++) {
  let rows = null;
  for (let t = 1; t <= 3 && rows === null; t++) {
    try {
      const r = await fetch(API + "&top=" + PAGE + "&skip=" + p * PAGE, { headers: { Accept: "application/json", "User-Agent": "MadeInGate-intel/1.0" }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      rows = rowsOf(await r.json());
    } catch (e) { console.error("page " + p + " try " + t + ": " + e.message); if (t < 3) await sleep(5000 * t); }
  }
  if (rows === null) { console.error("stopping: page " + p + " could not be read"); if (!pages) process.exit(1); break; }
  pages++;
  if (!rows.length) break;
  for (const r of rows) {
    found++;
    const rec = toRecord(r, today);
    if (rec && !seen.has(rec.opp.id)) { seen.add(rec.opp.id); keep.push(rec); }
  }
  if (rows.length < PAGE) break;
  await sleep(1000);
}
process.stdout.write(toSql(keep, stamp, found));
const by = {}; for (const k of keep) by[k.opp.country] = (by[k.opp.country] || 0) + 1;
console.error(JSON.stringify({ pages, found, kept: keep.length, by_country: by }));
