import type { MoveTuple, WasmEntropyEvaluation } from "./wasm/loader.ts";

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

export interface SequencePayload {
  sceneId: number;
  useCadence: boolean;
  durationMs: number;
  moves: MoveTuple[];
}

export type PublicEntropySummary = Omit<WasmEntropyEvaluation, "commitmentHex" | "canonicalHex">;

export type AppTab = "enroll" | "signin" | "practice" | "lab" | "vault";
