-- Lets the Worker find and delete expired rows without scanning whole tables.
-- The Worker also runs without this, but each cleanup then reads every row.

CREATE INDEX IF NOT EXISTS idx_challenges_exp ON challenges(expires_at_ms);
CREATE INDEX IF NOT EXISTS idx_sessions_exp ON sessions(expires_at_ms);
CREATE INDEX IF NOT EXISTS idx_gen_attempts_exp ON generator_attempts(expires_at_ms);
