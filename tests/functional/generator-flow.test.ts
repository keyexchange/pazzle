import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRequestHandler } from "../../server/app.ts";
import { PazzleAuthService } from "../../server/authService.ts";
import { PazzleStore } from "../../server/db.ts";
import { PazzleGeneratorService } from "../../server/generatorService.ts";
import { base32Decode, generateTotpForStep } from "../../server/totp.ts";
import { ApiError, PazzleApiClient } from "../../src/services/apiClient.ts";
import { PazzleWasmEngine, hexToBytes } from "../../src/wasm/loader.ts";

let wasm: PazzleWasmEngine;
let store: PazzleStore;
let auth: PazzleAuthService;
let generator: PazzleGeneratorService;
let server: http.Server;
let baseUrl: string;
let clockMs = 1_700_000_000_000;

function makeCookieFetch(): typeof fetch {
  const jar = new Map<string, string>();
  return async (input, init) => {
    const rawUrl = typeof input === "string" ? input : input.toString();
    const url = rawUrl.startsWith(".") ? `${baseUrl}${rawUrl.slice(1)}` : rawUrl;
    const headers = new Headers(init?.headers);
    if (jar.size > 0) {
      headers.set("cookie", Array.from(jar.entries()).map(([k, v]) => `${k}=${v}`).join("; "));
    }
    const resp = await fetch(url, { ...init, headers });
    const setCookies = resp.headers.getSetCookie();
    for (const sc of setCookies) {
      const [pair] = sc.split(";");
      if (!pair) continue;
      const idx = pair.indexOf("=");
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      if (sc.includes("Max-Age=0")) {
        jar.delete(k);
      } else {
        jar.set(k, v);
      }
    }
    return resp;
  };
}

const STRONG_JOURNEY = {
  protocol: 2 as const,
  sceneId: 2,
  useCadence: false,
  durationMs: 4200,
  moves: Array.from({ length: 8 }, (_, i) => ({
    locus: (i * 5 + 1) % 24,
    item: (i * 7 + 2) % 24,
    action: i % 6,
    view: i % 8,
    tint: i % 4,
    cadence: 0,
  })),
};

function canonicalBytes(journey = STRONG_JOURNEY): Uint8Array {
  const ev = wasm.evaluateSequence({ ...journey, tenantId: "acme", username: "alice" });
  if (!ev.ok) throw new Error("eval failed");
  return hexToBytes(ev.canonicalHex);
}

beforeAll(async () => {
  wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
  store = new PazzleStore(":memory:");
  const secrets = {
    pepperKey: crypto.randomBytes(32),
    encryptionKey: crypto.randomBytes(32),
    argon2: { memory: 64, passes: 1, parallelism: 1, tagLength: 32 },
  };
  auth = new PazzleAuthService({ store, wasm, secrets, now: () => clockMs });
  generator = new PazzleGeneratorService({ store, wasm, secrets, now: () => clockMs });
  const handler = createRequestHandler({ auth, store, wasm, generator, now: () => clockMs });
  server = http.createServer((req, res) => void handler(req, res));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  store.close();
});

