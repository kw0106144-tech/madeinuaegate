// Publishes the World Bank records that are still waiting for review, collected at or before a given time, on the owner's own
// instruction (owner 2026-12-12: «Publish all 38», then «Yes, publish daily»: the daily run calls it after each collection). Prints the SQL for D1 on stdout. The verification state is left as it is
// ("new"), because nobody checked these records against their sources: members see them as published but not verified.
// The action goes into admin_audit. Usage: node tools/intel_publish_pending.mjs 2026-12-12T12:30:00Z > publish.sql
import { SOURCE_ID } from "../functions/_lib/intel-worldbank.js";

export function publishSql(through, stamp, actor) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(String(through || ""))) throw new Error("through must be a UTC time like 2026-12-12T12:30:00Z");
  if (!/^[A-Za-z0-9 ._@:()-]{1,80}$/.test(actor)) throw new Error("bad actor");
  const q = (v) => "'" + String(v).replace(/'/g, "''") + "'";
  const where = "source_id = " + q(SOURCE_ID) + " AND review = 'pending' AND hidden = 0 AND created_at <= " + q(through);
  return [
    "INSERT INTO admin_audit (actor, action, target, before_json, after_json, ip_hash, created_at) SELECT " + q(actor) + ", 'intel_publish_bulk', " + q(SOURCE_ID) +
      ", json_object('pending', COUNT(*)), json_object('through', " + q(through) + ", 'verify', 'unchanged'), '', " + q(stamp) + " FROM intel_opps WHERE " + where + ";",
    "UPDATE intel_opps SET review = 'published', reviewed_by = " + q(actor) + ", updated_at = " + q(stamp) + " WHERE " + where + ";",
    ""
  ].join("\n");
}

if (import.meta.url === "file://" + process.argv[1]) {
  process.stdout.write(publishSql(process.argv[2], new Date().toISOString(), "owner instruction (bulk)"));
}
