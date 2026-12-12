-- The private-sector source registry (phase two of the private-sector plan, owner's approval 12 Dec 2026: «اعتمد وابدأ»).
-- ADDITIVE ONLY: the existing intel_sources registry, its 13 categories and every existing row stay exactly as they are.
-- Seeded from config/intel-private-sources.json by tools/intel_private.py (schema/seed-intel-private.sql, INSERT OR IGNORE),
-- so a decision the team records in /admin is never overwritten by a later deploy.
-- Nothing here collects anything: collect_enabled is 0 for every source, and functions/_lib/intel-private.js collectAllowed()
-- also needs the management's ownership decision, a permitted access method, validated terms and any licence approved.

-- One row per reviewed private-sector source (SA, EG, AE, QA, OM, KW): what was tested, when, and what was found.
CREATE TABLE IF NOT EXISTS intel_private_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  url TEXT NOT NULL DEFAULT '',                       -- the link that was tested
  final_url TEXT NOT NULL DEFAULT '',                 -- where it landed
  test_result TEXT NOT NULL DEFAULT '',
  inner_page TEXT NOT NULL DEFAULT '',                -- the inner page that was opened, and what it showed
  robots TEXT NOT NULL DEFAULT '',
  terms_note TEXT NOT NULL DEFAULT '',
  ownership TEXT NOT NULL DEFAULT 'UNKNOWN',          -- research result: PRIVATE_VERIFIED | PRIVATE_LISTED_MAJORITY | STATE_OWNED_REVIEW | EXCLUDED_GOVERNMENT | UNKNOWN
  ownership_evidence TEXT NOT NULL DEFAULT '',
  ownership_decision TEXT NOT NULL DEFAULT 'pending', -- the management's decision: pending | private | state_owned | government
  ownership_decided_by TEXT NOT NULL DEFAULT '',
  ownership_decided_at TEXT NOT NULL DEFAULT '',
  source_type TEXT NOT NULL DEFAULT 'public',         -- public | supplier_portal | paid_database | buyer_company
  access_status TEXT NOT NULL DEFAULT 'MANUAL_VERIFICATION', -- one of the 8 statuses (functions/_lib/intel-private.js ACCESS)
  access_note TEXT NOT NULL DEFAULT '',
  activities TEXT NOT NULL DEFAULT '[]',              -- JSON: [{type, seen, url}] — what the source actually publishes
  status TEXT NOT NULL DEFAULT '',                    -- ACTIVE | STALE | INACTIVE | UNREACHABLE (on last_verified)
  newest_item TEXT NOT NULL DEFAULT '',
  items_seen TEXT NOT NULL DEFAULT '',
  suitable TEXT NOT NULL DEFAULT '',                  -- no | partly
  reason TEXT NOT NULL DEFAULT '',
  recommendation TEXT NOT NULL DEFAULT '',
  terms_validated INTEGER NOT NULL DEFAULT 0,         -- 1 only after somebody read and accepted the terms for collection
  collect_enabled INTEGER NOT NULL DEFAULT 0,         -- never 1 in this phase
  last_verified TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS intel_private_sources_country ON intel_private_sources (country, access_status);

-- EXCLUDED_GOVERNMENT: government sources kept for review, never collected by the new private system.
-- ref is an intel_sources id (origin 'registry', that row stays untouched) or an intel_private_sources id (origin 'private_review').
CREATE TABLE IF NOT EXISTS intel_source_exclusions (
  ref TEXT PRIMARY KEY,
  origin TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'EXCLUDED_GOVERNMENT',
  name TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

-- Open questions on a source, for the team: a registration page listed as an RFQ source, a possible duplicate, a dead link.
-- A flag changes nothing by itself; the team closes it (resolved / dismissed) in /admin.
CREATE TABLE IF NOT EXISTS intel_source_flags (
  ref TEXT NOT NULL,
  kind TEXT NOT NULL,                                 -- registration_not_rfq | possible_duplicate | dead_link
  detail TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'open',                 -- open | resolved | dismissed
  decided_by TEXT NOT NULL DEFAULT '',
  decided_at TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  PRIMARY KEY (ref, kind)
);

-- The management's approval queue: an account registration, a subscription, a partnership or an API licence a source needs.
-- Approving records the decision only: nothing is registered, paid, signed or sent from here.
-- legal_entity, documents and fees stay empty until the management fills them in: never guessed.
CREATE TABLE IF NOT EXISTS intel_approvals (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  kind TEXT NOT NULL,                                 -- registration | subscription | partnership | api_licence
  url TEXT NOT NULL DEFAULT '',
  purpose TEXT NOT NULL DEFAULT '',
  legal_entity TEXT NOT NULL DEFAULT '',
  documents TEXT NOT NULL DEFAULT '',
  fees TEXT NOT NULL DEFAULT '',
  terms_note TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'pending',              -- pending | approved | refused | on_hold
  decided_by TEXT NOT NULL DEFAULT '',
  decided_at TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS intel_approvals_state ON intel_approvals (state, kind);