describe("Functional HTTP password generator & TOTP flow", () => {
  it("enforces auth, decoys, OPRF, real 64 MiB Argon2id, lockout, auto-reset, TOTP, step replay, and recovery codes", async () => {
    const anon = new PazzleApiClient({ fetchImpl: makeCookieFetch() });
    const client = new PazzleApiClient({ fetchImpl: makeCookieFetch() });

    const health = await anon.health();
    expect(health.generator).toBe(true);
    expect(health.version).toBe("2.2.0");

    // Unauthenticated calls rejected
    await expect(anon.generatorStatus()).rejects.toMatchObject({ status: 401 });
    await expect(anon.generatorExport()).rejects.toMatchObject({ status: 401 });
    await expect(anon.generatorSetup(false)).rejects.toMatchObject({ status: 401 });
    await expect(anon.generatorDisable()).rejects.toMatchObject({ status: 401 });

    // Deterministic decoy for unknown account
    const b1 = wasm.oprfBlind(canonicalBytes(), new Uint8Array(64).fill(1));
    const decoy1 = await anon.generatorEvaluate({ tenantId: "acme", username: "nobody", blindedElementHex: b1.blindedHex });
    const decoy2 = await anon.generatorEvaluate({ tenantId: "acme", username: "nobody", blindedElementHex: b1.blindedHex });
    expect(decoy1.userSeedHex).toBe(decoy2.userSeedHex);
    expect(decoy1.evaluatedElementHex).toBe(decoy2.evaluatedElementHex);
    expect(decoy1.seedMarker.tagHex).toHaveLength(8);
    await expect(
      anon.generatorConfirm({ tenantId: "acme", username: "nobody", attemptId: decoy1.attemptId, verifierHex: "aa".repeat(32) }),
    ).rejects.toMatchObject({ status: 401, code: "VERIFIER_MISMATCH" });

    // Validation errors
    await expect(anon.generatorEvaluate({ tenantId: "acme", username: "nobody", blindedElementHex: "short" })).rejects.toMatchObject({ status: 400 });
    await expect(anon.generatorEvaluate({ tenantId: "acme", username: "nobody", blindedElementHex: "ff".repeat(32) })).rejects.toMatchObject({ status: 400 });
    await expect(anon.generatorConfirm({ tenantId: "acme", username: "nobody", attemptId: "bad", verifierHex: "bad" })).rejects.toMatchObject({ status: 400 });
    // Also exercise empty body fallback on generator endpoints
    await expect(anon.generatorEvaluate({} as { tenantId: string; username: string; blindedElementHex: string })).rejects.toMatchObject({ status: 400 });
    await expect(anon.generatorConfirm({} as { tenantId: string; username: string; attemptId: string; verifierHex: string })).rejects.toMatchObject({ status: 400 });

    // Enroll Alice with interactive profile (2 grace tries, 2s delay, 20s quiet reset)
    await client.enroll({
      tenantId: "acme",
      username: "alice",
      displayName: "Alice",
      lockoutProfile: "interactive",
      sequence: STRONG_JOURNEY,
    });
    expect(store.findGeneratorConfigByUsername("acme", "alice")).toBeNull();
    expect((await client.generatorStatus()).status).toBe("none");
    await expect(client.generatorExport()).rejects.toMatchObject({ status: 404 });

    // Setup without TOTP
    const setup1 = await client.generatorSetup(false);
    expect(setup1.status).toBe("pending");
    expect(setup1.totpEnabled).toBe(false);
    expect(setup1.recoveryCodes).toEqual([]);
    expect(store.findGeneratorConfigByUsername("acme", "alice")?.status).toBe("pending");

    // Anonymous gets decoy while pending (does not match setup1.userSeedHex)
    const anonPending = await anon.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b1.blindedHex });
    expect(anonPending.userSeedHex).not.toBe(setup1.userSeedHex);

    // Signed-in setup evaluate + real 64 MiB Argon2id root derivation + confirm
    const input = canonicalBytes();
    const ev1 = await client.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b1.blindedHex });
    expect(ev1.userSeedHex).toBe(setup1.userSeedHex);
    expect(ev1.kdf).toEqual({ memoryKiB: 65536, passes: 3, parallelism: 1 });
    const oprfOut = wasm.oprfFinalize(input, b1.stateHex, ev1.evaluatedElementHex);
    const root = wasm.argon2idRoot(oprfOut, ev1.userSeedHex, ev1.kdf);
    const derived = wasm.deriveSiteOutput(root, "github.com", 1, 0);

    // Anonymous cannot confirm Alice's setup attempt (consumes the attempt on auth error)
    await expect(
      anon.generatorConfirm({ tenantId: "acme", username: "alice", attemptId: ev1.attemptId, verifierHex: derived.verifierHex }),
    ).rejects.toMatchObject({ status: 401, code: "UNAUTHENTICATED" });

    // Fresh setup evaluation + confirm as Alice
    const ev1b = await client.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b1.blindedHex });
    const conf1 = await client.generatorConfirm({ tenantId: "acme", username: "alice", attemptId: ev1b.attemptId, verifierHex: derived.verifierHex });
    expect(conf1).toEqual({ confirmed: true, activated: true });

    // Active generate works even without session cookie (from another device)
    const b2 = wasm.oprfBlind(input, new Uint8Array(64).fill(9));
    const ev2 = await anon.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b2.blindedHex });
    const oprfOut2 = wasm.oprfFinalize(input, b2.stateHex, ev2.evaluatedElementHex);
    expect(oprfOut2).toBe(oprfOut);
    expect(
      await anon.generatorConfirm({ tenantId: "acme", username: "alice", attemptId: ev2.attemptId, verifierHex: derived.verifierHex }),
    ).toEqual({ confirmed: true, activated: false });
    expect((await client.generatorStatus()).lockout?.failedAttempts).toBe(0);

    // Unconfirmed attempt counts as failure (1); wrong confirm (2) -> 401; wrong confirm (3) -> 429 locked
    await anon.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b2.blindedHex });
    const evBad2 = await anon.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b2.blindedHex });
    await expect(
      anon.generatorConfirm({ tenantId: "acme", username: "alice", attemptId: evBad2.attemptId, verifierHex: "00".repeat(32) }),
    ).rejects.toMatchObject({ status: 401, code: "VERIFIER_MISMATCH" });
    const evBad3 = await anon.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b2.blindedHex });
    await expect(
      anon.generatorConfirm({ tenantId: "acme", username: "alice", attemptId: evBad3.attemptId, verifierHex: "00".repeat(32) }),
    ).rejects.toMatchObject({ status: 429, code: "GENERATOR_LOCKED" });
    await expect(
      anon.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b2.blindedHex }),
    ).rejects.toMatchObject({ status: 429, code: "GENERATOR_LOCKED" });

    // Advance past 20s quiet reset -> auto-reset
    clockMs += 25_000;
    const evAfterReset = await anon.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b2.blindedHex });
    await anon.generatorConfirm({ tenantId: "acme", username: "alice", attemptId: evAfterReset.attemptId, verifierHex: derived.verifierHex });

    // Export settings (no secrets leaked)
    const exp = await client.generatorExport();
    expect(exp.schema).toBe("pazzle-generator-export-v1");
    expect(exp.userSeedHex).toBe(setup1.userSeedHex);
    expect(JSON.stringify(exp)).not.toContain("oprfSeed");

    // Re-setup WITH TOTP. An active generator has to be turned off first.
    await expect(client.generatorSetup(true)).rejects.toMatchObject({ status: 409, code: "GENERATOR_ACTIVE" });
    expect(await client.generatorDisable()).toEqual({ disabled: true });
    const setup2 = await client.generatorSetup(true);
    expect(setup2.totpEnabled).toBe(true);
    expect(setup2.otpauthUri).toContain("otpauth://totp/");
    expect(setup2.recoveryCodes).toHaveLength(8);
    const secretBytes = base32Decode(setup2.totpSecretBase32!);
    const step = Math.floor(clockMs / 1000 / 30);
    const validCode = generateTotpForStep(secretBytes, step, 6);

    // Missing TOTP -> 401 TOTP_REQUIRED
    await expect(
      client.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b1.blindedHex }),
    ).rejects.toMatchObject({ status: 401, code: "TOTP_REQUIRED" });

    // Wrong TOTP -> 401 TOTP_INVALID (1, 2) then 429 GENERATOR_LOCKED (3)
    const wrong = validCode === "000000" ? "111111" : "000000";
    await expect(client.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b1.blindedHex, totpCode: wrong })).rejects.toMatchObject({ status: 401, code: "TOTP_INVALID" });
    await expect(client.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b1.blindedHex, totpCode: "XXXX-YYYY-ZZZZ" })).rejects.toMatchObject({ status: 401, code: "TOTP_INVALID" });
    await expect(client.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b1.blindedHex, totpCode: wrong })).rejects.toMatchObject({ status: 429, code: "GENERATOR_LOCKED" });
    clockMs += 25_000;

    // Valid TOTP activates; same step rejected on replay
    const step2 = Math.floor(clockMs / 1000 / 30);
    const code2 = generateTotpForStep(secretBytes, step2, 6);
    const evT1 = await client.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b1.blindedHex, totpCode: code2 });
    await client.generatorConfirm({ tenantId: "acme", username: "alice", attemptId: evT1.attemptId, verifierHex: "cc".repeat(32) });
    await expect(
      anon.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b1.blindedHex, totpCode: code2 }),
    ).rejects.toMatchObject({ status: 401, code: "TOTP_INVALID" });

    // Recovery code works once and cannot be reused
    const rec = setup2.recoveryCodes[0]!;
    const evRec = await anon.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b1.blindedHex, totpCode: rec });
    await anon.generatorConfirm({ tenantId: "acme", username: "alice", attemptId: evRec.attemptId, verifierHex: "cc".repeat(32) });
    expect((await client.generatorStatus()).recoveryCodesRemaining).toBe(7);
    await expect(
      anon.generatorEvaluate({ tenantId: "acme", username: "alice", blindedElementHex: b1.blindedHex, totpCode: rec }),
    ).rejects.toMatchObject({ status: 401, code: "TOTP_INVALID" });

    // Disable
    expect(await client.generatorDisable()).toEqual({ disabled: true });
    expect((await client.generatorStatus()).status).toBe("none");

    // Direct service edge cases: missing account in getStatus/setup/confirm/export
    const ghostSession = {
      tokenHashHex: "00".repeat(32),
      accountId: "missing-id",
      tenantId: "acme",
      username: "ghost",
      role: "user" as const,
      csrfTokenHex: "11".repeat(32),
      expiresAtMs: clockMs + 60_000,
      createdAtMs: clockMs,
      revoked: false,
    };
    expect(generator.getStatus(ghostSession).configured).toBe(false);
    expect(() => generator.setup(ghostSession, false)).toThrow(Error);
    expect(() => generator.exportSettings(ghostSession)).toThrow(Error);
    expect(() => generator.evaluate({ tenantId: "acme", username: "alice", blindedElementHex: 123 as unknown as string })).toThrow();
    expect(() => generator.confirmAttempt({ tenantId: "acme", username: "alice", attemptId: 123 as unknown as string, verifierHex: 456 as unknown as string })).toThrow();
    expect(await anon.health()).toMatchObject({ status: "ok" });
    // Confirm attempt whose account was deleted (impossible via FK except direct mock)
    const acct = store.findAccountByUsername("acme", "alice")!;
    store.upsertGeneratorConfig({
      accountId: acct.id,
      tenantId: "acme",
      username: "alice",
      status: "active",
      userSeedHex: "33".repeat(32),
      oprfSeedEnc: "enc",
      verifierHmacHex: "44".repeat(32),
      kdfMemory: 65536,
      kdfPasses: 3,
      kdfParallelism: 1,
      totpEnabled: false,
      totpSecretEnc: null,
      totpLastStep: -1,
      failedAttempts: 0,
      lockedUntilMs: 0,
      lastFailureMs: 0,
      createdAtMs: clockMs,
      updatedAtMs: clockMs,
    });
    // Force lastFailureMs = 0 mismatch branch
    store.createGeneratorAttempt({
      attemptId: "dd".repeat(16),
      accountId: acct.id,
      tenantId: "acme",
      username: "alice",
      isSetup: false,
      expiresAtMs: clockMs + 60_000,
      createdAtMs: clockMs,
    });
    try {
      generator.confirmAttempt({ tenantId: "acme", username: "alice", attemptId: "dd".repeat(16), verifierHex: "ee".repeat(32) });
      expect.unreachable();
    } catch (e) {
      expect((e as { details?: { autoResetAtMs: unknown } }).details?.autoResetAtMs).toBeNull();
    }
    // Deleted config mid-confirm via spy
    const origFind = store.findGeneratorConfigByAccountId.bind(store);
    store.createGeneratorAttempt({
      attemptId: "ef".repeat(16),
      accountId: acct.id,
      tenantId: "acme",
      username: "alice",
      isSetup: false,
      expiresAtMs: clockMs + 60_000,
      createdAtMs: clockMs,
    });
    store.findGeneratorConfigByAccountId = () => null;
    expect(() =>
      generator.confirmAttempt({ tenantId: "acme", username: "alice", attemptId: "ef".repeat(16), verifierHex: "ee".repeat(32) }),
    ).toThrow(/no longer active/);
    store.findGeneratorConfigByAccountId = origFind;
    // Deleted account mid-confirm + default issuer/now constructor branch
    const origFindAcct = store.findAccountById.bind(store);
    store.createGeneratorAttempt({
      attemptId: "f0".repeat(16),
      accountId: acct.id,
      tenantId: "acme",
      username: "alice",
      isSetup: false,
      expiresAtMs: clockMs + 60_000,
      createdAtMs: clockMs,
    });
    store.findAccountById = () => null;
    expect(() =>
      generator.confirmAttempt({ tenantId: "acme", username: "alice", attemptId: "f0".repeat(16), verifierHex: "ee".repeat(32) }),
    ).toThrow(/no longer active/);
    store.findAccountById = origFindAcct;
    const defaultGen = new PazzleGeneratorService({
      store,
      wasm,
      secrets: { pepperKey: crypto.randomBytes(32), encryptionKey: crypto.randomBytes(32), argon2: { memory: 64, passes: 1, parallelism: 1, tagLength: 32 } },
      issuer: "CustomPazzle",
    });
    expect(defaultGen.getStatus(ghostSession).status).toBe("none");
    expect(ApiError).toBeDefined();
  });
});
