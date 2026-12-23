import crypto from "node:crypto";
import {
  LEGACY_SCENE_COUNT,
  PALACE_COUNT,
  type PazzleWasmEngine,
  type ProtocolVersion,
  type WasmEntropyEvaluation,
  type WasmEvalResult,
} from "../src/wasm/loader.ts";
import {
  decryptMetadata,
  encryptMetadata,
  hashCommitment,
  randomHex,
  type SecretConfig,
  sha256Hex,
  verifyCommitment,
} from "./crypto.ts";
import type { PazzleStore } from "./db.ts";
import { type LockoutSnapshot, NO_FAILURES, applyLockoutFailure, attemptCounter, evaluateLockoutStatus } from "./lockout.ts";
import { type DeviceCookie, type DeviceTokens, type TrustedDevice, findTrustedDevice, trustDevice } from "./trustedDevices.ts";
import {
  type AccountRecord,
  type AuditEventRecord,
  LOCKOUT_PROFILES,
  type LockoutProfileId,
  type SequenceSubmission,
  type SessionRecord,
} from "./types.ts";

const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const TENANT_RE = /^[a-z0-9][a-z0-9-]{1,31}$/;
const SESSION_TTL_MS = 30 * 60 * 1000; // 30-minute bounded session
const CHALLENGE_TTL_MS = 60 * 1000; // 60-second single-use challenge
const REAUTH_WINDOW_MS = 2 * 60 * 1000; // how recently a journey must have been replayed to destroy data

export class ServiceError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface AuthServiceOptions {
  store: PazzleStore;
  wasm: PazzleWasmEngine;
  secrets: SecretConfig;
  now?: () => number;
}

export function normalizeTenant(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new ServiceError(400, "INVALID_TENANT", "Organization ID must be a string.");
  }
  const clean = raw.trim().toLowerCase();
  if (!TENANT_RE.test(clean)) {
    throw new ServiceError(
      400,
      "INVALID_TENANT",
      "Organization ID must be 2 to 32 lowercase letters, digits, or hyphens.",
    );
  }
  return clean;
}

export function normalizeUsername(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new ServiceError(400, "INVALID_USERNAME", "Username must be a string.");
  }
  const clean = raw.trim().toLowerCase();
  if (!USERNAME_RE.test(clean)) {
    throw new ServiceError(
      400,
      "INVALID_USERNAME",
      "Username must be 3 to 32 lowercase letters, digits, dots, underscores, or hyphens.",
    );
  }
  return clean;
}

export function normalizeDisplayName(raw: unknown, fallback: string): string {
  if (typeof raw !== "string" || !raw.trim()) {
    return fallback;
  }
  const clean = raw.trim().replace(/\s+/g, " ");
  if (clean.length > 48) {
    throw new ServiceError(400, "INVALID_DISPLAY_NAME", "Display name must be 48 characters or fewer.");
  }
  return clean;
}

export function validateProfileId(raw: unknown): LockoutProfileId {
  if (raw === undefined || raw === null) {
    return "enterprise";
  }
  if (typeof raw === "string" && raw in LOCKOUT_PROFILES) {
    return raw as LockoutProfileId;
  }
  throw new ServiceError(400, "INVALID_POLICY", "Unsupported lockout policy profile.");
}

function isIntInRange(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}

/** Reads `protocol` from a request; missing means 1 so older clients keep working. */
export function validateProtocol(raw: unknown): ProtocolVersion {
  if (raw === undefined || raw === null) {
    return 1;
  }
  if (raw === 1 || raw === 2) {
    return raw;
  }
  throw new ServiceError(400, "INVALID_PROTOCOL", "Protocol must be 1 or 2.");
}

