-- Pazzle 2.1.0 Cloudflare D1 schema
-- Author: Prof Ash (ash@keyexchange.org)

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  username TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  protocol INTEGER NOT NULL DEFAULT 1,
  scene_id INTEGER NOT NULL,
  use_cadence INTEGER NOT NULL,
  move_count INTEGER NOT NULL,
  effective_bits REAL NOT NULL,
  strength_tier TEXT NOT NULL,
  kdf_salt_hex TEXT NOT NULL,
  verifier_hash_hex TEXT NOT NULL,
  metadata_enc TEXT NOT NULL,
  lockout_profile TEXT NOT NULL DEFAULT 'enterprise',
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until_ms INTEGER NOT NULL DEFAULT 0,
  last_failure_ms INTEGER NOT NULL DEFAULT 0,
  created_at_ms INTEGER NOT NULL,
  updated_at_ms INTEGER NOT NULL,
  UNIQUE(tenant_id, username)
);

CREATE TABLE IF NOT EXISTS challenges (
  nonce_hex TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  username TEXT NOT NULL,
  expires_at_ms INTEGER NOT NULL,
  consumed INTEGER NOT NULL DEFAULT 0,
  created_at_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash_hex TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  username TEXT NOT NULL,
  role TEXT NOT NULL,
  csrf_token_hex TEXT NOT NULL,
  expires_at_ms INTEGER NOT NULL,
  created_at_ms INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id TEXT,
  tenant_id TEXT NOT NULL,
  username TEXT NOT NULL,
  event_type TEXT NOT NULL,
  detail_json TEXT NOT NULL,
  created_at_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS generator_configs (
  account_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  username TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  user_seed_hex TEXT NOT NULL,
  oprf_seed_enc TEXT NOT NULL,
  verifier_hmac_hex TEXT,
  kdf_memory INTEGER NOT NULL DEFAULT 65536,
  kdf_passes INTEGER NOT NULL DEFAULT 3,
  kdf_parallelism INTEGER NOT NULL DEFAULT 1,
  totp_enabled INTEGER NOT NULL DEFAULT 0,
  totp_secret_enc TEXT,
  totp_last_step INTEGER NOT NULL DEFAULT -1,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until_ms INTEGER NOT NULL DEFAULT 0,
  last_failure_ms INTEGER NOT NULL DEFAULT 0,
  created_at_ms INTEGER NOT NULL,
  updated_at_ms INTEGER NOT NULL,
  UNIQUE(tenant_id, username),
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS generator_attempts (
  attempt_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  username TEXT NOT NULL,
  is_setup INTEGER NOT NULL DEFAULT 0,
  expires_at_ms INTEGER NOT NULL,
  consumed INTEGER NOT NULL DEFAULT 0,
  created_at_ms INTEGER NOT NULL,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS generator_recovery_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id TEXT NOT NULL,
  code_hmac_hex TEXT NOT NULL,
  consumed INTEGER NOT NULL DEFAULT 0,
  consumed_at_ms INTEGER,
  created_at_ms INTEGER NOT NULL,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  req_count INTEGER NOT NULL DEFAULT 0,
  expires_at_ms INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_account ON audit_events(account_id, created_at_ms DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions(account_id);
CREATE INDEX IF NOT EXISTS idx_gen_recovery_account ON generator_recovery_codes(account_id, consumed);
CREATE INDEX IF NOT EXISTS idx_rate_limits_exp ON rate_limits(expires_at_ms);
