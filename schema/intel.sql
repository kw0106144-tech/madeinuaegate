-- «مركز المعلومات والذكاء الصناعي» (Industrial Intelligence Center), phase 2 (owner decisions 2026-12-11):
--   1. no buyer phone / e-mail anywhere; no source link is shown to anyone: the source URL stays on the server (team and matching only),
--      and every detail beyond the teaser is for signed-in paying members;
--   4. a supply opportunity inferred by AI is shown to members labelled «تقدير، مش طلب مؤكد» (basis = 'ai_inferred') and members can
--      place a request on it (intel_requests).
-- Additive and idempotent (CREATE ... IF NOT EXISTS, INSERT OR IGNORE only; deploy/check_schema.py): applied on every deploy.
-- Until the code reads these tables they change nothing; removing the feature = removing the code (the tables stay, unused).

-- the source registry (seeded from config/intel-sources.json by schema/seed-intel-sources.sql)
CREATE TABLE IF NOT EXISTS intel_sources (
  id            TEXT PRIMARY KEY,                 -- stable slug, e.g. mof-federal-tenders
  name_ar       TEXT NOT NULL,
  name_en       TEXT NOT NULL,
  section       TEXT NOT NULL,                    -- gov | semi-gov | private-rfq | projects | procurement-news | international | industrial | contractors | statistics
  official_url  TEXT NOT NULL DEFAULT '',
  opps_url      TEXT NOT NULL DEFAULT '',
  public        TEXT NOT NULL DEFAULT 'no',       -- yes | partly | no: does it publish opportunities publicly
  access        TEXT NOT NULL DEFAULT '',         -- public web page | public API | login | paid subscription | not reachable
  registration  TEXT NOT NULL DEFAULT '',         -- none | free supplier registration | paid
  collect       TEXT NOT NULL DEFAULT 'manual',   -- auto (public list / API whose terms allow it) | link (read, never copied) | manual
  priority      INTEGER NOT NULL DEFAULT 3,       -- 1 high, 2 medium, 3 low
  in_daily      INTEGER NOT NULL DEFAULT 0,       -- 1 = the daily update already reads it (tools/daily_media)
  terms_note    TEXT NOT NULL DEFAULT '',
  notes         TEXT NOT NULL DEFAULT '',
  checked_on    TEXT NOT NULL DEFAULT '',         -- the day its page was last opened (YYYY-MM-DD)
  check_result  TEXT NOT NULL DEFAULT '',         -- opened | blocked: … | not found
  enabled       INTEGER NOT NULL DEFAULT 1,
  updated_at    TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS intel_sources_section ON intel_sources (section, priority);

-- one row per collection run of a source (who / when / how many new, duplicate, refused, and the error if any)
CREATE TABLE IF NOT EXISTS intel_jobs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id   TEXT NOT NULL,
  started_at  TEXT NOT NULL,
  finished_at TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'running',    -- running | ok | partial | failed
  found       INTEGER NOT NULL DEFAULT 0,
  added       INTEGER NOT NULL DEFAULT 0,
  duplicates  INTEGER NOT NULL DEFAULT 0,
  refused     INTEGER NOT NULL DEFAULT 0,
  error       TEXT NOT NULL DEFAULT '',
  run_by      TEXT NOT NULL DEFAULT ''            -- scheduler | the team member's mailbox
);
CREATE INDEX IF NOT EXISTS intel_jobs_source ON intel_jobs (source_id, started_at);

