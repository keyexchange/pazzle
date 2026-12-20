import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  AccountRecord,
  AuditEventRecord,
  LockoutProfileId,
  SessionRecord,
} from "./types.ts";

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
    lockoutProfile: row.lockout_profile,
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

  createChallenge(params: {
    nonceHex: string;
    tenantId: string;
    username: string;
    expiresAtMs: number;
    createdAtMs: number;
  }): void {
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
}
