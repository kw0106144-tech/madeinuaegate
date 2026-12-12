-- The Industrial Intelligence Center, sources (owner 2026-12-12): what each source in intel_sources gives, how often it is read, and
-- how its last read went. A table of its own because the schema files are additive only (deploy/check_schema.py: no ALTER).
-- Seeded by schema/seed-intel-sources.sql (tools/intel_sources.py from config/intel-sources.json); the health columns are written by
-- the collection jobs and read by the admin dashboard (phase 6).
CREATE TABLE IF NOT EXISTS intel_source_meta (
  source_id       TEXT PRIMARY KEY,                -- intel_sources.id
  country         TEXT NOT NULL DEFAULT 'AE',      -- ISO 3166-1 alpha-2: one registry per country, searchable across the seven
  data_kind       TEXT NOT NULL DEFAULT '',        -- what the source gives (tenders, RFQs, projects, contractor profiles, statistics …)
  frequency       TEXT NOT NULL DEFAULT 'daily',   -- daily | weekly | monthly | subscription
  owner_sheet     INTEGER NOT NULL DEFAULT 0,      -- 1 = listed in the owner's own source sheet for this country
  owner_priority  TEXT NOT NULL DEFAULT '',        -- P0 | P1 | P2 as the owner's sheet ranks it
  sectors         TEXT NOT NULL DEFAULT '',        -- free text from the registry (taxonomy keys come from functions/_lib/taxonomy.js)
  last_run_at     TEXT NOT NULL DEFAULT '',        -- the last time a job read it (ISO 8601)
  last_ok_at      TEXT NOT NULL DEFAULT '',        -- the last read that succeeded
  last_error      TEXT NOT NULL DEFAULT '',        -- why the last read failed, empty when it succeeded
  last_count      INTEGER NOT NULL DEFAULT 0,      -- records found by the last successful read
  updated_at      TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS intel_source_meta_country ON intel_source_meta (country, frequency);
