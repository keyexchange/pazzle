import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { LockoutSnapshot } from "./lockout.ts";
import type {
  AccountRecord,
  AuditEventRecord,
  DeviceScope,
  GeneratorAttemptRecord,
  GeneratorConfigRecord,
  LockoutProfileId,
  SessionRecord,
} from "./types.ts";
import { isLockoutProfileId } from "./types.ts";

interface AccountRow {
  id: string;
  tenant_id: string;
  username: string;
  display_name: string;
  role: "user" | "admin";
  protocol: number;
  scene_id: number;
  use_cadence: number;
  move_count: number;
  effective_bits: number;
  strength_tier: string;
  kdf_salt_hex: string;
  verifier_hash_hex: string;
  metadata_enc: string;
  lockout_profile: LockoutProfileId;
  failed_attempts: number;
  locked_until_ms: number;
  last_failure_ms: number;
  created_at_ms: number;
  updated_at_ms: number;
}

interface SessionRow {
  token_hash_hex: string;
  account_id: string;
  tenant_id: string;
  username: string;
  role: "user" | "admin";
  csrf_token_hex: string;
  expires_at_ms: number;
  created_at_ms: number;
  revoked: number;
}

interface ChallengeRow {
  nonce_hex: string;
  tenant_id: string;
  username: string;
  expires_at_ms: number;
  consumed: number;
  created_at_ms: number;
}

interface AuditRow {
  id: number;
  account_id: string | null;
  tenant_id: string;
  username: string;
  event_type: AuditEventRecord["eventType"];
  detail_json: string;
  created_at_ms: number;
}

interface GeneratorConfigRow {
  account_id: string;
  tenant_id: string;
  username: string;
  status: "pending" | "active";
  user_seed_hex: string;
  oprf_seed_enc: string;
  verifier_hmac_hex: string | null;
  kdf_memory: number;
  kdf_passes: number;
  kdf_parallelism: number;
  totp_enabled: number;
  totp_secret_enc: string | null;
  totp_last_step: number;
  failed_attempts: number;
  locked_until_ms: number;
  last_failure_ms: number;
  created_at_ms: number;
  updated_at_ms: number;
}

interface GeneratorAttemptRow {
  attempt_id: string;
  account_id: string;
  tenant_id: string;
  username: string;
  is_setup: number;
  expires_at_ms: number;
  consumed: number;
  created_at_ms: number;
}

function mapGeneratorConfig(row: GeneratorConfigRow): GeneratorConfigRecord {
  return {
    accountId: row.account_id,
    tenantId: row.tenant_id,
    username: row.username,
    status: row.status,
    userSeedHex: row.user_seed_hex,
    oprfSeedEnc: row.oprf_seed_enc,
    verifierHmacHex: row.verifier_hmac_hex,
    kdfMemory: row.kdf_memory,
    kdfPasses: row.kdf_passes,
    kdfParallelism: row.kdf_parallelism,
    totpEnabled: row.totp_enabled === 1,
    totpSecretEnc: row.totp_secret_enc,
    totpLastStep: row.totp_last_step,
    failedAttempts: row.failed_attempts,
    lockedUntilMs: row.locked_until_ms,
    lastFailureMs: row.last_failure_ms,
    createdAtMs: row.created_at_ms,
    updatedAtMs: row.updated_at_ms,
  };
}

function mapAccount(row: AccountRow): AccountRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    protocol: row.protocol === 2 ? 2 : 1,
    sceneId: row.scene_id,
    useCadence: row.use_cadence === 1,
    moveCount: row.move_count,
    effectiveBits: row.effective_bits,
    strengthTier: row.strength_tier,
    kdfSaltHex: row.kdf_salt_hex,
    verifierHashHex: row.verifier_hash_hex,
    metadataEnc: row.metadata_enc,
    // Older versions could store an unknown policy, which made every request for the account fail.
    lockoutProfile: isLockoutProfileId(row.lockout_profile) ? row.lockout_profile : "enterprise",
    failedAttempts: row.failed_attempts,
    lockedUntilMs: row.locked_until_ms,
    lastFailureMs: row.last_failure_ms,
    createdAtMs: row.created_at_ms,
    updatedAtMs: row.updated_at_ms,
  };
}

