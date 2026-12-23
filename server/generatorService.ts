import crypto from "node:crypto";
import type { PazzleWasmEngine, WasmSeedMarker } from "../src/wasm/loader.ts";
import { OPRF_KEY_INFO_STR, hexToBytes } from "../src/wasm/loader.ts";
import { ServiceError, normalizeTenant, normalizeUsername, requireRecentJourney } from "./authService.ts";
import {
  DEFAULT_ARGON2_PARAMS,
  type SecretConfig,
  decryptMetadata,
  encryptMetadata,
  hmacSha256Hex,
  randomHex,
  timingSafeStringEqual,
} from "./crypto.ts";
import type { PazzleStore } from "./db.ts";
import { type LockoutSnapshot, NO_FAILURES, applyLockoutFailure, attemptCounter, evaluateLockoutStatus } from "./lockout.ts";
import {
  base32Encode,
  buildOtpAuthUri,
  generateRecoveryCodes,
  normalizeRecoveryCode,
  verifyTotpCode,
} from "./totp.ts";
import { type DeviceCookie, type DeviceTokens, type TrustedDevice, findTrustedDevice, trustDevice } from "./trustedDevices.ts";
import { LOCKOUT_PROFILES, type SessionRecord } from "./types.ts";

const ATTEMPT_TTL_MS = 120_000;
const HEX_64_RE = /^[0-9a-f]{64}$/;
const HEX_32_RE = /^[0-9a-f]{32}$/;

export interface GeneratorServiceOptions {
  store: PazzleStore;
  wasm: PazzleWasmEngine;
  secrets: SecretConfig;
  issuer?: string;
  now?: () => number;
}

export interface GeneratorStatusView {
  configured: boolean;
  status: "none" | "pending" | "active";
  totpEnabled: boolean;
  userSeedHex: string | null;
  seedMarker: WasmSeedMarker | null;
  kdf: { memoryKiB: number; passes: number; parallelism: number } | null;
  recoveryCodesRemaining: number;
  lockout: {
    isLocked: boolean;
    remainingMs: number;
    failedAttempts: number;
    nextFailureDelayMs: number;
    autoResetAtMs: number | null;
    autoResetApplied: boolean;
    policyLabel: string;
  } | null;
  updatedAtMs: number | null;
}

export class PazzleGeneratorService {
  private readonly store: PazzleStore;
  private readonly wasm: PazzleWasmEngine;
  private readonly secrets: SecretConfig;
  private readonly issuer: string;
  private readonly now: () => number;

  constructor(options: GeneratorServiceOptions) {
    this.store = options.store;
    this.wasm = options.wasm;
    this.secrets = options.secrets;
    this.issuer = options.issuer ?? "Pazzle";
    this.now = options.now ?? Date.now;
  }

  getStatus(session: SessionRecord, deviceTokens?: DeviceTokens): GeneratorStatusView {
    const account = this.store.findAccountById(session.accountId);
    const config = account ? this.store.findGeneratorConfigByAccountId(account.id) : null;
    if (!account || !config) {
      return {
        configured: false,
        status: "none",
        totpEnabled: false,
        userSeedHex: null,
        seedMarker: null,
        kdf: null,
        recoveryCodesRemaining: 0,
        lockout: null,
        updatedAtMs: null,
      };
    }
    const nowMs = this.now();
    const policy = LOCKOUT_PROFILES[account.lockoutProfile];
    const device = findTrustedDevice(this.store, "generator", account.id, deviceTokens, nowMs);
    const lock = evaluateLockoutStatus(
      this.wasm,
      attemptCounter(device ?? config),
      policy,
      nowMs,
    );
    return {
      configured: config.status === "active",
      status: config.status,
      totpEnabled: config.totpEnabled,
      userSeedHex: config.userSeedHex,
      seedMarker: this.wasm.deriveSeedMarker(config.userSeedHex),
      kdf: {
        memoryKiB: config.kdfMemory,
        passes: config.kdfPasses,
        parallelism: config.kdfParallelism,
      },
      recoveryCodesRemaining: config.totpEnabled
        ? this.store.countRemainingRecoveryCodes(account.id)
        : 0,
      lockout: {
        isLocked: lock.isLocked,
        remainingMs: lock.remainingMs,
        failedAttempts: lock.state.failedAttempts,
        nextFailureDelayMs: lock.nextFailureDelayMs,
        autoResetAtMs: lock.autoResetAtMs,
        autoResetApplied: lock.autoResetApplied,
        policyLabel: policy.label,
      },
      updatedAtMs: config.updatedAtMs,
    };
  }

