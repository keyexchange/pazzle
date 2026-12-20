import crypto from "node:crypto";
import { timingSafeStringEqual } from "./crypto.ts";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const TOTP_PERIOD_SEC = 30;
export const TOTP_DIGITS = 6;
export const TOTP_WINDOW_STEPS = 1;

export type HmacSha1Fn = (key: Uint8Array, message: Uint8Array) => Uint8Array;

export function nodeHmacSha1(key: Uint8Array, message: Uint8Array): Uint8Array {
  return new Uint8Array(crypto.createHmac("sha1", key).update(message).digest());
}

/** Encode arbitrary bytes as RFC 4648 uppercase Base32 without padding. */
export function base32Encode(bytes: Uint8Array): string {
  let out = "";
  let bits = 0;
  let bitBuf = 0;
  for (const byte of bytes) {
    bitBuf = (bitBuf << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(bitBuf >>> (bits - 5)) & 31]!;
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(bitBuf << (5 - bits)) & 31]!;
  }
  return out;
}

/** Decode RFC 4648 Base32 (ignoring whitespace and trailing '=' padding). */
export function base32Decode(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/[\s=-]+/g, "");
  const out: number[] = [];
  let bits = 0;
  let bitBuf = 0;
  for (let i = 0; i < clean.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]!);
    if (idx < 0) {
      throw new Error("Invalid Base32 character.");
    }
    bitBuf = (bitBuf << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((bitBuf >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

/** Compute an RFC 6238 SHA-1 TOTP code for a given Unix step counter. */
export function generateTotpForStep(
  secret: Uint8Array,
  step: number,
  digits = TOTP_DIGITS,
  hmacSha1: HmacSha1Fn = nodeHmacSha1,
): string {
  const counter = new Uint8Array(8);
  const view = new DataView(counter.buffer);
  const hi = Math.floor(step / 0x1_0000_0000);
  const lo = step >>> 0;
  view.setUint32(0, hi, false);
  view.setUint32(4, lo, false);

  const digest = hmacSha1(secret, counter);
  const offset = digest[digest.length - 1]! & 0x0f;
  const bin =
    ((digest[offset]! & 0x7f) << 24) |
    ((digest[offset + 1]! & 0xff) << 16) |
    ((digest[offset + 2]! & 0xff) << 8) |
    (digest[offset + 3]! & 0xff);
  const mod = 10 ** digits;
  return String(bin % mod).padStart(digits, "0");
}

export function verifyTotpCode(params: {
  secret: Uint8Array;
  code: string;
  nowMs: number;
  lastAcceptedStep: number;
  windowSteps?: number;
  hmacSha1?: HmacSha1Fn;
}): { valid: true; matchedStep: number } | { valid: false } {
  const cleaned = params.code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleaned)) {
    return { valid: false };
  }
  const currentStep = Math.floor(params.nowMs / 1000 / TOTP_PERIOD_SEC);
  const win = params.windowSteps ?? TOTP_WINDOW_STEPS;
  for (let delta = -win; delta <= win; delta += 1) {
    const step = currentStep + delta;
    if (step < 0 || step <= params.lastAcceptedStep) {
      continue;
    }
    const expected = generateTotpForStep(params.secret, step, TOTP_DIGITS, params.hmacSha1);
    if (timingSafeStringEqual(cleaned, expected)) {
      return { valid: true, matchedStep: step };
    }
  }
  return { valid: false };
}

export function buildOtpAuthUri(issuer: string, accountLabel: string, secretBase32: string): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(accountLabel)}`;
  const params = new URLSearchParams({
    secret: secretBase32,
    issuer,
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SEC),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

/** Generate 8 random one-time recovery codes (XXXX-XXXX-XXXX, unambiguous Crockford-like alphabet). */
export function generateRecoveryCodes(numCodes = 8): string[] {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const codes: string[] = [];
  for (let i = 0; i < numCodes; i += 1) {
    const bytes = crypto.randomBytes(12);
    let raw = "";
    for (let j = 0; j < 12; j += 1) {
      raw += alphabet[bytes[j]! & 31]!;
    }
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`);
  }
  return codes;
}

export function normalizeRecoveryCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
