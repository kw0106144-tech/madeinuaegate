/* The team's review of the Industrial Intelligence Center's records (/admin → «مراجعة الفرص»). A collected record stays 'pending' and
   no member sees it until somebody of the team opens its source, checks it, and publishes it; or refuses it. Admin only (admin.js
   checks the session and the admin mailbox before calling these). The team sees the source address here, because checking against
   the source is the point; members never do (intel-opps.js).
   GET  /api/me/admin/intel[?review=pending|published|refused]   the latest 200 records of that review state
   POST /api/me/admin/intel/<id>/publish                          checked with the source: published, verified today
   POST /api/me/admin/intel/<id>/refuse                           not published */
import { ApiError, now } from "./db.js";
import { CREDIT } from "./intel-opps.js";

export const REVIEWS = Object.freeze(["pending", "published", "refused"]);
const ID = /^[A-Za-z0-9._-]{1,80}$/;

export async function reviewList(env, url) {
  const review = REVIEWS.includes(url.searchParams.get("review")) ? url.searchParams.get("review") : "pending";
  const rows = (await env.DB.prepare("SELECT o.id, o.kind, o.source_id, o.ref, o.title_ar, o.title_en, o.entity_ar, o.entity_en, o.country, o.published, o.closing, o.source_url, o.summary_ar, o.summary_en, o.review, o.reviewed_by, o.created_at, o.updated_at, d.verify_state, d.verified_on FROM intel_opps o LEFT JOIN intel_opp_detail d ON d.opp_id = o.id WHERE o.review = ? AND o.hidden = 0 AND o.dedup_key NOT LIKE 'center|%' ORDER BY o.created_at DESC, o.id LIMIT 200").bind(review).all()).results || [];
  const n = await env.DB.prepare("SELECT review, COUNT(*) AS n FROM intel_opps WHERE hidden = 0 AND dedup_key NOT LIKE 'center|%' GROUP BY review").all();
  const counts = { pending: 0, published: 0, refused: 0 };
  for (const r of n.results || []) if (counts[r.review] !== undefined) counts[r.review] = Number(r.n) || 0;
  return { ok: true, review, counts, items: rows.map((r) => ({ ...r, credit: CREDIT[r.source_id] || "" })) };
}

export async function reviewSet(env, actor, id, action, nowIso = now()) {
  if (!ID.test(String(id || ""))) throw new ApiError(400, "bad_id", "رقم غير صحيح / bad id");
  const before = await env.DB.prepare("SELECT id, review, reviewed_by FROM intel_opps WHERE id = ?").bind(id).first();
  if (!before) throw new ApiError(404, "not_found", "غير موجود / not found");
  const review = action === "publish" ? "published" : "refused";
  await env.DB.prepare("UPDATE intel_opps SET review = ?, reviewed_by = ?, updated_at = ? WHERE id = ?").bind(review, actor, nowIso, id).run();
  if (review === "published") {
    /* publishing means the reviewer checked the record with its source today */
    await env.DB.prepare("INSERT INTO intel_opp_detail (opp_id, verify_state, verified_on, updated_at) VALUES (?, 'verified', ?, ?) ON CONFLICT(opp_id) DO UPDATE SET verify_state = 'verified', verified_on = excluded.verified_on, updated_at = excluded.updated_at").bind(id, nowIso.slice(0, 10), nowIso).run();
  }
  return { before, after: { id, review, reviewed_by: actor } };
}