export function validateSequencePayload(raw: unknown): SequenceSubmission {
  if (!raw || typeof raw !== "object") {
    throw new ServiceError(400, "INVALID_SEQUENCE", "Sequence payload must be an object.");
  }
  const obj = raw as Record<string, unknown>;
  const protocol = validateProtocol(obj.protocol);
  const sceneId = obj.sceneId;
  const useCadence = obj.useCadence;
  const durationMs = obj.durationMs;
  const moves = obj.moves;
  const maxScene = protocol === 2 ? PALACE_COUNT - 1 : LEGACY_SCENE_COUNT - 1;

  if (!isIntInRange(sceneId, maxScene)) {
    throw new ServiceError(400, "INVALID_SCENE", `Scene selection must be between 0 and ${maxScene}.`);
  }
  if (typeof useCadence !== "boolean") {
    throw new ServiceError(400, "INVALID_CADENCE_FLAG", "Cadence toggle must be boolean.");
  }
  if (
    typeof durationMs !== "number" ||
    !Number.isFinite(durationMs) ||
    durationMs < 0 ||
    durationMs > 10_000
  ) {
    throw new ServiceError(
      400,
      "DURATION_EXCEEDED",
      "Sequence duration must stay within the 10-second window.",
    );
  }
  if (!Array.isArray(moves) || moves.length < 6 || moves.length > 16) {
    throw new ServiceError(400, "INVALID_MOVE_COUNT", "Sequence must contain between 6 and 16 moves.");
  }

  const records = moves.map((item, idx) => {
    if (!item || typeof item !== "object") {
      throw new ServiceError(400, "INVALID_MOVE", `Move ${idx + 1} is malformed.`);
    }
    return item as Record<string, unknown>;
  });
  const outOfRange = (idx: number): ServiceError =>
    new ServiceError(400, "INVALID_MOVE_BOUNDS", `Move ${idx + 1} has out-of-range fields.`);
  const base = { sceneId, useCadence, durationMs: Math.round(durationMs) };

  if (protocol === 2) {
    const palaceMoves = records.map((m, idx) => {
      const { locus, item, action, view, tint } = m;
      const cadence = m.cadence ?? 0;
      if (
        !isIntInRange(locus, 23) ||
        !isIntInRange(item, 23) ||
        !isIntInRange(action, 5) ||
        !isIntInRange(view, 7) ||
        !isIntInRange(tint, 3) ||
        !isIntInRange(cadence, 2)
      ) {
        throw outOfRange(idx);
      }
      return { locus, item, action, view, tint, cadence };
    });
    return { protocol: 2, ...base, moves: palaceMoves };
  }

  const legacyMoves = records.map((m, idx) => {
    const { node, verb, sector, harmonic } = m;
    const cadence = m.cadence ?? 0;
    if (
      !isIntInRange(node, 23) ||
      !isIntInRange(verb, 5) ||
      !isIntInRange(sector, 7) ||
      !isIntInRange(harmonic, 3) ||
      !isIntInRange(cadence, 2)
    ) {
      throw outOfRange(idx);
    }
    return { node, verb, sector, harmonic, cadence };
  });
  return { protocol: 1, ...base, moves: legacyMoves };
}

function varietyHint(protocol: ProtocolVersion): string {
  return protocol === 2
    ? "Visit stations off the numbered walk, use different things, and vary actions, views, or tints."
    : "Vary nodes, gestures, camera angles, or harmonics.";
}

/**
 * Destroying a generator loses every password made with it, so a session alone is not enough.
 * Sessions are only created by replaying (or enrolling) a journey, and signing in again issues a
 * new one, so a stolen older session never becomes fresh.
 */
export function requireRecentJourney(session: SessionRecord, nowMs: number): void {
  if (nowMs - session.createdAtMs > REAUTH_WINDOW_MS) {
    throw new ServiceError(403, "REAUTH_REQUIRED", "Replay your sign-in journey to confirm this change.");
  }
}

export function maskUsername(username: string): string {
  if (username.length <= 3) {
    return `${username[0]}**`;
  }
  return `${username.slice(0, 2)}${"*".repeat(Math.min(6, username.length - 3))}${username.slice(-1)}`;
}

export class PazzleAuthService {
  private readonly store: PazzleStore;
  private readonly wasm: PazzleWasmEngine;
  private readonly secrets: SecretConfig;
  private readonly now: () => number;

  constructor(options: AuthServiceOptions) {
    this.store = options.store;
    this.wasm = options.wasm;
    this.secrets = options.secrets;
    this.now = options.now ?? (() => Date.now());
  }

