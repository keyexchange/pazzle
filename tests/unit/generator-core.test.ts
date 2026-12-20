// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  base32Decode,
  base32Encode,
  buildOtpAuthUri,
  generateRecoveryCodes,
  generateTotpForStep,
  normalizeRecoveryCode,
  verifyTotpCode,
} from "../../server/totp.ts";
import {
  OUTPUT_PROFILES,
  getProfileSpec,
  normalizeSiteInput,
} from "../../src/core/siteNormalize.ts";
import type { LockoutPolicyInfo } from "../../src/types.ts";
import { renderMathLab } from "../../src/ui/components.ts";
import { renderCollisionBoundsCard, renderQrSvg, safeFilenameSlug } from "../../src/ui/generatorUi.ts";
import {
  PazzleWasmEngine,
  bytesToHex,
  hexToBytes,
} from "../../src/wasm/loader.ts";

let wasm: PazzleWasmEngine;
let legacyWasm: PazzleWasmEngine;

const POLICY: LockoutPolicyInfo = {
  id: "enterprise",
  label: "Enterprise Standard",
  description: "",
  graceAttempts: 3,
  baseDelayMs: 2000,
  multiplier: 2,
  maxDelayMs: 86_400_000,
  autoResetQuietMs: 86_400_000,
  minEffectiveBits: 60,
};

beforeAll(async () => {
  const bytes = fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm"));
  wasm = PazzleWasmEngine.fromModule(new WebAssembly.Module(bytes));
  const oldBytes = fs.readFileSync(path.resolve("tests/fixtures/pazzle_core_v1.0.0.wasm"));
  legacyWasm = await PazzleWasmEngine.fromBytes(oldBytes);
});

describe("siteNormalize", () => {
  it("normalizes hosts, labels, and rejects invalid inputs", () => {
    const rawUrl = ["  HTTPS://user:pw", "WWW.GitHub.COM:8443/org/repo?x=1#top "].join("@");
    expect(normalizeSiteInput(rawUrl, "host")).toEqual({
      ok: true,
      normalized: "github.com",
      mode: "host",
    });
    expect(normalizeSiteInput("www.example.org.", "host")).toEqual({
      ok: true,
      normalized: "example.org",
      mode: "host",
    });
    expect(normalizeSiteInput("www.", "host")).toEqual({
      ok: true,
      normalized: "www",
      mode: "host",
    });
    expect(normalizeSiteInput("", "host").ok).toBe(false);
    expect(normalizeSiteInput("http://[invalid", "host").ok).toBe(false);
    expect(normalizeSiteInput("-bad-.example", "host").ok).toBe(false);

    expect(normalizeSiteInput("  prod-api-key  ", "label")).toEqual({
      ok: true,
      normalized: "prod-api-key",
      mode: "label",
    });
    // Unicode NFC normalization: e + combining acute -> é
    expect(normalizeSiteInput("cafe\u0301", "label")).toEqual({
      ok: true,
      normalized: "caf\u00e9",
      mode: "label",
    });
    expect(normalizeSiteInput("x".repeat(257), "label").ok).toBe(false);
    // Multi-byte UTF-8 exceeding 256 bytes even when UTF-16 length <= 128
    expect(normalizeSiteInput("\u00e9".repeat(129), "label").ok).toBe(false);
    expect(normalizeSiteInput("bad\u0007bell", "label").ok).toBe(false);

    expect(OUTPUT_PROFILES).toHaveLength(4);
    expect(getProfileSpec("alnum20").truncated).toBe(true);
    expect(getProfileSpec("unknown" as "hex64").id).toBe("hex64");
    expect(safeFilenameSlug("GitHub.com/Org")).toBe("github.com-org");
    expect(safeFilenameSlug("!!!")).toBe("site");
  });
});

