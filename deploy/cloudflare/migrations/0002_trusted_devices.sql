-- Browsers that proved a journey keep their own attempt counter, so strangers cannot lock the owner out.
-- Apply this before deploying the Worker that uses it.

CREATE TABLE IF NOT EXISTS trusted_devices (
  token_hash_hex TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  scope TEXT NOT NULL,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until_ms INTEGER NOT NULL DEFAULT 0,
  last_failure_ms INTEGER NOT NULL DEFAULT 0,
  expires_at_ms INTEGER NOT NULL,
  updated_at_ms INTEGER NOT NULL,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_trusted_devices_account ON trusted_devices(account_id, scope, updated_at_ms DESC);
