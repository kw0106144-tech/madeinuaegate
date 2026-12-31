-- «شراكات صناعية» — industrial partnerships (functions/_lib/partners.js; ported from Made in Egypt Gate, owner 2026-12-31): a member
-- posts that he looks for a partner (an alliance to bid for a tender, idle or needed production capacity, an export agent, an expansion
-- partner); the team reviews every post in /admin before it goes live; other members ask to join with a short message (never contact
-- details); once the poster accepts, the team introduces the two sides by e-mail.
-- Applied by the deploy workflow on every deploy: CREATE … IF NOT EXISTS only (additive, idempotent; deploy/check_schema.py). Until it is
-- applied the API answers 503 partners_off. The owner's switch is the row k = 'on' of partner_settings: '1' = on; missing or anything
-- else = OFF (the default). Nothing reads these tables while the switch is off, except the owner's /admin.
CREATE TABLE IF NOT EXISTS partner_posts (
  id          TEXT PRIMARY KEY,                       -- pp-<10 hex>
  member_id   TEXT NOT NULL,                          -- members.id of the poster (never shown on the board)
  kind        TEXT NOT NULL,                          -- tender_alliance | capacity_offer | capacity_need | export_agent | expansion
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  needs       TEXT NOT NULL DEFAULT '',
  offers      TEXT NOT NULL DEFAULT '',
  sector      TEXT NOT NULL DEFAULT '',               -- a sector key of config/taxonomy.json, optional
  region      TEXT NOT NULL DEFAULT '',               -- an emirate code (AUH, DXB …), optional
  tender_ref  TEXT NOT NULL DEFAULT '',               -- a tender / RFQ page of this site (/opportunity#<id>), optional
  closing     TEXT NOT NULL DEFAULT '',               -- YYYY-MM-DD, optional (a tender's closing day)
  status      TEXT NOT NULL DEFAULT 'pending',        -- pending | live | rejected | closed | deleted
  review_note TEXT NOT NULL DEFAULT '',               -- the team's reason for a rejection (the member sees it)
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL                           -- the end of the closing day (UAE time), else 60 days after the post
);
CREATE INDEX IF NOT EXISTS partner_posts_status ON partner_posts(status, created_at);
CREATE INDEX IF NOT EXISTS partner_posts_member ON partner_posts(member_id, created_at);
CREATE TABLE IF NOT EXISTS partner_requests (
  id          TEXT PRIMARY KEY,                       -- pr-<10 hex>
  post_id     TEXT NOT NULL,                          -- partner_posts.id
  from_member TEXT NOT NULL,                          -- members.id of the member who asks to join
  message     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'sent',           -- sent | accepted | declined | withdrawn
  created_at  TEXT NOT NULL,
  decided_at  TEXT NOT NULL DEFAULT '',
  UNIQUE (post_id, from_member)
);
CREATE INDEX IF NOT EXISTS partner_requests_post ON partner_requests(post_id, created_at);
CREATE INDEX IF NOT EXISTS partner_requests_from ON partner_requests(from_member, created_at);
CREATE TABLE IF NOT EXISTS partner_settings (
  k          TEXT PRIMARY KEY,                        -- 'on' = the owner's switch ('1' on, anything else off)
  v          TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL DEFAULT ''                 -- the admin mailbox that changed it (also in admin_audit)
);
