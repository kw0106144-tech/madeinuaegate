-- The Salco Woods opportunities page's sign-in (functions/_lib/salco-access.js). salco_access: one row per username, the password as
-- PBKDF2-SHA256 (salt, rounds), skey = the random key of the session cookies' HMAC. salco_setup: the SHA-256 of the one-time
-- set-password links mailed to the owner, with their expiry. Safe to re-run.
CREATE TABLE IF NOT EXISTS salco_access (
  user   TEXT PRIMARY KEY,
  salt   TEXT NOT NULL,
  hash   TEXT NOT NULL,
  iter   INTEGER NOT NULL,
  skey   TEXT NOT NULL,
  set_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS salco_setup (
  th   TEXT PRIMARY KEY,
  exp  INTEGER NOT NULL,
  made INTEGER NOT NULL
);
