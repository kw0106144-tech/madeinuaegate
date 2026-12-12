// /api/taxonomy/* — the Made in master taxonomy v0.3, read only, staging only (functions/_lib/master-taxonomy.js).
import { handleMasterTaxonomy } from "../../_lib/master-taxonomy.js";
export const onRequest = ({ request, env }) => handleMasterTaxonomy(request, env);
