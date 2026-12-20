import type { MoveTuple, WasmLockoutPolicy } from "../src/wasm/loader.ts";

export type LockoutProfileId = "enterprise" | "strict" | "interactive";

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
    | "ACCOUNT_DELETED";
  detailJson: string;
  createdAtMs: number;
}

export interface SequenceSubmission {
  sceneId: number;
  useCadence: boolean;
  durationMs: number;
  moves: MoveTuple[];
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