  /** Canonicalize, commit and score a sequence of either protocol through the WASM core. */
  private evaluate(sequence: SequenceSubmission, tenantId: string, username: string): WasmEvalResult {
    return this.wasm.evaluateSequence({ ...sequence, tenantId, username });
  }

  analyze(params: {
    tenantId: string;
    username: string;
    sequence: SequenceSubmission;
    profileId: LockoutProfileId;
  }): {
    evaluation: Omit<WasmEntropyEvaluation, "commitmentHex" | "canonicalHex">;
    meetsPolicy: boolean;
    minRequiredBits: number;
    maxAttempts100y: number;
  } {
    const profile = LOCKOUT_PROFILES[params.profileId];
    const evalRes = this.evaluate(params.sequence, params.tenantId, params.username);
    if (!evalRes.ok) {
      throw new ServiceError(400, "INVALID_SEQUENCE", "Sequence failed validation.");
    }
    const { commitmentHex: _c, canonicalHex: _k, ...publicEval } = evalRes;
    const maxAttempts100y = this.wasm.maxAttemptsInSeconds(profile, 100 * 31_557_600);
    return {
      evaluation: publicEval,
      meetsPolicy: publicEval.effectiveMinBits >= profile.minEffectiveBits,
      minRequiredBits: profile.minEffectiveBits,
      maxAttempts100y,
    };
  }

