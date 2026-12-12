// /api/intel/opps — the Industrial Intelligence Center's members-only opportunities (functions/_lib/intel-opps.js).
// More specific than functions/api/[[path]].js; anything else under /api/intel is not found.
import { handleIntelOpps } from "../../_lib/intel-opps.js";
import { err } from "../../_lib/auth.js";
export const onRequest = ({ request, env }) => (new URL(request.url).pathname.replace(/\/+$/, "") === "/api/intel/opps" ? handleIntelOpps(request, env) : err(404, "not_found", "not found"));
