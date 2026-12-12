/* The Made in master taxonomy v0.3 (owner 2026-12-12, Command 4): /api/taxonomy/*, READ ONLY, STAGING ONLY.
   The tables come from schema-staging/ (tools/master_taxonomy.py), which only the staging workflow applies. On any copy where
   STAGING is not "1" every path answers 404, so a merge to main cannot show the taxonomy on the live site before the owner approves it.

     stats      version, what it is approved for, counts by level and status, legacy rows by platform and match
     groups     the 20 groups and their sectors (level 1)
     node?id=   a node: names, path, children, related links, legacy codes mapped to it, what replaced it
     search?q=  nodes by Arabic or English name (active first)
     legacy?platform=&match=&q=&page=   the six platforms' old categories and the node each maps to (original labels kept)
     review     the per-record proposals waiting for the team, with their procurement source category (never a confirmed class)
     changes    the v0.3 change log

   Nothing here writes; the existing taxonomy (functions/_lib/taxonomy.js) and every existing feature are unchanged. */
import { ApiError, json, errOut, needDb } from "./db.js";

const PER = 50;
const ID_RE = /^(G\d{2}|S\d{3}(\.\d{2}){0,4})$/;
const PLATFORMS = ["UAE", "SA", "QA", "OM", "KW", "EG"];
const MATCHES = ["exact", "broader", "narrower", "partial", "none", "excluded"];
const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f%_\\]/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, max);
const all = async (db, sql, ...a) => (await db.prepare(sql).bind(...a).all()).results || [];
const one = async (db, sql, ...a) => db.prepare(sql).bind(...a).first();

const NODE_COLS = `n.id, n.parent_id, n.level, n.group_id, n.primary_sector_id, n.status, n.replaced_by, n.deprecated_in, n.approval_note, n.hs, n.isic,
  (SELECT name FROM tax_names WHERE node_id = n.id AND lang = 'ar') AS ar, (SELECT name FROM tax_names WHERE node_id = n.id AND lang = 'en') AS en`;

export const isStaging = env => String((env && env.STAGING) || "") === "1";

async function stats(db) {
  const version = await one(db, "SELECT version, status, approved_for, approved_by, approved_at, note FROM tax_versions ORDER BY version DESC LIMIT 1");
  const levels = await all(db, "SELECT level, status, COUNT(*) AS n FROM tax_nodes GROUP BY level, status ORDER BY level, status");
  const legacy = await all(db, "SELECT platform, match, COUNT(*) AS n FROM tax_legacy_map GROUP BY platform, match ORDER BY platform, match");
  const review = await all(db, "SELECT status, COUNT(*) AS n FROM tax_assignment_review GROUP BY status");
  const proc = await all(db, "SELECT source_category, COUNT(*) AS n FROM procurement_classification GROUP BY source_category");
  const aa = await one(db, "SELECT COUNT(*) AS n FROM tax_awarding_authority");
  return { version, levels, legacy, review, procurement: proc, awarding_authority: aa ? aa.n : 0 };
}

async function groups(db) {
  const g = await all(db, `SELECT g.id, g.sort_order, (SELECT name FROM tax_names WHERE node_id = g.id AND lang = 'ar') AS ar,
    (SELECT name FROM tax_names WHERE node_id = g.id AND lang = 'en') AS en FROM tax_groups g ORDER BY g.sort_order`);
  const s = await all(db, `SELECT ${NODE_COLS} FROM tax_nodes n WHERE n.level = 1 ORDER BY n.id`);
  return { groups: g.map(x => ({ ...x, sectors: s.filter(y => y.group_id === x.id) })) };
}

async function node(db, id) {
  if (!ID_RE.test(id)) throw new ApiError(400, "bad_id", "رمز غير صالح / invalid id");
  if (/^G\d{2}$/.test(id)) {
    const g = await one(db, "SELECT id FROM tax_groups WHERE id = ?", id);
    if (!g) throw new ApiError(404, "not_found", "غير موجود / not found");
    const names = await all(db, "SELECT lang, name FROM tax_names WHERE node_id = ?", id);
    const children = await all(db, `SELECT ${NODE_COLS} FROM tax_nodes n WHERE n.level = 1 AND n.group_id = ? ORDER BY n.id`, id);
    return { node: { id, level: 0, ar: (names.find(x => x.lang === "ar") || {}).name, en: (names.find(x => x.lang === "en") || {}).name }, path: [], children, related: [], legacy: [] };
  }
  const n = await one(db, `SELECT ${NODE_COLS}, (SELECT description FROM tax_names WHERE node_id = n.id AND lang = 'ar') AS description_ar,
    (SELECT description FROM tax_names WHERE node_id = n.id AND lang = 'en') AS description_en,
    (SELECT name_original FROM tax_names WHERE node_id = n.id AND lang = 'ar') AS ar_original FROM tax_nodes n WHERE n.id = ?`, id);
  if (!n) throw new ApiError(404, "not_found", "غير موجود / not found");
  const path = [];
  let p = n.parent_id;
  for (let i = 0; p && i < 6; i++) {
    const x = /^G\d{2}$/.test(p)
      ? await one(db, "SELECT id, 0 AS level, (SELECT name FROM tax_names WHERE node_id = ? AND lang = 'ar') AS ar, (SELECT name FROM tax_names WHERE node_id = ? AND lang = 'en') AS en, NULL AS parent_id FROM tax_groups WHERE id = ?", p, p, p)
      : await one(db, `SELECT ${NODE_COLS} FROM tax_nodes n WHERE n.id = ?`, p);
    if (!x) break;
    path.unshift({ id: x.id, level: x.level, ar: x.ar, en: x.en });
    p = x.parent_id;
  }
  const children = await all(db, `SELECT ${NODE_COLS}, (SELECT COUNT(*) FROM tax_nodes c WHERE c.parent_id = n.id) AS kids FROM tax_nodes n WHERE n.parent_id = ? ORDER BY n.sort_order`, id);
  const related = await all(db, `SELECT r.related_id AS id, r.kind, COALESCE((SELECT name FROM tax_names WHERE node_id = r.related_id AND lang = 'ar'), r.related_id) AS ar,
    (SELECT name FROM tax_names WHERE node_id = r.related_id AND lang = 'en') AS en FROM tax_related r WHERE r.node_id = ? ORDER BY r.kind, r.related_id`, id);
  const legacy = await all(db, "SELECT platform, list, legacy_key, legacy_ref, legacy_label_en, match, record_count FROM tax_legacy_map WHERE node_id = ? ORDER BY platform, list LIMIT 200", id);
  const replaces = await all(db, `SELECT ${NODE_COLS} FROM tax_nodes n WHERE n.replaced_by = ? ORDER BY n.id`, id);
  return { node: n, path, children, related, legacy, replaces };
}

