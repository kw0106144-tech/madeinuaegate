// /api/intel/opps — the members' full view (functions/_lib/intel-opps.js); /api/intel/public — what visitors see (intel-public.js).
// /api/intel/center/* — the Business & Procurement Intelligence Center (intel-center.js).
// More specific than functions/api/[[path]].js; anything else under /api/intel is not found.
import { handleIntelOpps } from "../../_lib/intel-opps.js";
import { handleIntelPublic } from "../../_lib/intel-public.js";
import { handleIntelCenter } from "../../_lib/intel-center.js";
import { err } from "../../_lib/auth.js";
export const onRequest = ({ request, env }) => {
  const p = new URL(request.url).pathname.replace(/\/+$/, "");
  if (p === "/api/intel/opps") return handleIntelOpps(request, env);
  if (p === "/api/intel/public") return handleIntelPublic(request, env);
  /* the Business & Procurement Intelligence Center (functions/_lib/intel-center.js) */
  if (p === "/api/intel/center" || p.startsWith("/api/intel/center/")) return handleIntelCenter(request, env);
  return err(404, "not_found", "not found");
};
