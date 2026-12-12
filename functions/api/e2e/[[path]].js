// /api/e2e/* — the end-to-end test of the procurement cycle, STAGING ONLY, synthetic data only (functions/_lib/e2e.js). 404 elsewhere.
import { handleE2E } from "../../_lib/e2e.js";
export const onRequest = ({ request, env }) => handleE2E(request, env);
