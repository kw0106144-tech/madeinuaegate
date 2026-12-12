-- «مركز Made in للمعلومات التجارية والمشتريات» (Business & Procurement Intelligence Center), owner's COMMAND 1, 12 Dec 2026.
-- ADDITIVE ONLY: every existing table, row and page stays as it is. The center reuses intel_opps / intel_opp_detail (private RFQs and
-- project supply needs) and intel_projects (projects); the tables below hold what had no home: the private buyers, the procurement
-- platforms, the project details, the record history, the factories' connection requests and the team's outreach track.
-- Seeded by tools/intel_center.py (schema/seed-intel-center.sql, INSERT OR IGNORE): a decision the team records in /admin is never
-- overwritten by a later deploy. Who sees what: functions/_lib/intel-center.js with config/intel-center.json.

-- The private buyers directory: one row per company, with where every fact came from and when it was checked.
-- buyer_status: potential (researched, never contacted) | verified (the management confirmed the company joined or trades with Made in).
-- ownership_review: clear | pending (a state stake, a weak ownership source, or not proved private: hidden from members until decided).
CREATE TABLE IF NOT EXISTS intel_buyers (
  id TEXT PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  sector TEXT NOT NULL DEFAULT '',                    -- contracting | manufacturing | real_estate | oil_energy | hospitality | project_mgmt | logistics | food_retail | telecom_tech
  buyer_type TEXT NOT NULL DEFAULT 'company',
  activity TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  products_bought TEXT NOT NULL DEFAULT '',           -- only what the company itself states
  supply_sectors TEXT NOT NULL DEFAULT '',            -- taxonomy keys a buyer of this kind usually needs: an ESTIMATE, labelled so
  procurement_url TEXT NOT NULL DEFAULT '',
  registration_url TEXT NOT NULL DEFAULT '',
  rfq_page_url TEXT NOT NULL DEFAULT '',
  procurement_email TEXT NOT NULL DEFAULT '',         -- only a procurement contact the company publishes on its own site
  procurement_phone TEXT NOT NULL DEFAULT '',
  contact_note TEXT NOT NULL DEFAULT '',
  contact_source_url TEXT NOT NULL DEFAULT '',
  access_class TEXT NOT NULL DEFAULT 'NO_PUBLIC_PROCUREMENT_ACCESS', -- ACTIVE_RFQ_ACCESS | BUYER_INVITATION_REQUIRED | SUPPLIER_REGISTRATION | DIRECT_PROCUREMENT_CONTACT | NO_PUBLIC_PROCUREMENT_ACCESS
  procurement_system TEXT NOT NULL DEFAULT '',
  accepts_new_suppliers TEXT NOT NULL DEFAULT 'not_checked', -- yes_stated | invitation_only | not_stated | not_checked
  receives_quotes TEXT NOT NULL DEFAULT 'not_checked',       -- stated | not_stated | not_checked
  system_sends_rfqs TEXT NOT NULL DEFAULT 'not_checked',     -- stated | not_stated | not_checked
  ownership TEXT NOT NULL DEFAULT 'UNKNOWN',
  ownership_list TEXT NOT NULL DEFAULT 'private',     -- private | state_review | ownership_unverified
  ownership_review TEXT NOT NULL DEFAULT 'pending',   -- clear | pending
  ownership_note TEXT NOT NULL DEFAULT '',
  ownership_evidence_url TEXT NOT NULL DEFAULT '',
  group_note TEXT NOT NULL DEFAULT '',
  same_as TEXT NOT NULL DEFAULT '',
  priority_rank INTEGER NOT NULL DEFAULT 0,           -- 1..50 = the management's target list, 0 = not on it
  partnership_approach TEXT NOT NULL DEFAULT '',
  buyer_status TEXT NOT NULL DEFAULT 'potential',     -- potential | verified
  verified_by TEXT NOT NULL DEFAULT '',
  verified_at TEXT NOT NULL DEFAULT '',
  member_id TEXT NOT NULL DEFAULT '',                 -- members.id once the company has its own account
  source_url TEXT NOT NULL DEFAULT '',                -- the page the record came from (team only)
  evidence_quote TEXT NOT NULL DEFAULT '',
  collected_on TEXT NOT NULL DEFAULT '',
  verified_on TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  review TEXT NOT NULL DEFAULT 'pending',             -- pending | published | refused
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS intel_buyers_list ON intel_buyers (review, hidden, country, sector);
CREATE INDEX IF NOT EXISTS intel_buyers_rank ON intel_buyers (priority_rank);

-- Procurement platforms (SAP Ariba, Oracle iSupplier, …): what they are, how a supplier gets in, and which buyers use them, as evidenced.
CREATE TABLE IF NOT EXISTS intel_platforms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT NOT NULL DEFAULT '',
  countries TEXT NOT NULL DEFAULT '',
  request_types TEXT NOT NULL DEFAULT '',
  real_rfqs TEXT NOT NULL DEFAULT '',
  registration TEXT NOT NULL DEFAULT '',
  registration_url TEXT NOT NULL DEFAULT '',
  access_conditions TEXT NOT NULL DEFAULT '',
  fee TEXT NOT NULL DEFAULT '',
  integration TEXT NOT NULL DEFAULT '',
  terms_on_reuse TEXT NOT NULL DEFAULT '',
  verified_on TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  review TEXT NOT NULL DEFAULT 'pending',
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS intel_platform_users (
  platform_id TEXT NOT NULL,
  company TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '',
  ownership TEXT NOT NULL DEFAULT '',
  buyer_id TEXT NOT NULL DEFAULT '',                  -- intel_buyers.id when the company is in the directory
  evidence_url TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (platform_id, company)
);

-- What intel_projects has no column for: city, type, the stage's own source and date, the contractor's documentation, the value's source.
CREATE TABLE IF NOT EXISTS intel_project_detail (
  project_id TEXT PRIMARY KEY,                        -- intel_projects.id
  city TEXT NOT NULL DEFAULT '',
  project_type TEXT NOT NULL DEFAULT '',
  owner_ownership TEXT NOT NULL DEFAULT '',
  owner_flag TEXT NOT NULL DEFAULT '',                -- a state-linked owner or client, for the management's review
  stage_text TEXT NOT NULL DEFAULT '',                -- the stage as the source words it
  stage_source_url TEXT NOT NULL DEFAULT '',
  stage_source_date TEXT NOT NULL DEFAULT '',
  stage_verified TEXT NOT NULL DEFAULT '',
  contractor_documented TEXT NOT NULL DEFAULT '',
  contractor_source_url TEXT NOT NULL DEFAULT '',
  value_text TEXT NOT NULL DEFAULT '',                -- only a value the source publishes
  value_source_url TEXT NOT NULL DEFAULT '',
  verified_on TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

-- The history of every center record: imported, published, verified, ownership decided, hidden … (who, when, before / after).
CREATE TABLE IF NOT EXISTS intel_record_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_type TEXT NOT NULL,                          -- buyer | rfq | project | supply | platform | connection
  record_id TEXT NOT NULL,
  action TEXT NOT NULL,                               -- imported | review | buyer_status | ownership | hidden | outreach | note
  actor TEXT NOT NULL DEFAULT '',
  before_json TEXT NOT NULL DEFAULT '',
  after_json TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS intel_record_history_import ON intel_record_history (record_type, record_id, action, created_at);
CREATE INDEX IF NOT EXISTS intel_record_history_rec ON intel_record_history (record_type, record_id, id);

-- «Buyer & Supplier Connections»: a member factory asks to be introduced to a buyer, or offers to supply a project need or a buyer.
-- Nothing is sent to the buyer from here: the team reviews every request and contacts the buyer only with the management's approval.
CREATE TABLE IF NOT EXISTS intel_connections (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  kind TEXT NOT NULL,                                 -- intro | offer
  buyer_id TEXT NOT NULL DEFAULT '',
  opp_id TEXT NOT NULL DEFAULT '',                    -- intel_opps.id (a supply need) when the offer is about one
  project_id TEXT NOT NULL DEFAULT '',
  products TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',                 -- new | under_review | approved_to_contact | forwarded | buyer_replied | declined | closed
  handled_by TEXT NOT NULL DEFAULT '',
  team_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS intel_connections_status ON intel_connections (status, created_at);
CREATE INDEX IF NOT EXISTS intel_connections_member ON intel_connections (member_id, created_at);

-- The team's outreach to buyers (the owner's seven statuses, 12 Dec 2026). Team only; every change is in intel_record_history.
-- Recording a status sends nothing.
CREATE TABLE IF NOT EXISTS intel_outreach (
  buyer_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'not_contacted',       -- not_contacted | offer_ready | contacted | replied | interested | negotiating | partner
  channel TEXT NOT NULL DEFAULT '',
  next_step TEXT NOT NULL DEFAULT '',
  follow_up_on TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