function mapSession(row: SessionRow): SessionRecord {
  return {
    tokenHashHex: row.token_hash_hex,
    accountId: row.account_id,
    tenantId: row.tenant_id,
    username: row.username,
    role: row.role,
    csrfTokenHex: row.csrf_token_hex,
    expiresAtMs: row.expires_at_ms,
    createdAtMs: row.created_at_ms,
    revoked: row.revoked === 1,
  };
}

export class PazzleStore {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true, mode: 0o700 });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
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

      CREATE INDEX IF NOT EXISTS idx_audit_account ON audit_events(account_id, created_at_ms DESC);
      CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions(account_id);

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

      CREATE INDEX IF NOT EXISTS idx_gen_recovery_account ON generator_recovery_codes(account_id, consumed);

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
      CREATE INDEX IF NOT EXISTS idx_challenges_exp ON challenges(expires_at_ms);
      CREATE INDEX IF NOT EXISTS idx_sessions_exp ON sessions(expires_at_ms);
      CREATE INDEX IF NOT EXISTS idx_gen_attempts_exp ON generator_attempts(expires_at_ms);
    `);
    this.migrateSchema();
  }

  /**
   * Idempotent upgrades for databases created by older releases.
   * 2.0.0: accounts gain `protocol` (1 = shape worlds, 2 = memory palaces). Existing rows are protocol 1.
   */
  private migrateSchema(): void {
    const columns = this.db.prepare("PRAGMA table_info(accounts)").all() as unknown as { name: string }[];
    if (!columns.some((c) => c.name === "protocol")) {
      this.db.exec("ALTER TABLE accounts ADD COLUMN protocol INTEGER NOT NULL DEFAULT 1;");
    }
  }

  /** Column names of the accounts table, for diagnostics and migration tests. */
  accountColumns(): string[] {
    const columns = this.db.prepare("PRAGMA table_info(accounts)").all() as unknown as { name: string }[];
    return columns.map((c) => c.name);
  }

  close(): void {
    this.db.close();
  }

  createAccount(account: AccountRecord): void {
    const stmt = this.db.prepare(`
      INSERT INTO accounts (
        id, tenant_id, username, display_name, role, protocol,
        scene_id, use_cadence, move_count, effective_bits, strength_tier,
        kdf_salt_hex, verifier_hash_hex, metadata_enc, lockout_profile,
        failed_attempts, locked_until_ms, last_failure_ms,
        created_at_ms, updated_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      account.id,
      account.tenantId,
      account.username,
      account.displayName,
      account.role,
      account.protocol,
      account.sceneId,
      account.useCadence ? 1 : 0,
      account.moveCount,
      account.effectiveBits,
      account.strengthTier,
      account.kdfSaltHex,
      account.verifierHashHex,
      account.metadataEnc,
      account.lockoutProfile,
      account.failedAttempts,
      account.lockedUntilMs,
      account.lastFailureMs,
      account.createdAtMs,
      account.updatedAtMs,
    );
  }

  findAccountByUsername(tenantId: string, username: string): AccountRecord | null {
    const stmt = this.db.prepare(
      "SELECT * FROM accounts WHERE tenant_id = ? AND username = ? LIMIT 1",
    );
    const row = stmt.get(tenantId, username) as AccountRow | undefined;
    return row ? mapAccount(row) : null;
  }

  findAccountById(id: string): AccountRecord | null {
    const stmt = this.db.prepare("SELECT * FROM accounts WHERE id = ? LIMIT 1");
    const row = stmt.get(id) as AccountRow | undefined;
    return row ? mapAccount(row) : null;
  }

  updateAccountLockout(
    id: string,
    failedAttempts: number,
    lockedUntilMs: number,
    lastFailureMs: number,
    updatedAtMs: number,
  ): void {
    const stmt = this.db.prepare(`
      UPDATE accounts
      SET failed_attempts = ?, locked_until_ms = ?, last_failure_ms = ?, updated_at_ms = ?
      WHERE id = ?
    `);
    stmt.run(failedAttempts, lockedUntilMs, lastFailureMs, updatedAtMs, id);
  }

  updateAccountCredential(params: {
    id: string;
    protocol: 1 | 2;
    sceneId: number;
    useCadence: boolean;
    moveCount: number;
    effectiveBits: number;
    strengthTier: string;
    kdfSaltHex: string;
    verifierHashHex: string;
    metadataEnc: string;
    updatedAtMs: number;
  }): void {
    const stmt = this.db.prepare(`
      UPDATE accounts
      SET protocol = ?, scene_id = ?, use_cadence = ?, move_count = ?, effective_bits = ?,
          strength_tier = ?, kdf_salt_hex = ?, verifier_hash_hex = ?,
          metadata_enc = ?, failed_attempts = 0, locked_until_ms = 0,
          last_failure_ms = 0, updated_at_ms = ?
      WHERE id = ?
    `);
    stmt.run(
      params.protocol,
      params.sceneId,
      params.useCadence ? 1 : 0,
      params.moveCount,
      params.effectiveBits,
      params.strengthTier,
      params.kdfSaltHex,
      params.verifierHashHex,
      params.metadataEnc,
      params.updatedAtMs,
      params.id,
    );
  }

  updateAccountPolicy(id: string, profile: LockoutProfileId, updatedAtMs: number): void {
    const stmt = this.db.prepare(`
      UPDATE accounts SET lockout_profile = ?, updated_at_ms = ? WHERE id = ?
    `);
    stmt.run(profile, updatedAtMs, id);
  }

  deleteAccount(id: string): void {
    const stmt = this.db.prepare("DELETE FROM accounts WHERE id = ?");
    stmt.run(id);
  }

  /** Expired rows are never read again. Each insert clears them, so a table only holds what is still live. */
  private purgeExpired(table: "challenges" | "sessions" | "generator_attempts", nowMs: number): void {
    this.db.prepare(`DELETE FROM ${table} WHERE expires_at_ms < ?`).run(nowMs);
  }

  createChallenge(params: {
    nonceHex: string;
    tenantId: string;
    username: string;
    expiresAtMs: number;
    createdAtMs: number;
  }): void {
    this.purgeExpired("challenges", params.createdAtMs);
    const stmt = this.db.prepare(`
      INSERT INTO challenges (nonce_hex, tenant_id, username, expires_at_ms, consumed, created_at_ms)
      VALUES (?, ?, ?, ?, 0, ?)
    `);
    stmt.run(
      params.nonceHex,
      params.tenantId,
      params.username,
      params.expiresAtMs,
      params.createdAtMs,
    );
  }

  consumeChallenge(
    nonceHex: string,
    tenantId: string,
    username: string,
    nowMs: number,
  ): boolean {
    const find = this.db.prepare(
      "SELECT * FROM challenges WHERE nonce_hex = ? AND tenant_id = ? AND username = ? LIMIT 1",
    );
    const row = find.get(nonceHex, tenantId, username) as ChallengeRow | undefined;
    if (!row || row.consumed !== 0 || row.expires_at_ms < nowMs) {
      return false;
    }
    const upd = this.db.prepare(
      "UPDATE challenges SET consumed = 1 WHERE nonce_hex = ? AND consumed = 0",
    );
    const info = upd.run(nonceHex);
    return info.changes === 1;
  }

  createSession(session: SessionRecord): void {
    this.purgeExpired("sessions", session.createdAtMs);
    const stmt = this.db.prepare(`
      INSERT INTO sessions (
        token_hash_hex, account_id, tenant_id, username, role,
        csrf_token_hex, expires_at_ms, created_at_ms, revoked
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      session.tokenHashHex,
      session.accountId,
      session.tenantId,
      session.username,
      session.role,
      session.csrfTokenHex,
      session.expiresAtMs,
      session.createdAtMs,
      session.revoked ? 1 : 0,
    );
  }

  findValidSession(tokenHashHex: string, nowMs: number): SessionRecord | null {
    const stmt = this.db.prepare(
      "SELECT * FROM sessions WHERE token_hash_hex = ? AND revoked = 0 AND expires_at_ms > ? LIMIT 1",
    );
    const row = stmt.get(tokenHashHex, nowMs) as SessionRow | undefined;
    return row ? mapSession(row) : null;
  }

  revokeAllSessionsForAccount(accountId: string): void {
    const stmt = this.db.prepare("UPDATE sessions SET revoked = 1 WHERE account_id = ?");
    stmt.run(accountId);
  }

  appendAuditEvent(params: {
    accountId: string | null;
    tenantId: string;
    username: string;
    eventType: AuditEventRecord["eventType"];
    detail: Record<string, unknown>;
    createdAtMs: number;
  }): void {
    const stmt = this.db.prepare(`
      INSERT INTO audit_events (account_id, tenant_id, username, event_type, detail_json, created_at_ms)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      params.accountId,
      params.tenantId,
      params.username,
      params.eventType,
      JSON.stringify(params.detail),
      params.createdAtMs,
    );
  }

  listAuditEventsForAccount(accountId: string, limit = 20): AuditEventRecord[] {
    const stmt = this.db.prepare(`
      SELECT * FROM audit_events
      WHERE account_id = ?
      ORDER BY created_at_ms DESC, id DESC
      LIMIT ?
    `);
    const rows = stmt.all(accountId, limit) as unknown as AuditRow[];
    return rows.map((r) => ({
      id: r.id,
      accountId: r.account_id,
      tenantId: r.tenant_id,
      username: r.username,
      eventType: r.event_type,
      detailJson: r.detail_json,
      createdAtMs: r.created_at_ms,
    }));
  }

  countAccounts(): number {
    const row = this.db.prepare("SELECT COUNT(*) AS cnt FROM accounts").get() as { cnt: number };
    return row.cnt;
  }

  upsertGeneratorConfig(config: GeneratorConfigRecord): void {
    this.db.prepare("DELETE FROM generator_attempts WHERE account_id = ?").run(config.accountId);
    this.db.prepare(`
      INSERT INTO generator_configs (
        account_id, tenant_id, username, status, user_seed_hex, oprf_seed_enc,
        verifier_hmac_hex, kdf_memory, kdf_passes, kdf_parallelism,
        totp_enabled, totp_secret_enc, totp_last_step,
        failed_attempts, locked_until_ms, last_failure_ms,
        created_at_ms, updated_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(account_id) DO UPDATE SET
        status = excluded.status,
        user_seed_hex = excluded.user_seed_hex,
        oprf_seed_enc = excluded.oprf_seed_enc,
        verifier_hmac_hex = excluded.verifier_hmac_hex,
        kdf_memory = excluded.kdf_memory,
        kdf_passes = excluded.kdf_passes,
        kdf_parallelism = excluded.kdf_parallelism,
        totp_enabled = excluded.totp_enabled,
        totp_secret_enc = excluded.totp_secret_enc,
        totp_last_step = excluded.totp_last_step,
        failed_attempts = excluded.failed_attempts,
        locked_until_ms = excluded.locked_until_ms,
        last_failure_ms = excluded.last_failure_ms,
        updated_at_ms = excluded.updated_at_ms
    `).run(
      config.accountId,
      config.tenantId,
      config.username,
      config.status,
      config.userSeedHex,
      config.oprfSeedEnc,
      config.verifierHmacHex,
      config.kdfMemory,
      config.kdfPasses,
      config.kdfParallelism,
      config.totpEnabled ? 1 : 0,
      config.totpSecretEnc,
      config.totpLastStep,
      config.failedAttempts,
      config.lockedUntilMs,
      config.lastFailureMs,
      config.createdAtMs,
      config.updatedAtMs,
    );
  }

  findGeneratorConfigByAccountId(accountId: string): GeneratorConfigRecord | null {
    const row = this.db
      .prepare("SELECT * FROM generator_configs WHERE account_id = ? LIMIT 1")
      .get(accountId) as GeneratorConfigRow | undefined;
    return row ? mapGeneratorConfig(row) : null;
  }

  findGeneratorConfigByUsername(tenantId: string, username: string): GeneratorConfigRecord | null {
    const row = this.db
      .prepare("SELECT * FROM generator_configs WHERE tenant_id = ? AND username = ? LIMIT 1")
      .get(tenantId, username) as GeneratorConfigRow | undefined;
    return row ? mapGeneratorConfig(row) : null;
  }

  updateGeneratorLockout(
    accountId: string,
    failedAttempts: number,
    lockedUntilMs: number,
    lastFailureMs: number,
    updatedAtMs: number,
  ): void {
    this.db
      .prepare(
        "UPDATE generator_configs SET failed_attempts = ?, locked_until_ms = ?, last_failure_ms = ?, updated_at_ms = ? WHERE account_id = ?",
      )
      .run(failedAttempts, lockedUntilMs, lastFailureMs, updatedAtMs, accountId);
  }

  updateGeneratorTotpStep(accountId: string, step: number, updatedAtMs: number): void {
    this.db
      .prepare("UPDATE generator_configs SET totp_last_step = ?, updated_at_ms = ? WHERE account_id = ?")
      .run(step, updatedAtMs, accountId);
  }

  activateGeneratorConfig(accountId: string, verifierHmacHex: string, updatedAtMs: number): void {
    this.db
      .prepare(
        "UPDATE generator_configs SET status = 'active', verifier_hmac_hex = ?, failed_attempts = 0, locked_until_ms = 0, last_failure_ms = 0, updated_at_ms = ? WHERE account_id = ?",
      )
      .run(verifierHmacHex, updatedAtMs, accountId);
  }

  deleteGeneratorConfig(accountId: string): void {
    this.db.prepare("DELETE FROM generator_attempts WHERE account_id = ?").run(accountId);
    this.db.prepare("DELETE FROM generator_recovery_codes WHERE account_id = ?").run(accountId);
    this.db.prepare("DELETE FROM generator_configs WHERE account_id = ?").run(accountId);
  }

  replaceRecoveryCodes(accountId: string, hmacHexList: readonly string[], nowMs: number): void {
    this.db.prepare("DELETE FROM generator_recovery_codes WHERE account_id = ?").run(accountId);
    const stmt = this.db.prepare(
      "INSERT INTO generator_recovery_codes (account_id, code_hmac_hex, consumed, created_at_ms) VALUES (?, ?, 0, ?)",
    );
    for (const h of hmacHexList) {
      stmt.run(accountId, h, nowMs);
    }
  }

  countRemainingRecoveryCodes(accountId: string): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS cnt FROM generator_recovery_codes WHERE account_id = ? AND consumed = 0")
      .get(accountId) as { cnt: number };
    return row.cnt;
  }

  consumeRecoveryCode(accountId: string, codeHmacHex: string, nowMs: number): boolean {
    const row = this.db
      .prepare(
        "SELECT id FROM generator_recovery_codes WHERE account_id = ? AND code_hmac_hex = ? AND consumed = 0 LIMIT 1",
      )
      .get(accountId, codeHmacHex) as { id: number } | undefined;
    if (!row) {
      return false;
    }
    const info = this.db
      .prepare("UPDATE generator_recovery_codes SET consumed = 1, consumed_at_ms = ? WHERE id = ? AND consumed = 0")
      .run(nowMs, row.id);
    return info.changes === 1;
  }

  findTrustedDevice(tokenHashHex: string, accountId: string, scope: DeviceScope, nowMs: number): LockoutSnapshot | null {
    const row = this.db
      .prepare("SELECT * FROM trusted_devices WHERE token_hash_hex = ? AND account_id = ? AND scope = ? AND expires_at_ms > ?")
      .get(tokenHashHex, accountId, scope, nowMs) as
      | { failed_attempts: number; locked_until_ms: number; last_failure_ms: number }
      | undefined;
    return row
      ? { failedAttempts: row.failed_attempts, lockedUntilMs: row.locked_until_ms, lastFailureMs: row.last_failure_ms }
      : null;
  }

  updateTrustedDeviceLockout(tokenHashHex: string, state: LockoutSnapshot, updatedAtMs: number): void {
    this.db
      .prepare(
        "UPDATE trusted_devices SET failed_attempts = ?, locked_until_ms = ?, last_failure_ms = ?, updated_at_ms = ? WHERE token_hash_hex = ?",
      )
      .run(state.failedAttempts, state.lockedUntilMs, state.lastFailureMs, updatedAtMs, tokenHashHex);
  }

  /** Add or renew a device with no failures, then drop expired ones and all but the `keep` most recently used. */
  saveTrustedDevice(d: {
    tokenHashHex: string;
    accountId: string;
    scope: DeviceScope;
    expiresAtMs: number;
    nowMs: number;
    keep: number;
  }): void {
    this.db
      .prepare(
        `INSERT INTO trusted_devices (token_hash_hex, account_id, scope, expires_at_ms, updated_at_ms) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(token_hash_hex) DO UPDATE SET failed_attempts = 0, locked_until_ms = 0, last_failure_ms = 0,
           expires_at_ms = excluded.expires_at_ms, updated_at_ms = excluded.updated_at_ms`,
      )
      .run(d.tokenHashHex, d.accountId, d.scope, d.expiresAtMs, d.nowMs);
    this.db
      .prepare(
        `DELETE FROM trusted_devices WHERE account_id = ? AND scope = ? AND (expires_at_ms <= ? OR token_hash_hex NOT IN (
           SELECT token_hash_hex FROM trusted_devices WHERE account_id = ? AND scope = ? ORDER BY updated_at_ms DESC, rowid DESC LIMIT ?))`,
      )
      .run(d.accountId, d.scope, d.nowMs, d.accountId, d.scope, d.keep);
  }

  /** Forget every trusted device for this purpose, except optionally one. */
  deleteTrustedDevices(accountId: string, scope: DeviceScope, exceptHashHex = ""): void {
    this.db
      .prepare("DELETE FROM trusted_devices WHERE account_id = ? AND scope = ? AND token_hash_hex <> ?")
      .run(accountId, scope, exceptHashHex);
  }

  createGeneratorAttempt(attempt: Omit<GeneratorAttemptRecord, "consumed">): void {
    this.purgeExpired("generator_attempts", attempt.createdAtMs);
    this.db
      .prepare(
        "INSERT INTO generator_attempts (attempt_id, account_id, tenant_id, username, is_setup, expires_at_ms, consumed, created_at_ms) VALUES (?, ?, ?, ?, ?, ?, 0, ?)",
      )
      .run(
        attempt.attemptId,
        attempt.accountId,
        attempt.tenantId,
        attempt.username,
        attempt.isSetup ? 1 : 0,
        attempt.expiresAtMs,
        attempt.createdAtMs,
      );
  }

  consumeGeneratorAttempt(
    attemptId: string,
    tenantId: string,
    username: string,
    nowMs: number,
  ): GeneratorAttemptRecord | null {
    const row = this.db
      .prepare(
        "UPDATE generator_attempts SET consumed = 1 WHERE attempt_id = ? AND tenant_id = ? AND username = ? AND consumed = 0 AND expires_at_ms >= ? RETURNING *",
      )
      .get(attemptId, tenantId, username, nowMs) as GeneratorAttemptRow | undefined;
    if (!row) {
      return null;
    }
    return {
      attemptId: row.attempt_id,
      accountId: row.account_id,
      tenantId: row.tenant_id,
      username: row.username,
      isSetup: row.is_setup === 1,
      expiresAtMs: row.expires_at_ms,
      consumed: true,
      createdAtMs: row.created_at_ms,
    };
  }
}