describe("WASM loader generator primitives & legacy compatibility", () => {
  it("converts hex and validates errors", () => {
    const b = hexToBytes("00abff");
    expect(bytesToHex(b)).toBe("00abff");
    expect(() => hexToBytes("abc")).toThrow("Invalid hex string.");
    expect(() => hexToBytes("zz")).toThrow("Invalid hex string.");
  });

  it("runs OPRF blind/evaluate/finalize, Argon2id, BLAKE3 derive, seed marker, QR, and birthday bound", () => {
    expect(wasm.supportsGenerator()).toBe(true);
    expect(legacyWasm.supportsGenerator()).toBe(false);

    const input = new TextEncoder().encode("palace-canonical-journey");
    const blindSeed = new Uint8Array(64).fill(7);
    const blinded = wasm.oprfBlind(input, blindSeed);
    expect(blinded.blindedHex).toHaveLength(64);

    const oprfSeed = "11".repeat(32);
    const evaluated = wasm.oprfEvaluate(oprfSeed, blinded.blindedHex);
    expect(evaluated).toHaveLength(64);

    const oprfOut = wasm.oprfFinalize(input, blinded.stateHex, evaluated);
    expect(oprfOut).toHaveLength(128);

    const userSeed = "22".repeat(32);
    const root = wasm.argon2idRoot(oprfOut, userSeed, { memoryKiB: 64, passes: 1, parallelism: 1 });
    expect(root).toHaveLength(64);

    const dHex = wasm.deriveSiteOutput(root, "github.com", 1, 0);
    expect(dHex.output).toBe(dHex.fullBlake3Hex);
    expect(dHex.output).toHaveLength(64);
    expect(dHex.truncatedWarning).toBe(false);

    const dAlnum = wasm.deriveSiteOutput(root, "github.com", 1, 3);
    expect(dAlnum.output).toHaveLength(20);
    expect(dAlnum.fullBlake3Hex).toBe(dHex.fullBlake3Hex);
    expect(dAlnum.truncatedWarning).toBe(true);

    const marker = wasm.deriveSeedMarker(userSeed);
    expect(marker.palaceId).toBeGreaterThanOrEqual(0);
    expect(marker.palaceId).toBeLessThan(10);
    expect(marker.tagHex).toHaveLength(8);

    const qr = wasm.encodeQrMatrix("otpauth://totp/Pazzle:alice?secret=JBSWY3DPEHPK3PXP");
    expect(qr.width).toBeGreaterThanOrEqual(21);
    const svg = renderQrSvg(qr, "QR");
    expect(svg.querySelectorAll("rect").length).toBeGreaterThan(100);

    expect(wasm.birthdayBoundLog10(18, 256)).toBeCloseTo(-41.3647, 3);

    // Invalid WASM op error paths
    expect(() => wasm.oprfBlind(new Uint8Array(0), blindSeed)).toThrow(/code 10/);
    expect(() => wasm.oprfEvaluate("aa".repeat(16), blinded.blindedHex)).toThrow(/code 20/);
    expect(() => wasm.deriveSiteOutput("aa".repeat(16), "x", 1, 0)).toThrow();
    expect(() => wasm.deriveSeedMarker("aa".repeat(4))).toThrow();
    expect(() => wasm.encodeQrMatrix("")).toThrow();

    // Legacy 1.0.0 WASM refuses generator calls cleanly
    expect(() => legacyWasm.deriveSeedMarker(userSeed)).toThrow(/out of date/);
    expect(() => legacyWasm.birthdayBoundLog10(18, 256)).toThrow(/out of date/);

    // Math Lab includes collision bounds on 2.1.0 and omits on a v2.0.0-like core without generator
    const labNew = renderMathLab(wasm, [POLICY], 8, false, "enterprise", () => {}, 2);
    expect(labNew.querySelector("[data-role='collision-bounds']")).not.toBeNull();
    const v20Like = Object.assign(Object.create(Object.getPrototypeOf(wasm)), wasm, { supportsGenerator: () => false });
    const labOld = renderMathLab(v20Like, [POLICY], 8, false, "enterprise", () => {}, 1);
    expect(labOld.querySelector("[data-role='collision-bounds']")).toBeNull();
    expect(renderCollisionBoundsCard(wasm).textContent).toContain("4.32 x 10^-42");
  });
});

describe("RFC 6238 TOTP & Base32", () => {
  it("matches all 6 official RFC 6238 Appendix B SHA-1 test vectors", () => {
    const secret = new TextEncoder().encode("12345678901234567890");
    const vectors: Array<[number, string]> = [
      [59, "94287082"],
      [1111111109, "07081804"],
      [1111111111, "14050471"],
      [1234567890, "89005924"],
      [2000000000, "69279037"],
      [20000000000, "65353130"],
    ];
    for (const [timeSec, expected] of vectors) {
      const step = Math.floor(timeSec / 30);
      expect(generateTotpForStep(secret, step, 8)).toBe(expected);
    }
  });

  it("handles Base32, window verification, replay rejection, otpauth URI, and recovery codes", () => {
    const raw = new Uint8Array([0x48, 0x65, 0x6c, 0x6c, 0x6f, 0xde, 0xad]);
    const enc = base32Encode(raw);
    expect(base32Decode(`${enc}===`)).toEqual(raw);
    // Exact 5-byte boundary (bits === 0 at end)
    const exact = new Uint8Array([1, 2, 3, 4, 5]);
    expect(base32Decode(base32Encode(exact))).toEqual(exact);
    expect(() => base32Decode("NOT!BASE32")).toThrow("Invalid Base32 character.");

    const secret = new TextEncoder().encode("12345678901234567890");
    const step = 100;
    const code = generateTotpForStep(secret, step, 6);
    expect(verifyTotpCode({ secret, code: "bad", nowMs: step * 30_000, lastAcceptedStep: -1 })).toEqual({ valid: false });
    expect(verifyTotpCode({ secret, code, nowMs: step * 30_000, lastAcceptedStep: -1 })).toEqual({ valid: true, matchedStep: step });
    // Previous step (-1) accepted when now is step + 1
    expect(verifyTotpCode({ secret, code, nowMs: (step + 1) * 30_000, lastAcceptedStep: -1 })).toEqual({ valid: true, matchedStep: step });
    // Replay rejected
    expect(verifyTotpCode({ secret, code, nowMs: step * 30_000, lastAcceptedStep: step })).toEqual({ valid: false });
    // Step 0 checks negative delta cleanly (step < 0 skip)
    expect(verifyTotpCode({ secret, code: "000000", nowMs: 0, lastAcceptedStep: -1 }).valid).toBe(false);

    const uri = buildOtpAuthUri("Pazzle", "alice@acme", enc);
    expect(uri).toContain("otpauth://totp/Pazzle:alice%40acme?");
    expect(uri).toContain(`secret=${enc}`);

    const codes = generateRecoveryCodes(8);
    expect(codes).toHaveLength(8);
    for (const c of codes) {
      expect(c).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      expect(normalizeRecoveryCode(c.toLowerCase())).toHaveLength(12);
    }
  });
});
