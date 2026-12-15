-- The team portal's sign-in (panel.gcctendersgate.org → POST /api/auth/portal, functions/_lib/portal-sso.js; owner 2026-12-15 «2»).
-- Additive and idempotent (CREATE ... IF NOT EXISTS only): safe to apply again on every deploy.

-- a staff member's session that the portal opened: only SHA-256 of the session id (like auth_sessions), his address and the /admin
-- sections the portal gave him ({"members": "rw", "news": "rw", ...}); 8 hours. The owner's own portal sign-in has no row here: he gets
-- the full /admin of his admin mailbox.
CREATE TABLE IF NOT EXISTS portal_sessions (
  sid_hash   TEXT PRIMARY KEY,
  member_id  TEXT NOT NULL,
  email      TEXT NOT NULL,
  sections   TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

-- every portal token is used once: SHA-256 of its jti
CREATE TABLE IF NOT EXISTS portal_jti (
  jti_hash   TEXT PRIMARY KEY,
  used_at    TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
