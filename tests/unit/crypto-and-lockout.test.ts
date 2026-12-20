import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  decryptMetadata,
  encryptMetadata,
  hashCommitment,
  randomHex,
  resolveKeyMaterial,
  sha256Hex,
  timingSafeStringEqual,
  verifyCommitment,
} from "../../server/crypto.ts";
import { DatabaseSync } from "node:sqlite";
import { PazzleStore } from "../../server/db.ts";
import { applyLockoutFailure, evaluateLockoutStatus } from "../../server/lockout.ts";
import { LOCKOUT_PROFILES } from "../../server/types.ts";
import { PazzleWasmEngine } from "../../src/wasm/loader.ts";

const FAST_ARGON2 = { memory: 1024, passes: 1, parallelism: 1, tagLength: 32 };
let wasm: PazzleWasmEngine;

beforeAll(async () => {
  wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
});

describe("Server cryptography", () => {
  it("resolves keys from env, file creation/reload, and ephemeral fallback", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pazzle-key-"));
    const keyFile = path.join(tmpDir, "nested", "pepper.key");

    // 1. Creates new file when missing
    const k1 = resolveKeyMaterial("PAZZLE_TEST_UNSET_ENV", keyFile);
    expect(k1.length).toBe(32);
    // 2. Reloads identical key from existing file
    const k2 = resolveKeyMaterial("PAZZLE_TEST_UNSET_ENV", keyFile);
    expect(k2.equals(k1)).toBe(true);

    // 3. Overwrites corrupted key file with fresh random key
    fs.writeFileSync(keyFile, "not-valid-hex\n");
    const k3 = resolveKeyMaterial("PAZZLE_TEST_UNSET_ENV", keyFile);
    expect(k3.length).toBe(32);

    // 4. Reads from env var when valid 64-char hex
    const envHex = randomHex(32);
    process.env.PAZZLE_TEST_ENV_KEY = envHex;
    const k4 = resolveKeyMaterial("PAZZLE_TEST_ENV_KEY", null);
    expect(k4.toString("hex")).toBe(envHex);
    delete process.env.PAZZLE_TEST_ENV_KEY;

    // 5. Ephemeral fallback logs warning
    const warnings: string[] = [];
    const k5 = resolveKeyMaterial("PAZZLE_TEST_EPHEMERAL", null, (m) => warnings.push(m));
    expect(k5.length).toBe(32);
    expect(warnings.length).toBe(1);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("hashes and verifies commitments with Argon2id and encrypts metadata with AES-256-GCM", () => {
    const pepper = Buffer.from(randomHex(32), "hex");
    const salt = randomHex(32);
    const commit = sha256Hex("sample-canonical-sequence");
    const hash = hashCommitment(commit, salt, pepper, FAST_ARGON2);

    expect(verifyCommitment(commit, salt, hash, pepper, FAST_ARGON2)).toBe(true);
    expect(verifyCommitment(sha256Hex("wrong"), salt, hash, pepper, FAST_ARGON2)).toBe(false);
    expect(verifyCommitment(commit, salt, "abcd", pepper, FAST_ARGON2)).toBe(false);

    expect(timingSafeStringEqual("token-123", "token-123")).toBe(true);
    expect(timingSafeStringEqual("token-123", "token-124")).toBe(false);
    expect(timingSafeStringEqual("short", "longer")).toBe(false);

    const encKey = Buffer.from(randomHex(32), "hex");
    const envelope = encryptMetadata({ moves: 8, notes: "ok" }, encKey);
    expect(decryptMetadata(envelope, encKey)).toEqual({ moves: 8, notes: "ok" });
    expect(() => decryptMetadata("bad-envelope", encKey)).toThrow("Invalid encrypted metadata envelope");
  });
});

describe("Lockout state machine", () => {
  it("tracks grace attempts, exponential backoff, quiet auto-reset, and zero-reset policy", () => {
    const policy = LOCKOUT_PROFILES.interactive;
    let snap = { failedAttempts: 0, lockedUntilMs: 0, lastFailureMs: 0 };
    const t0 = 1_000_000;

    // 2 grace attempts (no lock)
    const f1 = applyLockoutFailure(wasm, snap, policy, t0);
    expect(f1.isLocked).toBe(false);
    const f2 = applyLockoutFailure(wasm, f1.state, policy, t0 + 100);
    expect(f2.isLocked).toBe(false);

    // 3rd failure locks for 2000ms
    const f3 = applyLockoutFailure(wasm, f2.state, policy, t0 + 200);
    expect(f3.isLocked).toBe(true);
    expect(f3.remainingMs).toBe(2000);
    expect(f3.autoResetAtMs).toBe(t0 + 200 + policy.autoResetQuietMs);

    // After quiet window passes, auto-reset clears failures
    const afterQuiet = evaluateLockoutStatus(wasm, f3.state, policy, t0 + 200 + policy.autoResetQuietMs);
    expect(afterQuiet.autoResetApplied).toBe(true);
    expect(afterQuiet.state.failedAttempts).toBe(0);
    expect(afterQuiet.autoResetAtMs).toBeNull();

    // Policy with autoResetQuietMs = 0 disables auto-reset timestamp
    const noAuto = { ...policy, autoResetQuietMs: 0 };
    const fNoAuto = applyLockoutFailure(wasm, snap, noAuto, t0);
    expect(fNoAuto.autoResetAtMs).toBeNull();
    expect(evaluateLockoutStatus(wasm, fNoAuto.state, noAuto, t0 + 999_999).autoResetApplied).toBe(false);
  });
});

describe("PazzleStore (SQLite WAL persistence)", () => {
  it("persists accounts, sessions, challenges, and audit events on disk", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pazzle-db-"));
    const dbPath = path.join(tmpDir, "sub", "pazzle.sqlite");
    const store = new PazzleStore(dbPath);

    expect(store.countAccounts()).toBe(0);
    expect(store.findAccountById("missing")).toBeNull();
    expect(store.findValidSession("missing", Date.now())).toBeNull();

    store.createAccount({
      id: "acc-1",
      tenantId: "acme",
      username: "alice",
      displayName: "Alice",
      role: "user",
      protocol: 1,
      sceneId: 1,
      useCadence: true,
      moveCount: 8,
      effectiveBits: 85.4,
      strengthTier: "strong",
      kdfSaltHex: randomHex(32),
      verifierHashHex: randomHex(32),
      metadataEnc: "a.b.c",
      lockoutProfile: "enterprise",
      failedAttempts: 0,
      lockedUntilMs: 0,
      lastFailureMs: 0,
      createdAtMs: 1000,
      updatedAtMs: 1000,
    });
    expect(store.countAccounts()).toBe(1);
    const loaded = store.findAccountByUsername("acme", "alice");
    expect(loaded?.useCadence).toBe(true);

    store.createSession({
      tokenHashHex: "tokhash",
      accountId: "acc-1",
      tenantId: "acme",
      username: "alice",
      role: "user",
      csrfTokenHex: "csrf1",
      expiresAtMs: 5000,
      createdAtMs: 1000,
      revoked: false,
    });
    expect(store.findValidSession("tokhash", 2000)?.accountId).toBe("acc-1");
    store.revokeAllSessionsForAccount("acc-1");
    expect(store.findValidSession("tokhash", 2000)).toBeNull();

    store.createSession({
      tokenHashHex: "tokhash-rev",
      accountId: "acc-1",
      tenantId: "acme",
      username: "alice",
      role: "user",
      csrfTokenHex: "csrf2",
      expiresAtMs: 5000,
      createdAtMs: 1000,
      revoked: true,
    });
    expect(store.findValidSession("tokhash-rev", 2000)).toBeNull();

    store.appendAuditEvent({
      accountId: "acc-1",
      tenantId: "acme",
      username: "alice",
      eventType: "ENROLL",
      detail: { moveCount: 8 },
      createdAtMs: 1000,
    });
    expect(store.listAuditEventsForAccount("acc-1")).toHaveLength(1);

    store.deleteAccount("acc-1");
    expect(store.countAccounts()).toBe(0);
    store.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});

describe("PazzleStore schema migration to 2.0.0", () => {
  // Accounts table exactly as created by 1.0.0 (no protocol column).
  const V1_ACCOUNTS_DDL = `
    CREATE TABLE accounts (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      username TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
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
    );`;

  it("adds the protocol column to a 1.0.0 database, keeps rows, and is idempotent", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pazzle-migrate-"));
    const dbPath = path.join(tmpDir, "v1.sqlite");
    const raw = new DatabaseSync(dbPath);
    raw.exec(V1_ACCOUNTS_DDL);
    raw
      .prepare(
        `INSERT INTO accounts (id, tenant_id, username, display_name, role, scene_id, use_cadence, move_count,
          effective_bits, strength_tier, kdf_salt_hex, verifier_hash_hex, metadata_enc, lockout_profile,
          failed_attempts, locked_until_ms, last_failure_ms, created_at_ms, updated_at_ms)
         VALUES ('old-1', 'acme', 'olduser', 'Old User', 'user', 4, 1, 9, 88.5, 'strong', 'aa', 'bb', 'x.y.z',
          'strict', 2, 0, 500, 100, 200)`,
      )
      .run();
    const before = raw.prepare("PRAGMA table_info(accounts)").all() as unknown as { name: string }[];
    expect(before.map((c) => c.name)).not.toContain("protocol");
    raw.close();

    const store = new PazzleStore(dbPath);
    expect(store.accountColumns()).toContain("protocol");
    const old = store.findAccountByUsername("acme", "olduser");
    expect(old).toMatchObject({ id: "old-1", protocol: 1, sceneId: 4, useCadence: true, moveCount: 9, failedAttempts: 2, lockoutProfile: "strict" });

    // Existing accounts keep working: lockout updates and a rotation to protocol 2.
    store.updateAccountLockout("old-1", 3, 0, 600, 700);
    expect(store.findAccountById("old-1")?.failedAttempts).toBe(3);
    store.updateAccountCredential({
      id: "old-1",
      protocol: 2,
      sceneId: 8,
      useCadence: false,
      moveCount: 10,
      effectiveBits: 120,
      strengthTier: "maximum",
      kdfSaltHex: "cc",
      verifierHashHex: "dd",
      metadataEnc: "m.n.o",
      updatedAtMs: 800,
    });
    expect(store.findAccountById("old-1")).toMatchObject({ protocol: 2, sceneId: 8, useCadence: false, failedAttempts: 0 });
    store.close();

    // Opening again does not try to add the column twice.
    const reopened = new PazzleStore(dbPath);
    expect(reopened.accountColumns().filter((c) => c === "protocol")).toHaveLength(1);
    expect(reopened.findAccountById("old-1")?.protocol).toBe(2);
    reopened.close();

    // A row written by a 1.0.0 server after the column exists still defaults to protocol 1.
    const raw2 = new DatabaseSync(dbPath);
    raw2
      .prepare(
        `INSERT INTO accounts (id, tenant_id, username, display_name, scene_id, use_cadence, move_count,
          effective_bits, strength_tier, kdf_salt_hex, verifier_hash_hex, metadata_enc, created_at_ms, updated_at_ms)
         VALUES ('old-2', 'acme', 'second', 'Second', 0, 0, 6, 70, 'good', 'ee', 'ff', 'p.q.r', 1, 1)`,
      )
      .run();
    raw2.close();
    const third = new PazzleStore(dbPath);
    expect(third.findAccountById("old-2")?.protocol).toBe(1);
    third.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("creates new databases with the protocol column and stores protocol 2 accounts", () => {
    const store = new PazzleStore(":memory:");
    expect(store.accountColumns()).toContain("protocol");
    store.createAccount({
      id: "v2-1",
      tenantId: "acme",
      username: "palace.user",
      displayName: "Palace",
      role: "user",
      protocol: 2,
      sceneId: 9,
      useCadence: false,
      moveCount: 8,
      effectiveBits: 140,
      strengthTier: "maximum",
      kdfSaltHex: "aa",
      verifierHashHex: "bb",
      metadataEnc: "a.b.c",
      lockoutProfile: "enterprise",
      failedAttempts: 0,
      lockedUntilMs: 0,
      lastFailureMs: 0,
      createdAtMs: 1,
      updatedAtMs: 1,
    });
    expect(store.findAccountById("v2-1")).toMatchObject({ protocol: 2, sceneId: 9 });
    store.close();
  });
});