-- the unified opportunity. kind: gov-tender | semi-gov-tender | private-rfq | supply | project | award | intl | news (procurement news, owner 2026-12-12)
-- basis: 'source' = published by the source (confirmed) | 'ai_inferred' = estimated by AI from a project / tender (never confirmed)
CREATE TABLE IF NOT EXISTS intel_opps (
  id             TEXT PRIMARY KEY,
  kind           TEXT NOT NULL,
  basis          TEXT NOT NULL DEFAULT 'source',
  confidence     INTEGER NOT NULL DEFAULT 100,    -- 0..100; 'source' rows are 100
  source_id      TEXT NOT NULL DEFAULT '',
  ref            TEXT NOT NULL DEFAULT '',
  title_ar       TEXT NOT NULL,
  title_en       TEXT NOT NULL DEFAULT '',
  entity_ar      TEXT NOT NULL DEFAULT '',
  entity_en      TEXT NOT NULL DEFAULT '',
  market         TEXT NOT NULL DEFAULT 'local',   -- local | gulf | arab | africa | asia | europe | world
  country        TEXT NOT NULL DEFAULT 'AE',
  region_code    TEXT NOT NULL DEFAULT '',        -- AUH DXB SHJ AJM UAQ RAK FUJ
  sectors        TEXT NOT NULL DEFAULT '',        -- comma-separated keys of config/taxonomy.json
  hs             TEXT NOT NULL DEFAULT '',        -- comma-separated HS chapters
  summary_ar     TEXT NOT NULL DEFAULT '',
  summary_en     TEXT NOT NULL DEFAULT '',
  published      TEXT NOT NULL DEFAULT '',        -- YYYY-MM-DD
  closing        TEXT NOT NULL DEFAULT '',        -- YYYY-MM-DD ('' = none)
  value          REAL,
  currency       TEXT NOT NULL DEFAULT '',
  source_url     TEXT NOT NULL DEFAULT '',        -- server side only: never in a public answer (owner decision 1)
  derived_from   TEXT NOT NULL DEFAULT '',        -- for 'ai_inferred': the intel_opps / intel_projects id it was inferred from
  review         TEXT NOT NULL DEFAULT 'pending', -- pending | published | refused (the team reviews before publishing)
  reviewed_by    TEXT NOT NULL DEFAULT '',
  hidden         INTEGER NOT NULL DEFAULT 0,
  dedup_key      TEXT NOT NULL,                   -- normalised ref + entity, or title + entity
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS intel_opps_dedup ON intel_opps (dedup_key);
CREATE INDEX IF NOT EXISTS intel_opps_list ON intel_opps (review, hidden, kind, closing);
CREATE INDEX IF NOT EXISTS intel_opps_market ON intel_opps (market, closing);

-- projects (radar): stage, owner, main contractor, value only when the source publishes it
CREATE TABLE IF NOT EXISTS intel_projects (
  id             TEXT PRIMARY KEY,
  name_ar        TEXT NOT NULL,
  name_en        TEXT NOT NULL DEFAULT '',
  owner_ar       TEXT NOT NULL DEFAULT '',
  owner_en       TEXT NOT NULL DEFAULT '',
  contractor_ar  TEXT NOT NULL DEFAULT '',
  contractor_en  TEXT NOT NULL DEFAULT '',
  stage          TEXT NOT NULL DEFAULT '',        -- announced | design | tender | awarded | construction | completed
  market         TEXT NOT NULL DEFAULT 'local',
  country        TEXT NOT NULL DEFAULT 'AE',
  region_code    TEXT NOT NULL DEFAULT '',
  sectors        TEXT NOT NULL DEFAULT '',
  value          REAL,
  currency       TEXT NOT NULL DEFAULT '',
  latest_ar      TEXT NOT NULL DEFAULT '',
  latest_en      TEXT NOT NULL DEFAULT '',
  latest_date    TEXT NOT NULL DEFAULT '',
  source_id      TEXT NOT NULL DEFAULT '',
  source_url     TEXT NOT NULL DEFAULT '',        -- server side only
  review         TEXT NOT NULL DEFAULT 'pending',
  hidden         INTEGER NOT NULL DEFAULT 0,
  dedup_key      TEXT NOT NULL,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS intel_projects_dedup ON intel_projects (dedup_key);
CREATE INDEX IF NOT EXISTS intel_projects_stage ON intel_projects (review, hidden, stage);

-- opportunity -> member factory, with the score and the reason in both languages
CREATE TABLE IF NOT EXISTS intel_matches (
  opp_id      TEXT NOT NULL,
  member_id   TEXT NOT NULL,                      -- members.id
  score       INTEGER NOT NULL DEFAULT 0,         -- 0..100
  reason_ar   TEXT NOT NULL DEFAULT '',
  reason_en   TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  seen_at     TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (opp_id, member_id)
);
CREATE INDEX IF NOT EXISTS intel_matches_member ON intel_matches (member_id, score);

-- what a member saved
CREATE TABLE IF NOT EXISTS intel_saved (
  member_id   TEXT NOT NULL,
  opp_id      TEXT NOT NULL,
  note        TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  PRIMARY KEY (member_id, opp_id)
);

-- a member's request on an opportunity (owner decision 4: also on AI-estimated supply opportunities); handled by the team
CREATE TABLE IF NOT EXISTS intel_requests (
  id          TEXT PRIMARY KEY,
  opp_id      TEXT NOT NULL,
  member_id   TEXT NOT NULL,
  message     TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'new',        -- new | in_progress | answered | closed
  handled_by  TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS intel_requests_status ON intel_requests (status, created_at);
CREATE INDEX IF NOT EXISTS intel_requests_member ON intel_requests (member_id, created_at);

-- every notice sent about an opportunity: in the platform, e-mail, WhatsApp (only once the owner's WhatsApp account exists)
CREATE TABLE IF NOT EXISTS intel_notify (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id   TEXT NOT NULL,
  opp_id      TEXT NOT NULL,
  channel     TEXT NOT NULL,                      -- inapp | email | whatsapp
  status      TEXT NOT NULL DEFAULT 'queued',     -- queued | sent (only with the provider's id) | failed | skipped
  provider_id TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  sent_at     TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS intel_notify_once ON intel_notify (member_id, opp_id, channel);

-- the team's roles in the intelligence center (owner decision 6: names and mailboxes come from the owner)
CREATE TABLE IF NOT EXISTS admin_roles (
  email       TEXT PRIMARY KEY,                   -- lower-case mailbox
  role        TEXT NOT NULL,                      -- sources_manager | data_analyst | content_reviewer
  added_by    TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL
);
