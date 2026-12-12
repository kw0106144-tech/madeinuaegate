/* The private-sector source registry (phase two, owner's approval 12 Dec 2026), for the team in /admin → «سجل المصادر».
   Admin only: functions/_lib/admin.js checks the session and the admin mailbox before calling these, and writes every decision to
   admin_audit. ADDITIVE: the existing intel_sources registry, its 13 categories and the World Bank collection are untouched.
   Nothing here collects, registers, subscribes, pays, signs or sends anything. A decision is a record of the management's choice.
   GET  /api/me/admin/intel/registry[?country=&access=&own=]   the reviewed private-sector sources, with their open flags
   GET  /api/me/admin/intel/registry/summary                    counts by country, access status, source type and ownership
   GET  /api/me/admin/intel/approvals[?state=]                  the management approval queue (+ the EXCLUDED_GOVERNMENT list count)
   GET  /api/me/admin/intel/exclusions                          the government sources kept for review (EXCLUDED_GOVERNMENT)
   POST /api/me/admin/intel/registry/<id>/ownership {decision: private|state_owned|government|pending, note}
   POST /api/me/admin/intel/approvals/<id> {state: approved|refused|on_hold|pending, legal_entity?, documents?, fees?, note}
   POST /api/me/admin/intel/flags {ref, kind, state: resolved|dismissed|open, note} */
import { ApiError, now, line } from "./db.js";

/* the 8 access statuses of a source */
export const ACCESS = Object.freeze(["PUBLIC_AUTOMATED", "OFFICIAL_API", "RSS_FEED", "AUTHORIZED_ACCOUNT", "PAID_LICENSE", "PARTNERSHIP_REQUIRED", "MANUAL_VERIFICATION", "INACTIVE"]);
/* the 4 source types */
export const TYPES = Object.freeze(["public", "supplier_portal", "paid_database", "buyer_company"]);
export const OWNERSHIP = Object.freeze(["PRIVATE_VERIFIED", "PRIVATE_LISTED_MAJORITY", "STATE_OWNED_REVIEW", "EXCLUDED_GOVERNMENT", "UNKNOWN"]);
export const DECISIONS = Object.freeze(["pending", "private", "state_owned", "government"]);
export const APPROVAL_STATES = Object.freeze(["pending", "approved", "refused", "on_hold"]);
export const FLAG_KINDS = Object.freeze(["registration_not_rfq", "possible_duplicate", "dead_link"]);
export const FLAG_STATES = Object.freeze(["open", "resolved", "dismissed"]);
export const COUNTRIES = Object.freeze(["SA", "EG", "AE", "QA", "OM", "KW"]);
/* the only ways a source may ever be read by a machine, and what each needs from the management first */
const MACHINE = { PUBLIC_AUTOMATED: null, RSS_FEED: null, OFFICIAL_API: "api_licence" };
const ID = /^[A-Za-z0-9._-]{1,80}$/;

/* May this source be collected automatically? Every condition must hold; in this phase collect_enabled is 0 for every source, so
   the answer is always false until a later, approved phase turns a validated connector on. */
export function collectAllowed(src, { excluded = false, approvals = [] } = {}) {
  if (!src || excluded) return false;
  if (src.ownership_decision !== "private") return false;                 // only after the management verified the owner
  if (src.ownership === "EXCLUDED_GOVERNMENT") return false;           // government: never, whatever else is set
  if (!Object.prototype.hasOwnProperty.call(MACHINE, src.access_status)) return false; // accounts, paid, partnership, manual, inactive: never
  if (Number(src.terms_validated) !== 1 || Number(src.collect_enabled) !== 1) return false;
  if (src.source_type === "supplier_portal") return false;                // a registration page is never a source of RFQs
  const need = MACHINE[src.access_status];
  if (need && !approvals.some((a) => a.source_id === src.id && a.kind === need && a.state === "approved")) return false;
  return true;
}

