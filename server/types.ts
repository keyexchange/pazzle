import type { MoveTuple, PalaceMove, ProtocolVersion, WasmLockoutPolicy } from "../src/wasm/loader.ts";

export type LockoutProfileId = "enterprise" | "strict" | "interactive";

export interface GeneratorConfigRecord {
  accountId: string;
  tenantId: string;
  username: string;
  status: "pending" | "active";
  userSeedHex: string;
  oprfSeedEnc: string;
  verifierHmacHex: string | null;
  kdfMemory: number;
  kdfPasses: number;
  kdfParallelism: number;
  totpEnabled: boolean;
  totpSecretEnc: string | null;
  totpLastStep: number;
  failedAttempts: number;
  lockedUntilMs: number;
  lastFailureMs: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface GeneratorAttemptRecord {
  attemptId: string;
  accountId: string;
  tenantId: string;
  username: string;
  isSetup: boolean;
  expiresAtMs: number;
  consumed: boolean;
  createdAtMs: number;
}

export interface LockoutProfile extends WasmLockoutPolicy {
  id: LockoutProfileId;
  label: string;
  description: string;
  minEffectiveBits: number;
}

export interface AccountRecord {
  id: string;
  tenantId: string;
  username: string;
  displayName: string;
  role: "user" | "admin";
  /** Wire protocol of the enrolled sequence: 1 = shape worlds, 2 = memory palaces. */
  protocol: ProtocolVersion;
  sceneId: number;
  useCadence: boolean;
  moveCount: number;
  effectiveBits: number;
  strengthTier: string;
  kdfSaltHex: string;
  verifierHashHex: string;
  metadataEnc: string;
  lockoutProfile: LockoutProfileId;
  failedAttempts: number;
  lockedUntilMs: number;
  lastFailureMs: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SessionRecord {
  tokenHashHex: string;
  accountId: string;
  tenantId: string;
  username: string;
  role: "user" | "admin";
  csrfTokenHex: string;
  expiresAtMs: number;
  createdAtMs: number;
  revoked: boolean;
}

/** Which journey a trusted browser has proven. */
export type DeviceScope = "signin" | "generator";

export interface AuditEventRecord {
  id: number;
  accountId: string | null;
  tenantId: string;
  username: string;
  eventType:
    | "ENROLL"
    | "AUTH_SUCCESS"
    | "AUTH_FAIL"
    | "LOCKOUT_TRIGGERED"
    | "AUTO_RESET"
    | "ROTATE_SEQUENCE"
    | "POLICY_UPDATE"
    | "LOGOUT"
    | "ACCOUNT_DELETED"
    | "GENERATOR_SETUP"
    | "GENERATOR_ACTIVATED"
    | "GENERATOR_DISABLED"
    | "GENERATOR_FAIL"
    | "GENERATOR_LOCKOUT"
    | "GENERATOR_RECOVERY_USED";
  detailJson: string;
  createdAtMs: number;
}

/** Validated protocol 1 submission (shape worlds, scenes 0..5). */
export interface LegacySequenceSubmission {
  protocol: 1;
  sceneId: number;
  useCadence: boolean;
  durationMs: number;
  moves: MoveTuple[];
}

/** Validated protocol 2 submission (memory palaces, scenes 0..9). */
export interface PalaceSequenceSubmission {
  protocol: 2;
  sceneId: number;
  useCadence: boolean;
  durationMs: number;
  moves: PalaceMove[];
}

export type SequenceSubmission = LegacySequenceSubmission | PalaceSequenceSubmission;

/** True only for the policies below, not for names every object inherits, such as "constructor". */
export function isLockoutProfileId(raw: unknown): raw is LockoutProfileId {
  return typeof raw === "string" && Object.hasOwn(LOCKOUT_PROFILES, raw);
}

export const LOCKOUT_PROFILES: Record<LockoutProfileId, LockoutProfile> = {
  enterprise: {
    id: "enterprise",
    label: "Enterprise Standard",
    description: "3 grace tries, 2s doubling up to 24h cap, 24h quiet auto-reset, 60-bit minimum.",
    graceAttempts: 3,
    baseDelayMs: 2_000,
    multiplier: 2,
    maxDelayMs: 86_400_000,
    autoResetQuietMs: 86_400_000,
    minEffectiveBits: 60,
  },
  strict: {
    id: "strict",
    label: "High Assurance",
    description: "2 grace tries, 5s tripling up to 24h cap, 48h quiet auto-reset, 78-bit minimum.",
    graceAttempts: 2,
    baseDelayMs: 5_000,
    multiplier: 3,
    maxDelayMs: 86_400_000,
    autoResetQuietMs: 172_800_000,
    minEffectiveBits: 78,
  },
  interactive: {
    id: "interactive",
    label: "Interactive Demo Window",
    description: "2 grace tries, 2s doubling up to 32s cap, 20s quiet auto-reset, 50-bit minimum.",
    graceAttempts: 2,
    baseDelayMs: 2_000,
    multiplier: 2,
    maxDelayMs: 32_000,
    autoResetQuietMs: 20_000,
    minEffectiveBits: 50,
  },
};
