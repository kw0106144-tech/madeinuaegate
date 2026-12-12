-- The Industrial Intelligence Center, members-only opportunities (owner 2026-12-12, Middle East pilot): the fields of a request or
-- tender that intel_opps (schema/intel.sql) does not have. Additive only (deploy/check_schema.py): a row here is optional; an
-- opportunity without one is shown with its intel_opps fields alone. Nothing is ever filled in by guess: an empty field means the
-- source does not publish it.
CREATE TABLE IF NOT EXISTS intel_opp_detail (
  opp_id          TEXT PRIMARY KEY,                -- intel_opps.id
  product_ar      TEXT NOT NULL DEFAULT '',
  product_en      TEXT NOT NULL DEFAULT '',
  specs_ar        TEXT NOT NULL DEFAULT '',
  specs_en        TEXT NOT NULL DEFAULT '',
  quantity        TEXT NOT NULL DEFAULT '',        -- as the source writes it ('' = not published)
  unit            TEXT NOT NULL DEFAULT '',
  city            TEXT NOT NULL DEFAULT '',
  delivery_ar     TEXT NOT NULL DEFAULT '',        -- delivery location
  delivery_en     TEXT NOT NULL DEFAULT '',
  -- official contacts: only what the source itself publishes; shown only when contact_checked = 1 (checked against the source)
  contact_name    TEXT NOT NULL DEFAULT '',
  contact_email   TEXT NOT NULL DEFAULT '',
  contact_phone   TEXT NOT NULL DEFAULT '',
  contact_checked INTEGER NOT NULL DEFAULT 0,
  -- verification: new | checking | verified (separate from the deadline, which gives open / closing soon / closed)
  verify_state    TEXT NOT NULL DEFAULT 'new',
  verified_on     TEXT NOT NULL DEFAULT '',        -- YYYY-MM-DD of the last check against the source
  -- the outcome when the source publishes one: '' | awarded | cancelled
  outcome         TEXT NOT NULL DEFAULT '',
  -- construction supply levels (owner's prompt): '' | confirmed (an actual procurement) | potential (estimated from a project,
  -- never shown as a purchase order) | verified (the buyer confirmed the need)
  supply_level    TEXT NOT NULL DEFAULT '',
  updated_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS intel_opp_detail_verify ON intel_opp_detail (verify_state, verified_on);