  setup(session: SessionRecord, enableTotp: boolean) {
    const account = this.store.findAccountById(session.accountId);
    if (!account) {
      throw new ServiceError(404, "ACCOUNT_NOT_FOUND", "Account no longer exists.");
    }
    if (this.store.findGeneratorConfigByAccountId(account.id)?.status === "active") {
      // Replacing the keys would silently lose every password made with them.
      throw new ServiceError(409, "GENERATOR_ACTIVE", "Your generator is already active. Turn it off before setting up a new one.");
    }
    const nowMs = this.now();
    const userSeedHex = randomHex(32);
    const oprfSeedHex = randomHex(32);
    const oprfSeedEnc = encryptMetadata({ oprfSeedHex }, this.secrets.encryptionKey);

    let totpSecretEnc: string | null = null;
    let totpSecretBase32: string | null = null;
    let otpauthUri: string | null = null;
    let recoveryCodes: string[] = [];

    if (enableTotp) {
      const secretBytes = crypto.randomBytes(20);
      totpSecretBase32 = base32Encode(new Uint8Array(secretBytes));
      totpSecretEnc = encryptMetadata(
        { secretHex: secretBytes.toString("hex") },
        this.secrets.encryptionKey,
      );
      otpauthUri = buildOtpAuthUri(
        this.issuer,
        `${account.username}@${account.tenantId}`,
        totpSecretBase32,
      );
      recoveryCodes = generateRecoveryCodes(8);
    }

    const kdf = {
      memoryKiB: Math.max(DEFAULT_ARGON2_PARAMS.memory, this.secrets.argon2.memory),
      passes: Math.max(DEFAULT_ARGON2_PARAMS.passes, this.secrets.argon2.passes),
      parallelism: this.secrets.argon2.parallelism,
    };

    this.store.upsertGeneratorConfig({
      accountId: account.id,
      tenantId: account.tenantId,
      username: account.username,
      status: "pending",
      userSeedHex,
      oprfSeedEnc,
      verifierHmacHex: null,
      kdfMemory: kdf.memoryKiB,
      kdfPasses: kdf.passes,
      kdfParallelism: kdf.parallelism,
      totpEnabled: enableTotp,
      totpSecretEnc,
      totpLastStep: -1,
      failedAttempts: 0,
      lockedUntilMs: 0,
      lastFailureMs: 0,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    });

    if (enableTotp) {
      const hashes = recoveryCodes.map((c) =>
        hmacSha256Hex(this.secrets.pepperKey, `recovery:${account.id}:${normalizeRecoveryCode(c)}`),
      );
      this.store.replaceRecoveryCodes(account.id, hashes, nowMs);
    } else {
      this.store.replaceRecoveryCodes(account.id, [], nowMs);
    }

    this.store.appendAuditEvent({
      accountId: account.id,
      tenantId: account.tenantId,
      username: account.username,
      eventType: "GENERATOR_SETUP",
      detail: { totpEnabled: enableTotp },
      createdAtMs: nowMs,
    });

    return {
      status: "pending" as const,
      userSeedHex,
      seedMarker: this.wasm.deriveSeedMarker(userSeedHex),
      kdf,
      totpEnabled: enableTotp,
      otpauthUri,
      totpSecretBase32,
      recoveryCodes,
    };
  }

