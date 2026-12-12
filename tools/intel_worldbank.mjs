// Fetches the World Bank's procurement notices (functions/_lib/intel-worldbank.js) and prints the SQL for D1 on stdout; a summary goes
// to stderr. Run by .github/workflows/intel-worldbank.yml once a day. Reads only the licensed dataset's public API, one page at a time,
// with a pause between pages. Usage: node tools/intel_worldbank.mjs [maxPages] > wb.sql
import { API, PAGE, toRecord, rowsOf, toSql, countOf, skipsFromEnd, allOlder } from "../functions/_lib/intel-worldbank.js";

const MAX = Math.max(1, Math.min(400, parseInt(process.argv[2], 10) || 60));
const today = new Date().toISOString().slice(0, 10), stamp = new Date().toISOString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const seen = new Set(), keep = [];
let found = 0, pages = 0;
const head = { Accept: "application/json", "User-Agent": "MadeInGate-intel/1.0" };
async function page(top, skip) {
  for (let t = 1; t <= 3; t++) {
    try {
      const r = await fetch(API + "&top=" + top + "&skip=" + skip, { headers: head, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } catch (e) { console.error("skip " + skip + " try " + t + ": " + e.message); if (t < 3) await sleep(5000 * t); }
  }
  return null;
}
// The dataset lists the oldest notices first, so read its size, then the pages from the newest end back, and stop once a whole
// page was published before the keep window (two years back, so long-running notices with a later deadline are still seen).
const first = await page(1, 0);
if (first === null) { console.error("stopping: the dataset could not be read"); process.exit(1); }
const count = countOf(first);
if (!count) { console.error("stopping: the dataset gave no count"); process.exit(1); }
for (const skip of skipsFromEnd(count, MAX)) {
  const j = await page(PAGE, skip);
  if (j === null) { console.error("stopping: skip " + skip + " could not be read"); if (!pages) process.exit(1); break; }
  const rows = rowsOf(j);
  pages++;
  if (!rows.length) break;
  for (const r of rows) {
    found++;
    const rec = toRecord(r, today);
    if (rec && !seen.has(rec.opp.id)) { seen.add(rec.opp.id); keep.push(rec); }
  }
  if (allOlder(rows, today, 730)) break;
  await sleep(1000);
}
process.stdout.write(toSql(keep, stamp, found));
const by = {}; for (const k of keep) by[k.opp.country] = (by[k.opp.country] || 0) + 1;
console.error(JSON.stringify({ count, pages, found, kept: keep.length, by_country: by }));