  enroll(params: {
    tenantId: string;
    username: string;
    displayName?: string;
    sequence: SequenceSubmission;
    profileId: LockoutProfileId;
  }): {
    account: ReturnType<PazzleAuthService["toPublicAccount"]>;
    sessionToken: string;
    csrfToken: string;
    evaluation: Omit<WasmEntropyEvaluation, "commitmentHex" | "canonicalHex">;
    device: DeviceCookie;
  } {
    const tenantId = normalizeTenant(params.tenantId);
    const username = normalizeUsername(params.username);
    const displayName = normalizeDisplayName(params.displayName, username);
    const profile = LOCKOUT_PROFILES[params.profileId];

    const existing = this.store.findAccountByUsername(tenantId, username);
    if (existing) {
      throw new ServiceError(409, "ACCOUNT_EXISTS", "An account with this username already exists.");
    }

    const evalRes = this.evaluate(params.sequence, tenantId, username);
    if (!evalRes.ok) {
      throw new ServiceError(400, "INVALID_SEQUENCE", "Sequence failed canonical validation.");
    }
    if (evalRes.effectiveMinBits < profile.minEffectiveBits) {
      throw new ServiceError(
        422,
        "WEAK_SEQUENCE",
        `Sequence effective entropy (${evalRes.effectiveMinBits.toFixed(1)} bits) is below the ${profile.label} minimum of ${profile.minEffectiveBits} bits. ${varietyHint(params.sequence.protocol)}`,
        {
          effectiveMinBits: evalRes.effectiveMinBits,
          minRequiredBits: profile.minEffectiveBits,
        },
      );
    }

    const nowMs = this.now();
    const accountId = crypto.randomUUID();
    const saltHex = randomHex(32);
    const verifierHashHex = hashCommitment(
      evalRes.commitmentHex,
      saltHex,
      this.secrets.pepperKey,
      this.secrets.argon2,
    );
    const metadataEnc = encryptMetadata(
      {
        enrolledDurationMs: params.sequence.durationMs,
        uniqueNodes: evalRes.uniqueNodes,
        uniqueVerbs: evalRes.uniqueVerbs,
        uniqueSectors: evalRes.uniqueSectors,
        uniqueHarmonics: evalRes.uniqueHarmonics,
        uniqueItems: evalRes.uniqueItems,
      },
      this.secrets.encryptionKey,
    );

    const record: AccountRecord = {
      id: accountId,
      tenantId,
      username,
      displayName,
      role: "user",
      protocol: params.sequence.protocol,
      sceneId: params.sequence.sceneId,
      useCadence: params.sequence.useCadence,
      moveCount: evalRes.moveCount,
      effectiveBits: evalRes.effectiveMinBits,
      strengthTier: evalRes.strengthTier,
      kdfSaltHex: saltHex,
      verifierHashHex,
      metadataEnc,
      lockoutProfile: profile.id,
      failedAttempts: 0,
      lockedUntilMs: 0,
      lastFailureMs: 0,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    this.store.createAccount(record);
    this.store.appendAuditEvent({
      accountId,
      tenantId,
      username,
      eventType: "ENROLL",
      detail: {
        protocol: record.protocol,
        moveCount: record.moveCount,
        effectiveBits: Number(record.effectiveBits.toFixed(2)),
        profile: record.lockoutProfile,
      },
      createdAtMs: nowMs,
    });

    const { sessionToken, csrfToken } = this.issueSession(record, nowMs);
    const { commitmentHex: _c, canonicalHex: _k, ...publicEval } = evalRes;
    return {
      account: this.toPublicAccount(record, nowMs),
      sessionToken,
      csrfToken,
      device: trustDevice(this.store, "signin", accountId, null, nowMs),
      evaluation: publicEval,
    };
  }

  issueChallenge(params: { tenantId: string; username: string; deviceTokens?: DeviceTokens }): {
    challengeNonce: string;
    expiresAtMs: number;
    lockout: {
      isLocked: boolean;
      remainingMs: number;
      failedAttempts: number;
      nextFailureDelayMs: number;
      autoResetAtMs: number | null;
      autoResetApplied: boolean;
      policyLabel: string;
    };
  } {
    const tenantId = normalizeTenant(params.tenantId);
    const username = normalizeUsername(params.username);
    const nowMs = this.now();
    const challengeNonce = randomHex(32);
    const expiresAtMs = nowMs + CHALLENGE_TTL_MS;

    this.store.createChallenge({
      nonceHex: challengeNonce,
      tenantId,
      username,
      expiresAtMs,
      createdAtMs: nowMs,
    });

    const account = this.store.findAccountByUsername(tenantId, username);
    if (!account) {
      // Do not reveal account non-existence or scene selection.
      const defaultPolicy = LOCKOUT_PROFILES.enterprise;
      return {
        challengeNonce,
        expiresAtMs,
        lockout: {
          isLocked: false,
          remainingMs: 0,
          failedAttempts: 0,
          nextFailureDelayMs: this.wasm.lockoutDelayMs(defaultPolicy, 1),
          autoResetAtMs: null,
          autoResetApplied: false,
          policyLabel: defaultPolicy.label,
        },
      };
    }

    const policy = LOCKOUT_PROFILES[account.lockoutProfile];
    const device = findTrustedDevice(this.store, "signin", account.id, params.deviceTokens, nowMs);
    const status = evaluateLockoutStatus(
      this.wasm,
      attemptCounter(device ?? account),
      policy,
      nowMs,
    );

    if (status.autoResetApplied) {
      this.saveAttempts(account.id, device, NO_FAILURES, nowMs);
      this.store.appendAuditEvent({
        accountId: account.id,
        tenantId,
        username,
        eventType: "AUTO_RESET",
        detail: { reason: "quiet_window_elapsed" },
        createdAtMs: nowMs,
      });
    }

    return {
      challengeNonce,
      expiresAtMs,
      lockout: {
        isLocked: status.isLocked,
        remainingMs: status.remainingMs,
        failedAttempts: status.state.failedAttempts,
        nextFailureDelayMs: status.nextFailureDelayMs,
        autoResetAtMs: status.autoResetAtMs,
        autoResetApplied: status.autoResetApplied,
        policyLabel: policy.label,
      },
    };
  }

  verify(params: {
    tenantId: string;
    username: string;
    challengeNonce: string;
    sequence: SequenceSubmission;
    deviceTokens?: DeviceTokens;
  }): {
    account: ReturnType<PazzleAuthService["toPublicAccount"]>;
    sessionToken: string;
    csrfToken: string;
    device: DeviceCookie;
  } {
    const tenantId = normalizeTenant(params.tenantId);
    const username = normalizeUsername(params.username);
    if (typeof params.challengeNonce !== "string" || !/^[0-9a-f]{64}$/.test(params.challengeNonce)) {
      throw new ServiceError(400, "INVALID_CHALLENGE", "Challenge nonce is missing or invalid.");
    }
    const nowMs = this.now();
    const consumed = this.store.consumeChallenge(params.challengeNonce, tenantId, username, nowMs);
    if (!consumed) {
      throw new ServiceError(
        401,
        "CHALLENGE_EXPIRED",
        "Challenge expired or was already used. Request a fresh challenge and try again.",
      );
    }

    const account = this.store.findAccountByUsername(tenantId, username);
    const evalRes = this.evaluate(params.sequence, tenantId, username);
    if (!evalRes.ok) {
      throw new ServiceError(400, "INVALID_SEQUENCE", "Sequence failed validation.");
    }

    if (!account) {
      // Equalize timing against missing-account enumeration by running a dummy Argon2id pass.
      const dummySalt = sha256Hex(`dummy-salt:${tenantId}:${username}`);
      hashCommitment(evalRes.commitmentHex, dummySalt, this.secrets.pepperKey, this.secrets.argon2);
      throw new ServiceError(401, "AUTH_FAILED", "Sequence verification failed.");
    }

    const policy = LOCKOUT_PROFILES[account.lockoutProfile];
    const device = findTrustedDevice(this.store, "signin", account.id, params.deviceTokens, nowMs);
    const currentStatus = evaluateLockoutStatus(
      this.wasm,
      attemptCounter(device ?? account),
      policy,
      nowMs,
    );

    if (currentStatus.autoResetApplied) {
      this.saveAttempts(account.id, device, NO_FAILURES, nowMs);
      this.store.appendAuditEvent({
        accountId: account.id,
        tenantId,
        username,
        eventType: "AUTO_RESET",
        detail: { reason: "quiet_window_elapsed" },
        createdAtMs: nowMs,
      });
    }

    if (currentStatus.isLocked) {
      throw new ServiceError(
        429,
        "ACCOUNT_LOCKED",
        "Account is temporarily locked due to repeated failed attempts. Wait for the countdown to clear.",
        {
          remainingMs: currentStatus.remainingMs,
          lockedUntilMs: currentStatus.state.lockedUntilMs,
          failedAttempts: currentStatus.state.failedAttempts,
          autoResetAtMs: currentStatus.autoResetAtMs,
        },
      );
    }

    const matched = verifyCommitment(
      evalRes.commitmentHex,
      account.kdfSaltHex,
      account.verifierHashHex,
      this.secrets.pepperKey,
      this.secrets.argon2,
    );

    if (!matched) {
      const updated = applyLockoutFailure(
        this.wasm,
        currentStatus.state,
        policy,
        nowMs,
      );
      this.saveAttempts(account.id, device, updated.state, nowMs);
      this.store.appendAuditEvent({
        accountId: account.id,
        tenantId,
        username,
        eventType: updated.isLocked ? "LOCKOUT_TRIGGERED" : "AUTH_FAIL",
        detail: {
          failedAttempts: updated.state.failedAttempts,
          lockoutMs: updated.remainingMs,
        },
        createdAtMs: nowMs,
      });

      const status = updated.isLocked ? 429 : 401;
      const code = updated.isLocked ? "ACCOUNT_LOCKED" : "AUTH_FAILED";
      const message = updated.isLocked
        ? `Sequence did not match. Exponential backoff locked sign-in for ${Math.ceil(updated.remainingMs / 1000)}s.`
        : "Sequence did not match. Check the place, the order of your steps, and each gesture and view.";
      throw new ServiceError(status, code, message, {
        failedAttempts: updated.state.failedAttempts,
        remainingMs: updated.remainingMs,
        lockedUntilMs: updated.state.lockedUntilMs,
        nextFailureDelayMs: updated.nextFailureDelayMs,
        autoResetAtMs: updated.autoResetAtMs,
      });
    }

    // Valid match: clear the counter this browser was held to and issue a fresh session.
    this.saveAttempts(account.id, device, NO_FAILURES, nowMs);
    this.store.appendAuditEvent({
      accountId: account.id,
      tenantId,
      username,
      eventType: "AUTH_SUCCESS",
      detail: { durationMs: params.sequence.durationMs },
      createdAtMs: nowMs,
    });

    const refreshed = this.store.findAccountById(account.id)!;
    const { sessionToken, csrfToken } = this.issueSession(refreshed, nowMs);
    return {
      account: this.toPublicAccount(refreshed, nowMs),
      sessionToken,
      csrfToken,
      device: trustDevice(this.store, "signin", account.id, device, nowMs),
    };
  }

  getAuthenticatedSession(rawSessionToken: string): {
    session: SessionRecord;
    account: ReturnType<PazzleAuthService["toPublicAccount"]>;
    auditEvents: AuditEventRecord[];
  } | null {
    const nowMs = this.now();
    const tokenHash = sha256Hex(rawSessionToken);
    const session = this.store.findValidSession(tokenHash, nowMs);
    if (!session) {
      return null;
    }
    const account = this.store.findAccountById(session.accountId)!;
    const auditEvents = this.store.listAuditEventsForAccount(account.id, 20);
    return {
      session,
      account: this.toPublicAccount(account, nowMs),
      auditEvents,
    };
  }

  rotateSequence(params: {
    session: SessionRecord;
    currentSequence: SequenceSubmission;
    newSequence: SequenceSubmission;
    deviceTokens?: DeviceTokens;
  }): ReturnType<PazzleAuthService["toPublicAccount"]> {
    const account = this.store.findAccountById(params.session.accountId);
    if (!account) {
      throw new ServiceError(404, "ACCOUNT_NOT_FOUND", "Account no longer exists.");
    }
    const curEval = this.evaluate(params.currentSequence, account.tenantId, account.username);
    if (
      !curEval.ok ||
      !verifyCommitment(
        curEval.commitmentHex,
        account.kdfSaltHex,
        account.verifierHashHex,
        this.secrets.pepperKey,
        this.secrets.argon2,
      )
    ) {
      throw new ServiceError(401, "CURRENT_SEQUENCE_INVALID", "Current sequence did not match.");
    }

    const newEval = this.evaluate(params.newSequence, account.tenantId, account.username);
    const policy = LOCKOUT_PROFILES[account.lockoutProfile];
    if (!newEval.ok || newEval.effectiveMinBits < policy.minEffectiveBits) {
      throw new ServiceError(
        422,
        "WEAK_SEQUENCE",
        `New sequence must reach at least ${policy.minEffectiveBits} effective bits.`,
      );
    }

    const nowMs = this.now();
    const saltHex = randomHex(32);
    const verifierHashHex = hashCommitment(
      newEval.commitmentHex,
      saltHex,
      this.secrets.pepperKey,
      this.secrets.argon2,
    );
    const metadataEnc = encryptMetadata(
      {
        enrolledDurationMs: params.newSequence.durationMs,
        uniqueNodes: newEval.uniqueNodes,
        uniqueVerbs: newEval.uniqueVerbs,
        uniqueSectors: newEval.uniqueSectors,
        uniqueHarmonics: newEval.uniqueHarmonics,
        uniqueItems: newEval.uniqueItems,
      },
      this.secrets.encryptionKey,
    );

    this.store.updateAccountCredential({
      id: account.id,
      protocol: params.newSequence.protocol,
      sceneId: params.newSequence.sceneId,
      useCadence: params.newSequence.useCadence,
      moveCount: newEval.moveCount,
      effectiveBits: newEval.effectiveMinBits,
      strengthTier: newEval.strengthTier,
      kdfSaltHex: saltHex,
      verifierHashHex,
      metadataEnc,
      updatedAtMs: nowMs,
    });
    // Other browsers were trusted for the old journey, which may be why it is being changed.
    const device = findTrustedDevice(this.store, "signin", account.id, params.deviceTokens, nowMs);
    this.store.deleteTrustedDevices(account.id, "signin", device?.tokenHashHex);
    this.store.appendAuditEvent({
      accountId: account.id,
      tenantId: account.tenantId,
      username: account.username,
      eventType: "ROTATE_SEQUENCE",
      detail: {
        protocol: params.newSequence.protocol,
        moveCount: newEval.moveCount,
        effectiveBits: Number(newEval.effectiveMinBits.toFixed(2)),
      },
      createdAtMs: nowMs,
    });

    const updated = this.store.findAccountById(account.id)!;
    return this.toPublicAccount(updated, nowMs);
  }

  updatePolicy(session: SessionRecord, profileId: LockoutProfileId): ReturnType<PazzleAuthService["toPublicAccount"]> {
    const account = this.store.findAccountById(session.accountId);
    if (!account) {
      throw new ServiceError(404, "ACCOUNT_NOT_FOUND", "Account no longer exists.");
    }
    const nowMs = this.now();
    this.store.updateAccountPolicy(account.id, profileId, nowMs);
    this.store.appendAuditEvent({
      accountId: account.id,
      tenantId: account.tenantId,
      username: account.username,
      eventType: "POLICY_UPDATE",
      detail: { profile: profileId },
      createdAtMs: nowMs,
    });
    const updated = this.store.findAccountById(account.id)!;
    return this.toPublicAccount(updated, nowMs);
  }

  logout(session: SessionRecord): void {
    const nowMs = this.now();
    this.store.revokeAllSessionsForAccount(session.accountId);
    this.store.appendAuditEvent({
      accountId: session.accountId,
      tenantId: session.tenantId,
      username: session.username,
      eventType: "LOGOUT",
      detail: {},
      createdAtMs: nowMs,
    });
  }

  deleteAccount(session: SessionRecord): void {
    const nowMs = this.now();
    requireRecentJourney(session, nowMs);
    this.store.revokeAllSessionsForAccount(session.accountId);
    this.store.appendAuditEvent({
      accountId: null,
      tenantId: session.tenantId,
      username: session.username,
      eventType: "ACCOUNT_DELETED",
      detail: {},
      createdAtMs: nowMs,
    });
    this.store.deleteAccount(session.accountId);
  }

  /** A trusted browser is counted on its own; everyone else shares the account's counter. */
  private saveAttempts(accountId: string, device: TrustedDevice | null, state: LockoutSnapshot, nowMs: number): void {
    if (device) {
      this.store.updateTrustedDeviceLockout(device.tokenHashHex, state, nowMs);
    } else {
      this.store.updateAccountLockout(accountId, state.failedAttempts, state.lockedUntilMs, state.lastFailureMs, nowMs);
    }
  }

  private issueSession(account: AccountRecord, nowMs: number): { sessionToken: string; csrfToken: string } {
    const sessionToken = randomHex(32);
    const csrfToken = randomHex(32);
    this.store.createSession({
      tokenHashHex: sha256Hex(sessionToken),
      accountId: account.id,
      tenantId: account.tenantId,
      username: account.username,
      role: account.role,
      csrfTokenHex: csrfToken,
      expiresAtMs: nowMs + SESSION_TTL_MS,
      createdAtMs: nowMs,
      revoked: false,
    });
    return { sessionToken, csrfToken };
  }

  toPublicAccount(account: AccountRecord, nowMs: number) {
    const policy = LOCKOUT_PROFILES[account.lockoutProfile];
    const lockout = evaluateLockoutStatus(
      this.wasm,
      {
        failedAttempts: account.failedAttempts,
        lockedUntilMs: account.lockedUntilMs,
        lastFailureMs: account.lastFailureMs,
      },
      policy,
      nowMs,
    );
    const metadata = decryptMetadata(account.metadataEnc, this.secrets.encryptionKey);
    return {
      id: account.id,
      tenantId: account.tenantId,
      usernameMasked: maskUsername(account.username),
      displayName: account.displayName,
      role: account.role,
      protocol: account.protocol,
      sceneId: account.sceneId,
      useCadence: account.useCadence,
      moveCount: account.moveCount,
      effectiveBits: account.effectiveBits,
      strengthTier: account.strengthTier,
      lockoutProfile: account.lockoutProfile,
      policy,
      lockout: {
        isLocked: lockout.isLocked,
        remainingMs: lockout.remainingMs,
        failedAttempts: lockout.state.failedAttempts,
        nextFailureDelayMs: lockout.nextFailureDelayMs,
        autoResetAtMs: lockout.autoResetAtMs,
      },
      metadata,
      createdAtMs: account.createdAtMs,
      updatedAtMs: account.updatedAtMs,
    };
  }
}