  evaluate(params: {
    tenantId: string;
    username: string;
    blindedElementHex: string;
    totpCode?: string;
    activeSessionAccountId?: string | null;
    deviceTokens?: DeviceTokens;
  }) {
    const tenantId = normalizeTenant(params.tenantId);
    const username = normalizeUsername(params.username);
    const blinded = typeof params.blindedElementHex === "string" ? params.blindedElementHex.toLowerCase() : "";
    if (!HEX_64_RE.test(blinded)) {
      throw new ServiceError(400, "INVALID_BLINDED_ELEMENT", "Blinded OPRF element must be 32 hex-encoded bytes.");
    }

    const account = this.store.findAccountById(
      this.store.findAccountByUsername(tenantId, username)?.id ?? "",
    );
    const config = account ? this.store.findGeneratorConfigByAccountId(account.id) : null;

    if (!account || !config || (config.status === "pending" && params.activeSessionAccountId !== account.id)) {
      const decoySeed = hmacSha256Hex(this.secrets.pepperKey, `decoy-seed:${tenantId}:${username}`);
      const decoyOprf = hmacSha256Hex(this.secrets.pepperKey, `decoy-oprf:${tenantId}:${username}`);
      const evaluatedElementHex = this.safeOprfEvaluate(decoyOprf, blinded);
      return {
        attemptId: randomHex(16),
        evaluatedElementHex,
        userSeedHex: decoySeed,
        seedMarker: this.wasm.deriveSeedMarker(decoySeed),
        kdf: {
          memoryKiB: DEFAULT_ARGON2_PARAMS.memory,
          passes: DEFAULT_ARGON2_PARAMS.passes,
          parallelism: DEFAULT_ARGON2_PARAMS.parallelism,
        },
      };
    }

    const nowMs = this.now();
    const policy = LOCKOUT_PROFILES[account.lockoutProfile];
    const device = findTrustedDevice(this.store, "generator", account.id, params.deviceTokens, nowMs);
    const currentLock = evaluateLockoutStatus(
      this.wasm,
      attemptCounter(device ?? config),
      policy,
      nowMs,
    );

    if (currentLock.autoResetApplied) {
      this.saveAttempts(account.id, device, NO_FAILURES, nowMs);
      this.store.appendAuditEvent({
        accountId: account.id,
        tenantId,
        username,
        eventType: "AUTO_RESET",
        detail: { scope: "generator", reason: "quiet_window_elapsed" },
        createdAtMs: nowMs,
      });
    }

    if (currentLock.isLocked) {
      throw new ServiceError(
        429,
        "GENERATOR_LOCKED",
        "Password generator is temporarily locked after repeated failed attempts. Wait for the countdown.",
        {
          remainingMs: currentLock.remainingMs,
          lockedUntilMs: currentLock.state.lockedUntilMs,
          failedAttempts: currentLock.state.failedAttempts,
          autoResetAtMs: currentLock.autoResetAtMs,
        },
      );
    }

    if (config.totpEnabled && config.totpSecretEnc) {
      const rawCode = typeof params.totpCode === "string" ? params.totpCode.trim() : "";
      if (!rawCode) {
        throw new ServiceError(
          401,
          "TOTP_REQUIRED",
          "Enter the 6-digit code from your authenticator app (or a recovery code) before generating.",
        );
      }
      const { secretHex } = decryptMetadata(config.totpSecretEnc, this.secrets.encryptionKey) as {
        secretHex: string;
      };
      const totpRes = verifyTotpCode({
        secret: hexToBytes(secretHex),
        code: rawCode,
        nowMs,
        lastAcceptedStep: config.totpLastStep,
      });
      let mfaOk = false;
      if (totpRes.valid) {
        this.store.updateGeneratorTotpStep(account.id, totpRes.matchedStep, nowMs);
        mfaOk = true;
      } else {
        const normRecovery = normalizeRecoveryCode(rawCode);
        if (normRecovery.length >= 12) {
          const recHmac = hmacSha256Hex(
            this.secrets.pepperKey,
            `recovery:${account.id}:${normRecovery}`,
          );
          if (this.store.consumeRecoveryCode(account.id, recHmac, nowMs)) {
            this.store.appendAuditEvent({
              accountId: account.id,
              tenantId,
              username,
              eventType: "GENERATOR_RECOVERY_USED",
              detail: { remaining: this.store.countRemainingRecoveryCodes(account.id) },
              createdAtMs: nowMs,
            });
            mfaOk = true;
          }
        }
      }

      if (!mfaOk) {
        const updated = applyLockoutFailure(this.wasm, currentLock.state, policy, nowMs);
        this.saveAttempts(account.id, device, updated.state, nowMs);
        this.store.appendAuditEvent({
          accountId: account.id,
          tenantId,
          username,
          eventType: updated.isLocked ? "GENERATOR_LOCKOUT" : "GENERATOR_FAIL",
          detail: { reason: "totp_invalid", failedAttempts: updated.state.failedAttempts },
          createdAtMs: nowMs,
        });
        throw new ServiceError(
          updated.isLocked ? 429 : 401,
          updated.isLocked ? "GENERATOR_LOCKED" : "TOTP_INVALID",
          updated.isLocked
            ? `Authenticator code rejected. Generator locked for ${Math.ceil(updated.remainingMs / 1000)}s.`
            : "Authenticator code is invalid or was already used.",
          {
            failedAttempts: updated.state.failedAttempts,
            remainingMs: updated.remainingMs,
            lockedUntilMs: updated.state.lockedUntilMs,
            nextFailureDelayMs: updated.nextFailureDelayMs,
            autoResetAtMs: updated.autoResetAtMs,
          },
        );
      }
    }

    const { oprfSeedHex } = decryptMetadata(config.oprfSeedEnc, this.secrets.encryptionKey) as {
      oprfSeedHex: string;
    };
    const evaluatedElementHex = this.safeOprfEvaluate(oprfSeedHex, blinded);

    const attemptId = randomHex(16);
    const isSetup = config.status === "pending";
    this.store.createGeneratorAttempt({
      attemptId,
      accountId: account.id,
      tenantId,
      username,
      isSetup,
      expiresAtMs: nowMs + ATTEMPT_TTL_MS,
      createdAtMs: nowMs,
    });

    if (!isSetup) {
      // Count every active evaluation as a pending failure until /confirm proves the journey matched.
      const pending = applyLockoutFailure(this.wasm, currentLock.state, policy, nowMs);
      this.saveAttempts(account.id, device, pending.state, nowMs);
    }

    return {
      attemptId,
      evaluatedElementHex,
      userSeedHex: config.userSeedHex,
      seedMarker: this.wasm.deriveSeedMarker(config.userSeedHex),
      kdf: {
        memoryKiB: config.kdfMemory,
        passes: config.kdfPasses,
        parallelism: config.kdfParallelism,
      },
    };
  }

