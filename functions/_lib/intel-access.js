// Who sees the Industrial Intelligence Center (owner 2026-12-12): members only, by plan. Premium sees the GCC, partner (الشريك
// الأساسي) the GCC and Africa, strategic the whole world; visitors, profile and basic see nothing until the owner decides
// (config/intel-access.json). Every intel API, search, alert and report must filter its records with these before they leave the
// server. Separate from config/plans.json markets, which keep driving the existing pages.
import DATA from "./regions-data.js";

export const REGIONS = DATA.regions;
const COUNTRY = new Map(DATA.countries.map((c) => [c.code, c]));
const ALL = DATA.countries.map((c) => c.code);

// The scopes a plan has; an unknown or missing plan has none.
export function scopesOf(plan) {
  const s = Object.prototype.hasOwnProperty.call(DATA.access, plan || "") ? DATA.access[plan] : [];
  return [...s];
}

// May a member on this plan see a record from this country (ISO alpha-2)? An unknown country is never shown.
export function canSee(plan, country) {
  const c = COUNTRY.get(String(country || "").toUpperCase());
  if (!c) return false;
  for (const sc of scopesOf(plan)) {
    if (sc === "world") return true;
    if (sc === "gcc" && c.gcc) return true;
    if (c.regions.includes(sc)) return true;
  }
  return false;
}

// Every country a plan may see, sorted; for SQL filters (WHERE country IN (...)).
export function countriesFor(plan) {
  return ALL.filter((code) => canSee(plan, code)).sort();
}

// The countries of a region, as the owner's sheets list them.
export function countriesIn(region) {
  return DATA.countries.filter((c) => c.regions.includes(region)).map((c) => c.code).sort();
}
