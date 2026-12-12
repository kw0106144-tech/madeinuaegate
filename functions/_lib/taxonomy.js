/* The industrial taxonomy of the Industrial Intelligence Center (config/taxonomy.json, owner 2026-12-11): which sector keys a text
   (a free-text sector, a title, a product) belongs to, and the HS chapters of those keys.
     sectorsOf(text) -> ["metals", "safety_security", ...]     hsOf(keys) -> ["73", "84", ...]
   Arabic is normalised (hamza forms, taa marbuta, alef maqsura, diacritics, tatweel); a word matches at the start of a word of the text,
   and Arabic may carry و / ف and ال / لل / بال in front. A word that starts with ال must carry it; a word ending in $ must be whole. */
import TAX from "./taxonomy-data.js";

export const TAXONOMY = TAX;
export function norm(s) {
  return String(s == null ? "" : s).toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function wordRx(w, ar) {
  const whole = w.endsWith("$"), n = norm(whole ? w.slice(0, -1) : w), end = whole ? "(?=\\s|$)" : "";
  if (!ar) return new RegExp("(?:^|\\s)" + esc(n) + end);
  if (n.startsWith("ال")) return new RegExp("(?:^|\\s)(?:و|ف|ب)?(?:ال|لل)?" + esc(n) + end);
  return new RegExp("(?:^|\\s)(?:و|ف)?(?:ال|لل|بال)?" + esc(n) + end);
}
const RULES = TAX.sectors.map(s => ({ key: s.key, rx: s.words_ar.map(w => wordRx(w, true)).concat(s.words_en.map(w => wordRx(w, false))) }));
const HS = Object.fromEntries(TAX.sectors.map(s => [s.key, s.hs]));
export const SECTOR_KEYS = Object.freeze(TAX.sectors.map(s => s.key));

export function sectorsOf(text) {
  const t = norm(text);
  if (!t) return [];
  return RULES.filter(r => r.rx.some(x => x.test(t))).map(r => r.key);
}
export function hsOf(keys) {
  const out = new Set();
  (keys || []).forEach(k => (HS[k] || []).forEach(h => out.add(h)));
  return [...out].sort();
}
// The owner's 23 sectors (groups, each on one or more sector keys) and product groups (products + the specification a request states).
export const GROUPS = Object.freeze(TAX.groups || []);
export const PRODUCTS = Object.freeze(TAX.products || []);
export function groupsOf(keys) {
  const ks = new Set(keys || []);
  return GROUPS.filter(g => g.sectors.some(k => ks.has(k))).map(g => g.key);
}
export function productsOf(sectorKey) {
  return PRODUCTS.filter(p => p.sector === sectorKey);
}
export function sectorName(key, lang) {
  const s = TAX.sectors.find(x => x.key === key);
  return s ? (lang === "en" ? s.en : s.ar) : "";
}
