import { randomHex, sha256Hex } from "./crypto.ts";
import type { PazzleStore } from "./db.ts";
import type { LockoutSnapshot } from "./lockout.ts";
import type { DeviceScope } from "./types.ts";

/**
 * Browsers that have proven a secret keep their own attempt counter, so failures from strangers
 * cannot lock the owner out. Trust is separate for the sign-in journey and the generator journey,
 * and is only given for proving that same journey: whoever can earn a new counter already knows
 * what the counter protects, so it adds no guesses.
 */

export const DEVICE_TTL_MS = 180 * 86_400_000;
export const MAX_DEVICES = 20;

/** Tokens sent by the browser, keyed by cookie id. */
export type DeviceTokens = Readonly<Record<string, string>>;

export interface DeviceCookie {
  id: string;
  token: string;
}

export interface TrustedDevice extends LockoutSnapshot {
  token: string;
  tokenHashHex: string;
}

/** Cookies are named per account and purpose, so one browser can be trusted for several accounts. */
function cookieId(scope: DeviceScope, accountId: string): string {
  return sha256Hex(`device:${scope}:${accountId}`).slice(0, 16);
}

export function findTrustedDevice(
  store: PazzleStore,
  scope: DeviceScope,
  accountId: string,
  tokens: DeviceTokens | undefined,
  nowMs: number,
): TrustedDevice | null {
  const token = tokens?.[cookieId(scope, accountId)];
  if (!token) {
    return null;
  }
  const tokenHashHex = sha256Hex(token);
  const counters = store.findTrustedDevice(tokenHashHex, accountId, scope, nowMs);
  return counters ? { ...counters, token, tokenHashHex } : null;
}

/** Call only after the secret for `scope` was proven. Renews `current` and clears its failures, or trusts a new browser. */
export function trustDevice(
  store: PazzleStore,
  scope: DeviceScope,
  accountId: string,
  current: TrustedDevice | null,
  nowMs: number,
): DeviceCookie {
  const token = current?.token ?? randomHex(32);
  store.saveTrustedDevice({ tokenHashHex: sha256Hex(token), accountId, scope, expiresAtMs: nowMs + DEVICE_TTL_MS, nowMs, keep: MAX_DEVICES });
  return { id: cookieId(scope, accountId), token };
}
