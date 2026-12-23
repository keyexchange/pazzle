import type { PazzleWasmEngine, WasmLockoutPolicy } from "../src/wasm/loader.ts";

export interface LockoutSnapshot {
  failedAttempts: number;
  lockedUntilMs: number;
  lastFailureMs: number;
}

export const NO_FAILURES: Readonly<LockoutSnapshot> = { failedAttempts: 0, lockedUntilMs: 0, lastFailureMs: 0 };

/** Just the counters of an account, generator or trusted device record. */
export function attemptCounter(record: LockoutSnapshot): LockoutSnapshot {
  return { failedAttempts: record.failedAttempts, lockedUntilMs: record.lockedUntilMs, lastFailureMs: record.lastFailureMs };
}

export interface LockoutStatus {
  state: LockoutSnapshot;
  isLocked: boolean;
  remainingMs: number;
  autoResetApplied: boolean;
  nextFailureDelayMs: number;
  autoResetAtMs: number | null;
}

export function evaluateLockoutStatus(
  wasm: PazzleWasmEngine,
  snapshot: LockoutSnapshot,
  policy: WasmLockoutPolicy,
  nowMs: number,
): LockoutStatus {
  let state: LockoutSnapshot = { ...snapshot };
  let autoResetApplied = false;

  if (
    state.failedAttempts > 0 &&
    policy.autoResetQuietMs > 0 &&
    nowMs >= state.lastFailureMs + policy.autoResetQuietMs
  ) {
    state = { failedAttempts: 0, lockedUntilMs: 0, lastFailureMs: 0 };
    autoResetApplied = true;
  }

  const remainingMs = Math.max(0, state.lockedUntilMs - nowMs);
  const isLocked = remainingMs > 0;
  const nextFailureDelayMs = wasm.lockoutDelayMs(policy, state.failedAttempts + 1);
  const autoResetAtMs =
    state.failedAttempts > 0 && policy.autoResetQuietMs > 0
      ? state.lastFailureMs + policy.autoResetQuietMs
      : null;

  return {
    state,
    isLocked,
    remainingMs,
    autoResetApplied,
    nextFailureDelayMs,
    autoResetAtMs,
  };
}

export function applyLockoutFailure(
  wasm: PazzleWasmEngine,
  snapshot: LockoutSnapshot,
  policy: WasmLockoutPolicy,
  nowMs: number,
): LockoutStatus {
  const current = evaluateLockoutStatus(wasm, snapshot, policy, nowMs);
  const failedAttempts = current.state.failedAttempts + 1;
  const delayMs = wasm.lockoutDelayMs(policy, failedAttempts);
  const lockedUntilMs = delayMs > 0 ? nowMs + delayMs : 0;
  const nextState: LockoutSnapshot = {
    failedAttempts,
    lockedUntilMs,
    lastFailureMs: nowMs,
  };
  return {
    state: nextState,
    isLocked: delayMs > 0,
    remainingMs: delayMs,
    autoResetApplied: current.autoResetApplied,
    nextFailureDelayMs: wasm.lockoutDelayMs(policy, failedAttempts + 1),
    autoResetAtMs:
      policy.autoResetQuietMs > 0 ? nowMs + policy.autoResetQuietMs : null,
  };
}