const pick = (v, list, dflt = "") => (list.includes(v) ? v : dflt);
const parse = (s) => { try { const v = JSON.parse(s || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } };

export async function registryList(env, url) {
  const where = [], args = [];
  const c = pick(url.searchParams.get("country"), COUNTRIES), a = pick(url.searchParams.get("access"), ACCESS), o = pick(url.searchParams.get("own"), DECISIONS);
  if (c) { where.push("country = ?"); args.push(c); }
  if (a) { where.push("access_status = ?"); args.push(a); }
  if (o) { where.push("ownership_decision = ?"); args.push(o); }
  const sql = "SELECT * FROM intel_private_sources" + (where.length ? " WHERE " + where.join(" AND ") : "") + " ORDER BY country, name LIMIT 500";
  const rows = (await env.DB.prepare(sql).bind(...args).all()).results || [];
  const flags = (await env.DB.prepare("SELECT ref, kind, detail, state FROM intel_source_flags WHERE ref LIKE 'pv-%' AND state = 'open'").all()).results || [];
  const ex = new Set(((await env.DB.prepare("SELECT ref FROM intel_source_exclusions WHERE origin = 'private_review'").all()).results || []).map((r) => r.ref));
  const ap = (await env.DB.prepare("SELECT source_id, kind, state FROM intel_approvals WHERE state = 'approved'").all()).results || [];
  const fl = {};
  for (const f of flags) (fl[f.ref] = fl[f.ref] || []).push(f);
  return { ok: true, items: rows.map((r) => ({ ...r, activities: parse(r.activities), flags: fl[r.id] || [], excluded: ex.has(r.id), collect_allowed: collectAllowed(r, { excluded: ex.has(r.id), approvals: ap }) })) };
}

export async function registrySummary(env) {
  const q = async (sql) => (await env.DB.prepare(sql).all()).results || [];
  return {
    ok: true,
    by_country: await q("SELECT country, COUNT(*) AS n, SUM(status = 'ACTIVE') AS active, SUM(ownership = 'STATE_OWNED_REVIEW') AS state_review, SUM(ownership_decision = 'private') AS private_ok FROM intel_private_sources GROUP BY country ORDER BY country"),
    by_access: await q("SELECT access_status AS k, COUNT(*) AS n FROM intel_private_sources GROUP BY access_status ORDER BY n DESC"),
    by_type: await q("SELECT source_type AS k, COUNT(*) AS n FROM intel_private_sources GROUP BY source_type ORDER BY n DESC"),
    by_decision: await q("SELECT ownership_decision AS k, COUNT(*) AS n FROM intel_private_sources GROUP BY ownership_decision"),
    flags: await q("SELECT kind AS k, state, COUNT(*) AS n FROM intel_source_flags GROUP BY kind, state"),
    approvals: await q("SELECT state AS k, COUNT(*) AS n FROM intel_approvals GROUP BY state"),
    excluded_government: Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM intel_source_exclusions").first()).n) || 0,
    collecting: 0
  };
}

export async function approvalList(env, url) {
  const st = pick(url.searchParams.get("state"), APPROVAL_STATES, "pending");
  const rows = (await env.DB.prepare("SELECT a.*, s.name, s.country, s.ownership, s.ownership_decision, s.access_status FROM intel_approvals a LEFT JOIN intel_private_sources s ON s.id = a.source_id WHERE a.state = ? ORDER BY s.country, s.name LIMIT 500").bind(st).all()).results || [];
  const n = (await env.DB.prepare("SELECT state, COUNT(*) AS n FROM intel_approvals GROUP BY state").all()).results || [];
  const counts = { pending: 0, approved: 0, refused: 0, on_hold: 0 };
  for (const r of n) if (counts[r.state] !== undefined) counts[r.state] = Number(r.n) || 0;
  return { ok: true, state: st, counts, items: rows };
}

export async function exclusionList(env) {
  const rows = (await env.DB.prepare("SELECT ref, origin, status, name, country, url FROM intel_source_exclusions ORDER BY country, name").all()).results || [];
  return { ok: true, items: rows };
}

export async function setOwnership(env, actor, id, body, nowIso = now()) {
  if (!ID.test(String(id || ""))) throw new ApiError(400, "bad_id", "رقم غير صحيح / bad id");
  const decision = pick(body && body.decision, DECISIONS);
  if (!decision) throw new ApiError(400, "bad_decision", "قرار غير معروف / unknown decision");
  const note = line(body && body.note, 500);
  if (decision === "private" && note.length < 3) throw new ApiError(400, "need_evidence", "اكتب دليل الملكية (رابط أو مستند) قبل اعتماد المصدر كقطاع خاص / write the ownership evidence first");
  const before = await env.DB.prepare("SELECT id, ownership, ownership_decision, ownership_decided_by, ownership_decided_at, notes FROM intel_private_sources WHERE id = ?").bind(id).first();
  if (!before) throw new ApiError(404, "not_found", "غير موجود / not found");
  const ex = await env.DB.prepare("SELECT ref FROM intel_source_exclusions WHERE ref = ?").bind(id).first();
  if (ex && decision === "private") throw new ApiError(409, "excluded_government", "هذا المصدر حكومي ومستبعد / this is an excluded government source");
  const notes = note ? (before.notes ? before.notes + "\n" : "") + nowIso.slice(0, 10) + " " + actor + ": " + note : before.notes;
  await env.DB.prepare("UPDATE intel_private_sources SET ownership_decision = ?, ownership_decided_by = ?, ownership_decided_at = ?, notes = ?, updated_at = ? WHERE id = ?")
    .bind(decision, decision === "pending" ? "" : actor, decision === "pending" ? "" : nowIso, notes, nowIso, id).run();
  return { before, after: { id, ownership_decision: decision, ownership_decided_by: actor, note } };
}

export async function setApproval(env, actor, id, body, nowIso = now()) {
  if (!ID.test(String(id || ""))) throw new ApiError(400, "bad_id", "رقم غير صحيح / bad id");
  const state = pick(body && body.state, APPROVAL_STATES);
  if (!state) throw new ApiError(400, "bad_state", "حالة غير معروفة / unknown state");
  const before = await env.DB.prepare("SELECT a.*, s.ownership_decision FROM intel_approvals a LEFT JOIN intel_private_sources s ON s.id = a.source_id WHERE a.id = ?").bind(id).first();
  if (!before) throw new ApiError(404, "not_found", "غير موجود / not found");
  if (state === "approved" && before.ownership_decision !== "private")
    throw new ApiError(409, "ownership_first", "اعتمد ملكية المصدر كقطاع خاص أولاً / confirm the source's private ownership first");
  const f = (k, n) => (body && typeof body[k] === "string" ? line(body[k], n) : before[k]);
  const after = { id, state, legal_entity: f("legal_entity", 200), documents: f("documents", 500), fees: f("fees", 200), note: line(body && body.note, 500) || before.note, decided_by: state === "pending" ? "" : actor, decided_at: state === "pending" ? "" : nowIso };
  await env.DB.prepare("UPDATE intel_approvals SET state = ?, legal_entity = ?, documents = ?, fees = ?, note = ?, decided_by = ?, decided_at = ? WHERE id = ?")
    .bind(after.state, after.legal_entity, after.documents, after.fees, after.note, after.decided_by, after.decided_at, id).run();
  return { before, after };
}

export async function setFlag(env, actor, body, nowIso = now()) {
  const ref = String((body && body.ref) || ""), kind = pick(body && body.kind, FLAG_KINDS), state = pick(body && body.state, FLAG_STATES);
  if (!ID.test(ref) || !kind || !state) throw new ApiError(400, "bad_flag", "بيانات غير صحيحة / bad flag");
  const before = await env.DB.prepare("SELECT ref, kind, state, note FROM intel_source_flags WHERE ref = ? AND kind = ?").bind(ref, kind).first();
  if (!before) throw new ApiError(404, "not_found", "غير موجود / not found");
  const note = line(body && body.note, 500);
  await env.DB.prepare("UPDATE intel_source_flags SET state = ?, decided_by = ?, decided_at = ?, note = ? WHERE ref = ? AND kind = ?")
    .bind(state, state === "open" ? "" : actor, state === "open" ? "" : nowIso, note || before.note, ref, kind).run();
  return { before, after: { ref, kind, state, note } };
}
