-- The Industrial Intelligence Center, regional networks (owner 2026-12-12: Made in Middle East, Africa, Asia, Europe, Americas; the
-- Middle East is the pilot). Additive only (deploy/check_schema.py). Seeded by schema/seed-intel-regions.sql (tools/intel_sources.py
-- from config/regions.json and config/intel-access.json). No page or API reads these tables yet.
CREATE TABLE IF NOT EXISTS intel_regions (
  key         TEXT PRIMARY KEY,                    -- middle_east | africa | asia | europe | americas
  name_ar     TEXT NOT NULL DEFAULT '',
  name_en     TEXT NOT NULL DEFAULT '',
  pilot       INTEGER NOT NULL DEFAULT 0,          -- 1 = the region being built first
  sort        INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS intel_countries (
  code        TEXT PRIMARY KEY,                    -- ISO 3166-1 alpha-2, the same code as intel_source_meta.country
  name_en     TEXT NOT NULL DEFAULT '',
  name_ar     TEXT NOT NULL DEFAULT '',
  gcc         INTEGER NOT NULL DEFAULT 0           -- 1 = one of the six GCC countries
);
CREATE TABLE IF NOT EXISTS intel_country_regions (
  country     TEXT NOT NULL,                       -- intel_countries.code
  region      TEXT NOT NULL,                       -- intel_regions.key (a country can sit in two, as the owner's sheets list it)
  priority    TEXT NOT NULL DEFAULT 'expansion',   -- first | expansion, as the owner's sheet ranks it
  PRIMARY KEY (country, region)
);
CREATE INDEX IF NOT EXISTS intel_country_regions_region ON intel_country_regions (region, priority);
CREATE TABLE IF NOT EXISTS intel_source_regions (
  source_id    TEXT NOT NULL,                      -- intel_sources.id
  region       TEXT NOT NULL,                      -- intel_regions.key
  sheet_name   TEXT NOT NULL DEFAULT '',           -- the name and link the owner's regional sheet gives
  sheet_url    TEXT NOT NULL DEFAULT '',
  sheet_status TEXT NOT NULL DEFAULT '',           -- the sheet's verification status, copied as it is; never means active
  PRIMARY KEY (source_id, region)
);
-- Who sees what (config/intel-access.json): a plan sees a record when its country is in one of the plan's scopes
-- (gcc | a region key | world). The server checks it before anything reaches a member; visitors see nothing.
CREATE TABLE IF NOT EXISTS intel_plan_access (
  plan        TEXT NOT NULL,                       -- visitor | profile | basic | premium | partner | strategic
  scope       TEXT NOT NULL,                       -- gcc | middle_east | africa | asia | europe | americas | world
  PRIMARY KEY (plan, scope)
);
