import type { MoveTuple, PalaceMove, ProtocolVersion, WasmEntropyEvaluation } from "./wasm/loader.ts";

export type LockoutProfileId = "enterprise" | "strict" | "interactive";

export interface LockoutPolicyInfo {
  id: LockoutProfileId;
  label: string;
  description: string;
  graceAttempts: number;
  baseDelayMs: number;
  multiplier: number;
  maxDelayMs: number;
  autoResetQuietMs: number;
  minEffectiveBits: number;
}

export interface LockoutStateInfo {
  isLocked: boolean;
  remainingMs: number;
  failedAttempts: number;
  nextFailureDelayMs: number;
  autoResetAtMs: number | null;
  autoResetApplied?: boolean;
  policyLabel?: string;
}

export interface PublicAccountInfo {
  id: string;
  tenantId: string;
  usernameMasked: string;
  displayName: string;
  role: "user" | "admin";
  /** 1 = shape worlds (scenes 0..5), 2 = memory palaces (scenes 0..9). */
  protocol: ProtocolVersion;
  sceneId: number;
  useCadence: boolean;
  moveCount: number;
  effectiveBits: number;
  strengthTier: string;
  lockoutProfile: LockoutProfileId;
  policy: LockoutPolicyInfo;
  lockout: LockoutStateInfo;
  metadata: Record<string, unknown>;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AuditEventInfo {
  id: number;
  accountId: string | null;
  tenantId: string;
  username: string;
  eventType: string;
  detailJson: string;
  createdAtMs: number;
}

/** Legacy v1 journey through a shape world (protocol 1, scenes 0..5). */
export interface SequencePayload {
  protocol?: 1;
  sceneId: number;
  useCadence: boolean;
  durationMs: number;
  moves: MoveTuple[];
}

/** Memory-palace journey (protocol 2, scenes 0..9). */
export interface PalaceSequencePayload {
  protocol: 2;
  sceneId: number;
  useCadence: boolean;
  durationMs: number;
  moves: PalaceMove[];
}

export type AnySequencePayload = SequencePayload | PalaceSequencePayload;
export type { ProtocolVersion };

export type PublicEntropySummary = Omit<WasmEntropyEvaluation, "commitmentHex" | "canonicalHex">;

export type AppTab = "enroll" | "signin" | "generate" | "lab" | "vault";

export interface GeneratorKdfParams {
  memoryKiB: number;
  passes: number;
  parallelism: number;
}

export interface SeedMarkerInfo {
  palaceId: number;
  itemId: number;
  tintId: number;
  startStation: number;
  endStation: number;
  tagHex: string;
}

export interface GeneratorStatusInfo {
  configured: boolean;
  status: "none" | "pending" | "active";
  totpEnabled: boolean;
  userSeedHex: string | null;
  seedMarker: SeedMarkerInfo | null;
  kdf: GeneratorKdfParams | null;
  recoveryCodesRemaining: number;
  lockout: LockoutStateInfo | null;
  updatedAtMs: number | null;
}

export interface GeneratorSetupInfo {
  status: "pending";
  userSeedHex: string;
  seedMarker: SeedMarkerInfo;
  kdf: GeneratorKdfParams;
  totpEnabled: boolean;
  otpauthUri: string | null;
  totpSecretBase32: string | null;
  recoveryCodes: string[];
}
