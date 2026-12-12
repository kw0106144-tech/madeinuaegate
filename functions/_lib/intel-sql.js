/* The SQL that puts collected records into D1, shared by the open-licence collectors (TED, Find a Tender). New records only
   (INSERT OR IGNORE on the id and the dedup key): a record the team already reviewed is never changed. One intel_jobs row per run. */
const q = (v) => (v == null ? "NULL" : typeof v === "number" ? String(v) : "'" + String(v).replace(/'/g, "''") + "'");

export function recordsSql(records, stamp, found, sourceId) {
  const out = [];
  for (const { opp, detail } of records) {
    const o = { ...opp, created_at: stamp, updated_at: stamp }, d = { ...detail, updated_at: stamp };
    out.push("INSERT OR IGNORE INTO intel_opps (" + Object.keys(o).join(", ") + ") VALUES (" + Object.values(o).map(q).join(", ") + ");");
    out.push("INSERT OR IGNORE INTO intel_opp_detail (" + Object.keys(d).join(", ") + ") VALUES (" + Object.values(d).map(q).join(", ") + ");");
  }
  out.push("INSERT INTO intel_jobs (source_id, started_at, finished_at, status, found, added, run_by) VALUES (" + [sourceId, stamp, stamp, "ok", found, records.length, "scheduler"].map(q).join(", ") + ");");
  return out.join("\n") + "\n";
}

export const txt = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
export const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
/* a figure the buyer gave as an estimate, worded so nobody reads it as a purchase order (owner rule: never present an estimate as actual) */
export function estimateLines(amount, currency) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return { ar: "", en: "" };
  const v = Math.round(n).toLocaleString("en-US") + (currency ? " " + txt(currency, 3).toUpperCase() : "");
  return { ar: "قيمة تقديرية حددتها الجهة المشترية، وليست أمر شراء: " + v + ".", en: "Estimated value given by the buyer, not a purchase order: " + v + "." };
}