  confirmAttempt(params: {
    tenantId: string;
    username: string;
    attemptId: string;
    verifierHex: string;
    activeSessionAccountId?: string | null;
    deviceTokens?: DeviceTokens;
  }): { confirmed: true; activated: boolean; device: DeviceCookie } {
    const tenantId = normalizeTenant(params.tenantId);
    const username = normalizeUsername(params.username);
    const attemptId = typeof params.attemptId === "string" ? params.attemptId.toLowerCase() : "";
    const verifierHex = typeof params.verifierHex === "string" ? params.verifierHex.toLowerCase() : "";
    if (!HEX_32_RE.test(attemptId) || !HEX_64_RE.test(verifierHex)) {
      throw new ServiceError(400, "INVALID_CONFIRM", "Attempt ID or verifier format is invalid.");
    }
    const nowMs = this.now();
    const attempt = this.store.consumeGeneratorAttempt(attemptId, tenantId, username, nowMs);
    if (!attempt) {
      throw new ServiceError(
        401,
        "VERIFIER_MISMATCH",
        "Journey did not match, or this generation attempt expired. Check your key-check words before pasting.",
      );
    }
    const account = this.store.findAccountById(attempt.accountId);
    const config = account ? this.store.findGeneratorConfigByAccountId(account.id) : null;
    if (!account || !config) {
      throw new ServiceError(401, "VERIFIER_MISMATCH", "Generator configuration is no longer active.");
    }

    const candidateHmac = hmacSha256Hex(
      this.secrets.pepperKey,
      `verifier:${account.id}:${verifierHex}`,
    );

    if (attempt.isSetup) {
      if (params.activeSessionAccountId !== account.id) {
        throw new ServiceError(401, "UNAUTHENTICATED", "Sign in to confirm generator setup.");
      }
      if (config.status !== "pending") {
        throw new ServiceError(409, "GENERATOR_ACTIVE", "This generator was already confirmed with another journey.");
      }
      this.store.activateGeneratorConfig(account.id, candidateHmac, nowMs);
      this.store.appendAuditEvent({
        accountId: account.id,
        tenantId,
        username,
        eventType: "GENERATOR_ACTIVATED",
        detail: { totpEnabled: config.totpEnabled },
        createdAtMs: nowMs,
      });
      // Browsers trusted for an earlier generator have not proven this journey.
      this.store.deleteTrustedDevices(account.id, "generator");
      return { confirmed: true, activated: true, device: trustDevice(this.store, "generator", account.id, null, nowMs) };
    }

    const device = findTrustedDevice(this.store, "generator", account.id, params.deviceTokens, nowMs);
    if (config.verifierHmacHex && timingSafeStringEqual(candidateHmac, config.verifierHmacHex)) {
      this.saveAttempts(account.id, device, NO_FAILURES, nowMs);
      return { confirmed: true, activated: false, device: trustDevice(this.store, "generator", account.id, device, nowMs) };
    }

    const { failedAttempts, lockedUntilMs, lastFailureMs } = attemptCounter(device ?? config);
    const isLocked = lockedUntilMs > nowMs;
    const remainingMs = Math.max(0, lockedUntilMs - nowMs);
    const policy = LOCKOUT_PROFILES[account.lockoutProfile];
    this.store.appendAuditEvent({
      accountId: account.id,
      tenantId,
      username,
      eventType: isLocked ? "GENERATOR_LOCKOUT" : "GENERATOR_FAIL",
      detail: { reason: "verifier_mismatch", failedAttempts },
      createdAtMs: nowMs,
    });
    throw new ServiceError(
      isLocked ? 429 : 401,
      isLocked ? "GENERATOR_LOCKED" : "VERIFIER_MISMATCH",
      isLocked
        ? `Journey did not match. Generator locked for ${Math.ceil(remainingMs / 1000)}s.`
        : "Journey did not match your saved generator setup. Do not paste this password.",
      {
        failedAttempts,
        remainingMs,
        lockedUntilMs,
        nextFailureDelayMs: this.wasm.lockoutDelayMs(policy, failedAttempts + 1),
        autoResetAtMs: lastFailureMs > 0 ? lastFailureMs + policy.autoResetQuietMs : null,
      },
    );
  }

