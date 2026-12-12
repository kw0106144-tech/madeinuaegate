-- The end-to-end test of the procurement cycle on STAGING (owner 2026-12-12 22:07 Cairo, "FULL END-TO-END STAGING TEST").
-- Applied only to the staging database (deploy/ci-deploy.sh applies schema-staging/ on STAGING=1). Every row the test makes in the
-- platform's own tables is SYNTHETIC: e-mail addresses of the reserved .invalid domain, names that start with [SYNTHETIC]. syn_records
-- lists each of them, so the cleanup (functions/_lib/e2e.js) removes exactly those rows and nothing else.

-- one run of the test: its report (stages, checks, pass/fail, timings) as JSON
CREATE TABLE IF NOT EXISTS syn_runs (id TEXT PRIMARY KEY, started_at TEXT NOT NULL, finished_at TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'running' CHECK(status IN ('running','passed','failed','cleaned')), result_json TEXT NOT NULL DEFAULT '{}',
  cleaned_at TEXT NOT NULL DEFAULT '');

-- every synthetic row the run created in a platform table (table, key column, key value), for the cleanup
CREATE TABLE IF NOT EXISTS syn_records (run_id TEXT NOT NULL, table_name TEXT NOT NULL, key_col TEXT NOT NULL, key_val TEXT NOT NULL,
  created_at TEXT NOT NULL, PRIMARY KEY(run_id, table_name, key_col, key_val));

-- phase 3: what was read from the request, field by field; MISSING and UNCERTAIN are shown, never filled in
CREATE TABLE IF NOT EXISTS syn_rfq_extract (run_id TEXT NOT NULL, inquiry_ref TEXT NOT NULL, field TEXT NOT NULL, value TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL CHECK(state IN ('FOUND','MISSING','UNCERTAIN')), source TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(run_id, inquiry_ref, field));

-- phase 4: the engine's proposal for the synthetic request (never approved by the test)
CREATE TABLE IF NOT EXISTS syn_rfq_class (run_id TEXT NOT NULL, inquiry_ref TEXT NOT NULL, primary_id TEXT, decision TEXT NOT NULL,
  score INTEGER NOT NULL, band TEXT NOT NULL, review_status TEXT NOT NULL DEFAULT 'PROPOSED_PENDING_REVIEW', result_json TEXT NOT NULL,
  PRIMARY KEY(run_id, inquiry_ref));

-- phases 5 and 6: every candidate supplier, its group (registered member / external potential supplier / unverified listing), the
-- reasons it matches or not, and whether a SIMULATED invitation was made (no message of any kind is sent)
CREATE TABLE IF NOT EXISTS syn_matches (run_id TEXT NOT NULL, inquiry_ref TEXT NOT NULL, candidate TEXT NOT NULL,
  grp TEXT NOT NULL CHECK(grp IN ('REGISTERED_MEMBER','EXTERNAL_POTENTIAL_SUPPLIER','UNVERIFIED_SUPPLIER')), synthetic INTEGER NOT NULL DEFAULT 0,
  verdict TEXT NOT NULL CHECK(verdict IN ('MATCH','PARTIAL_MATCH','NO_MATCH','POTENTIAL_UNVERIFIED')), reasons_json TEXT NOT NULL,
  invited INTEGER NOT NULL DEFAULT 0, invitation TEXT NOT NULL DEFAULT '', PRIMARY KEY(run_id, inquiry_ref, candidate));

-- phase 7: each permission check (who, what, expected, what happened)
CREATE TABLE IF NOT EXISTS syn_permission_checks (run_id TEXT NOT NULL, n INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL,
  expected TEXT NOT NULL, actual TEXT NOT NULL, pass INTEGER NOT NULL, PRIMARY KEY(run_id, n));