async function search(db, url) {
  const q = clean(url.searchParams.get("q"), 60);
  if (q.length < 2) throw new ApiError(400, "short_query", "اكتب حرفين على الأقل / type at least two letters");
  const like = "%" + q + "%";
  const rows = await all(db, `SELECT DISTINCT ${NODE_COLS} FROM tax_names t JOIN tax_nodes n ON n.id = t.node_id
    WHERE t.name LIKE ? OR t.name_original LIKE ? ORDER BY (n.status = 'deprecated'), n.level, n.id LIMIT ${PER}`, like, like);
  return { q, results: rows };
}

async function legacy(db, url) {
  const platform = String(url.searchParams.get("platform") || "").toUpperCase(), match = String(url.searchParams.get("match") || "");
  const q = clean(url.searchParams.get("q"), 60), page = Math.min(Math.max(parseInt(url.searchParams.get("page"), 10) || 1, 1), 200);
  const w = [], a = [];
  if (platform) { if (!PLATFORMS.includes(platform)) throw new ApiError(400, "bad_platform", "منصة غير معروفة / unknown platform"); w.push("m.platform = ?"); a.push(platform); }
  if (match) { if (!MATCHES.includes(match)) throw new ApiError(400, "bad_match", "نوع ربط غير معروف / unknown match"); w.push("m.match = ?"); a.push(match); }
  if (q) { w.push("(m.legacy_key LIKE ? OR m.legacy_label_en LIKE ? OR m.legacy_ref LIKE ?)"); a.push("%" + q + "%", "%" + q + "%", "%" + q + "%"); }
  const where = w.length ? "WHERE " + w.join(" AND ") : "";
  const total = (await one(db, `SELECT COUNT(*) AS n FROM tax_legacy_map m ${where}`, ...a)).n;
  const rows = await all(db, `SELECT m.platform, m.list, m.legacy_key, m.legacy_ref, m.legacy_label_en, m.record_count, m.node_id, m.other_node_ids,
    m.group_hint, m.match, m.awarding_authority_code, m.note, (SELECT name FROM tax_names WHERE node_id = m.node_id AND lang = 'ar') AS node_ar,
    (SELECT name FROM tax_names WHERE node_id = m.node_id AND lang = 'en') AS node_en FROM tax_legacy_map m ${where}
    ORDER BY m.platform, m.list, m.legacy_key LIMIT ${PER} OFFSET ${(page - 1) * PER}`, ...a);
  return { total, page, per: PER, rows };
}

async function review(db) {
  const rows = await all(db, `SELECT r.entity_type, r.entity_id, r.proposed_node_id, r.related_ids, r.status, r.confidence, r.basis, r.evidence, r.reasoning, r.flag,
    r.title, r.posted, r.deadline, r.original_category, (SELECT name FROM tax_names WHERE node_id = r.proposed_node_id AND lang = 'ar') AS node_ar,
    p.source_category, p.buyer_ownership, p.status AS source_status FROM tax_assignment_review r
    LEFT JOIN procurement_classification p ON p.entity_type = r.entity_type AND p.entity_id = r.entity_id ORDER BY r.status DESC, r.entity_id`);
  const categories = await all(db, "SELECT code, name_ar, name_en, ownership, note FROM proc_source_categories ORDER BY rowid");
  return { rows, categories };
}

export async function handleMasterTaxonomy(request, env) {
  try {
    if (!isStaging(env)) return json(404, { error: "not found", code: "not_found" });
    if (request.method !== "GET") return json(405, { error: "GET only", code: "method" });
    const db = needDb(env), url = new URL(request.url), p = url.pathname.replace(/\/+$/, "").replace(/^\/api\/taxonomy/, "") || "/stats";
    if (p === "/stats") return json(200, await stats(db));
    if (p === "/groups") return json(200, await groups(db));
    if (p === "/node") return json(200, await node(db, String(url.searchParams.get("id") || "")));
    if (p === "/search") return json(200, await search(db, url));
    if (p === "/legacy") return json(200, await legacy(db, url));
    if (p === "/review") return json(200, await review(db));
    if (p === "/changes") return json(200, { rows: await all(db, "SELECT id, node_id, action, old_value, new_value, at, version FROM tax_changelog ORDER BY id") });
    return json(404, { error: "not found", code: "not_found" });
  } catch (e) { return errOut(e, "taxonomy"); }
}