  disable(session: SessionRecord): { disabled: true } {
    if (this.store.findGeneratorConfigByAccountId(session.accountId)?.status === "active") {
      requireRecentJourney(session, this.now());
    }
    this.store.deleteGeneratorConfig(session.accountId);
    this.store.appendAuditEvent({
      accountId: session.accountId,
      tenantId: session.tenantId,
      username: session.username,
      eventType: "GENERATOR_DISABLED",
      detail: {},
      createdAtMs: this.now(),
    });
    return { disabled: true };
  }

  exportSettings(session: SessionRecord) {
    const account = this.store.findAccountById(session.accountId);
    const config = account ? this.store.findGeneratorConfigByAccountId(account.id) : null;
    if (!account || !config) {
      throw new ServiceError(404, "GENERATOR_NOT_CONFIGURED", "Password generator is not set up on this account.");
    }
    return {
      schema: "pazzle-generator-export-v1",
      exportedAt: new Date(this.now()).toISOString(),
      tenantId: account.tenantId,
      username: account.username,
      status: config.status,
      userSeedHex: config.userSeedHex,
      seedMarker: this.wasm.deriveSeedMarker(config.userSeedHex),
      kdf: {
        memoryKiB: config.kdfMemory,
        passes: config.kdfPasses,
        parallelism: config.kdfParallelism,
      },
      totpEnabled: config.totpEnabled,
      recoveryNote:
        "This file contains your public salt, visual marker, and derivation settings. It does NOT contain your journey, TOTP secret, or the server's encrypted OPRF key. If this server or your account is deleted, this file alone cannot reproduce your derived passwords; recovery requires the server backup and its encryption key.",
    };
  }

  /** A trusted browser is counted on its own; everyone else shares the generator's counter. */
  private saveAttempts(accountId: string, device: TrustedDevice | null, state: LockoutSnapshot, nowMs: number): void {
    if (device) {
      this.store.updateTrustedDeviceLockout(device.tokenHashHex, state, nowMs);
    } else {
      this.store.updateGeneratorLockout(accountId, state.failedAttempts, state.lockedUntilMs, state.lastFailureMs, nowMs);
    }
  }

  private safeOprfEvaluate(oprfSeedHex: string, blindedHex: string): string {
    try {
      return this.wasm.oprfEvaluate(oprfSeedHex, blindedHex, OPRF_KEY_INFO_STR);
    } catch {
      throw new ServiceError(400, "INVALID_BLINDED_ELEMENT", "Blinded OPRF element is not a valid group element.");
    }
  }
}
