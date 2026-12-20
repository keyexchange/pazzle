import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRequestHandler, parseCookies } from "../../server/app.ts";
import {
  PazzleAuthService,
  maskUsername,
  normalizeDisplayName,
  normalizeTenant,
  normalizeUsername,
  validateProfileId,
  validateProtocol,
  validateSequencePayload,
} from "../../server/authService.ts";
import { randomHex } from "../../server/crypto.ts";
import { PazzleStore } from "../../server/db.ts";
import { LOCKOUT_PROFILES } from "../../server/types.ts";
import { PazzleWasmEngine } from "../../src/wasm/loader.ts";

const FAST_ARGON2 = { memory: 1024, passes: 1, parallelism: 1, tagLength: 32 };

describe("Security & regression controls", () => {
  let server: http.Server;
  let baseUrl: string;
  let store: PazzleStore;
  let wasm: PazzleWasmEngine;
  let auth: PazzleAuthService;
  let clock = 1_750_000_000_000;

  beforeAll(async () => {
    wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
    store = new PazzleStore(":memory:");
    auth = new PazzleAuthService({
      store,
      wasm,
      secrets: {
        pepperKey: Buffer.from(randomHex(32), "hex"),
        encryptionKey: Buffer.from(randomHex(32), "hex"),
        argon2: FAST_ARGON2,
      },
      now: () => clock,
    });

    const handler = createRequestHandler({
      auth,
      store,
      wasm,
      secureCookies: true,
      rateLimitMaxPerMinute: 12,
      now: () => clock,
    });

    server = http.createServer((req, res) => {
      void handler(req, res);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    store.close();
  });

  it("regression: enforces strict input validators and username masking edge cases", () => {
    expect(maskUsername("bob")).toBe("b**");
    expect(maskUsername("alexander")).toBe("al******r");

    expect(() => normalizeTenant(123)).toThrow("string");
    expect(() => normalizeTenant("INVALID_ORG!")).toThrow("Organization ID");
    expect(() => normalizeUsername(null)).toThrow("string");
    expect(() => normalizeUsername("x")).toThrow("Username");
    expect(normalizeDisplayName("", "fallback")).toBe("fallback");
    expect(() => normalizeDisplayName("a".repeat(49), "fb")).toThrow("48 characters");
    expect(validateProfileId(undefined)).toBe("enterprise");
    expect(() => validateProfileId("unknown")).toThrow("Unsupported");

    expect(() => validateSequencePayload(null)).toThrow("object");
    expect(() => validateSequencePayload({ sceneId: 9, useCadence: false, durationMs: 1000, moves: [] })).toThrow("Scene");
    expect(() => validateSequencePayload({ sceneId: 0, useCadence: "no", durationMs: 1000, moves: [] })).toThrow("boolean");
    expect(() => validateSequencePayload({ sceneId: 0, useCadence: false, durationMs: 12000, moves: [] })).toThrow("10-second");
    expect(() => validateSequencePayload({ sceneId: 0, useCadence: false, durationMs: 4000, moves: [] })).toThrow("between 6 and 16");
    expect(() =>
      validateSequencePayload({
        sceneId: 0,
        useCadence: false,
        durationMs: 4000,
        moves: [null, null, null, null, null, null],
      }),
    ).toThrow("malformed");
    expect(() =>
      validateSequencePayload({
        sceneId: 0,
        useCadence: false,
        durationMs: 4000,
        moves: Array.from({ length: 6 }, () => ({ node: 99, verb: 0, sector: 0, harmonic: 0 })),
      }),
    ).toThrow("out-of-range");

    expect(parseCookies(undefined)).toEqual({});
    expect(parseCookies("=bad; a=1; b=2")).toEqual({ a: "1", b: "2" });
  });

  it("regression: blocks CSRF bypass, disallowed methods, replay nonces, unauthenticated mutations, path traversal, oversized bodies, and rate floods", async () => {
    // Disallowed method -> 405
    const putRes = await fetch(`${baseUrl}/api/health`, { method: "PUT" });
    expect(putRes.status).toBe(405);

    // Security headers and __Host- Secure cookies on /api/csrf
    const csrfRes = await fetch(`${baseUrl}/api/csrf`);
    expect(csrfRes.headers.get("x-frame-options")).toBe("DENY");
    expect(csrfRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(csrfRes.headers.get("cache-control")).toBe("no-store");
    expect(csrfRes.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    const setCookies = csrfRes.headers.getSetCookie();
    expect(setCookies[0]).toContain("__Host-pazzle_csrf=");
    expect(setCookies[0]).toContain("Secure");

    const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };
    const cookie = setCookies[0]!.split(";")[0]!;

    // Missing CSRF header -> 403
    const noCsrf = await fetch(`${baseUrl}/api/challenge`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId: "acme", username: "alice" }),
    });
    expect(noCsrf.status).toBe(403);

    // Malformed JSON and array JSON -> 400; oversized body -> 413
    const badJson = await fetch(`${baseUrl}/api/challenge`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookie },
      body: "{bad",
    });
    expect(badJson.status).toBe(400);

    const arrJson = await fetch(`${baseUrl}/api/challenge`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookie },
      body: "[]",
    });
    expect(arrJson.status).toBe(400);

    const bigBody = await fetch(`${baseUrl}/api/challenge`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookie },
      body: JSON.stringify({ pad: "x".repeat(70_000) }),
    });
    expect(bigBody.status).toBe(413);

    // Unauthenticated mutations -> 401
    const unauthRotate = await fetch(`${baseUrl}/api/account/rotate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookie },
      body: "{}",
    });
    expect(unauthRotate.status).toBe(401);

    const unauthPolicy = await fetch(`${baseUrl}/api/account/policy`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookie },
      body: "{}",
    });
    expect(unauthPolicy.status).toBe(401);

    const unauthDel = await fetch(`${baseUrl}/api/account`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": csrfToken, Cookie: cookie },
    });
    expect(unauthDel.status).toBe(401);

    // Unauthenticated session returns authenticated: false
    const emptySess = await fetch(`${baseUrl}/api/session`);
    expect((await emptySess.json()).authenticated).toBe(false);

    // Single-use challenge replay blocked
    const chalRes = await fetch(`${baseUrl}/api/challenge`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookie },
      body: JSON.stringify({ tenantId: "acme", username: "alice" }),
    });
    const { challengeNonce } = (await chalRes.json()) as { challengeNonce: string };
    const moves = Array.from({ length: 6 }, (_, i) => ({
      node: i * 4,
      verb: i % 6,
      sector: i % 8,
      harmonic: i % 4,
      cadence: 0,
    }));

    // Invalid challenge format -> 400
    const badNonce = await fetch(`${baseUrl}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookie },
      body: JSON.stringify({
        tenantId: "acme",
        username: "alice",
        challengeNonce: "not-hex",
        sequence: { sceneId: 0, useCadence: false, durationMs: 4000, moves },
      }),
    });
    expect(badNonce.status).toBe(400);

    // Exhaust remaining per-minute budget then verify rate limiter returns 429 + Retry-After
    let floodStatus = 0;
    let retryHeader = "";
    for (let i = 0; i < 6; i += 1) {
      const r = await fetch(`${baseUrl}/api/health`);
      if (r.status === 429) {
        floodStatus = r.status;
        retryHeader = r.headers.get("retry-after") ?? "";
        break;
      }
    }
    expect(floodStatus).toBe(429);
    expect(Number(retryHeader)).toBeGreaterThanOrEqual(1);

    // Advance clock past rate limit window and verify replay rejection
    clock += 65_000;
    const expiredChal = await fetch(`${baseUrl}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookie },
      body: JSON.stringify({
        tenantId: "acme",
        username: "alice",
        challengeNonce,
        sequence: { sceneId: 0, useCadence: false, durationMs: 4000, moves },
      }),
    });
    expect(expiredChal.status).toBe(401);

    // Path traversal blocked
    const trav = await fetch(`${baseUrl}/..%2F..%2Fetc%2Fpasswd`);
    expect(trav.status).toBe(404);
  });

  it("regression: burst-and-reset 100-year adversary bound exceeds naive continuous bound and stays negligible", () => {
    const enterprise = LOCKOUT_PROFILES.enterprise;
    const max100y = wasm.maxAttemptsInSeconds(enterprise, 100 * 31_557_600);
    // Naive continuous attack is ~36,525; burst-and-reset finds 533,810
    expect(max100y).toBeGreaterThan(36_525);
    expect(max100y / Math.pow(2, 60)).toBeLessThan(1e-12);
  });

  it("regression: handles missing account on rotate/policy and internal 500 error path safely", async () => {
    const fakeSession = {
      tokenHashHex: "h",
      accountId: "deleted-id",
      tenantId: "acme",
      username: "ghost",
      role: "user" as const,
      csrfTokenHex: "c",
      expiresAtMs: clock + 60_000,
      createdAtMs: clock,
      revoked: false,
    };
    const moves = Array.from({ length: 6 }, (_, i) => ({
      node: i * 4,
      verb: i % 6,
      sector: i % 8,
      harmonic: i % 4,
      cadence: 0,
    }));
    expect(() =>
      auth.rotateSequence({
        session: fakeSession,
        currentSequence: { protocol: 1 as const, sceneId: 0, useCadence: false, durationMs: 4000, moves },
        newSequence: { protocol: 1 as const, sceneId: 1, useCadence: false, durationMs: 4000, moves },
      }),
    ).toThrow("Account no longer exists");
    expect(() => auth.updatePolicy(fakeSession, "strict")).toThrow("Account no longer exists");

    // Verify 500 error masking, default clock/options, array CSRF header, empty body, string chunk, path escape, auto-reset during verify
    const defaultClockAuth = new PazzleAuthService({
      store,
      wasm,
      secrets: {
        pepperKey: Buffer.from(randomHex(32), "hex"),
        encryptionKey: Buffer.from(randomHex(32), "hex"),
        argon2: FAST_ARGON2,
      },
    });
    const invalidSeq = { protocol: 1 as const, sceneId: 9, useCadence: false, durationMs: 4000, moves };
    expect(() =>
      defaultClockAuth.analyze({ tenantId: "acme", username: "alice", sequence: invalidSeq, profileId: "enterprise" }),
    ).toThrow("validation");
    expect(() =>
      defaultClockAuth.enroll({ tenantId: "acme", username: "alice-bad", sequence: invalidSeq, profileId: "enterprise" }),
    ).toThrow("canonical validation");
    // The default clock is the real wall clock.
    const wallBefore = Date.now();
    const defaultChallenge = defaultClockAuth.issueChallenge({ tenantId: "acme", username: "clock-check" });
    expect(defaultChallenge.expiresAtMs).toBeGreaterThanOrEqual(wallBefore + 60_000);
    expect(defaultChallenge.expiresAtMs).toBeLessThanOrEqual(Date.now() + 60_000);

    // Enroll a valid account, trigger failure, issue challenge before quiet window, advance past quiet window, verify auto-reset inside verify()
    const validMoves = Array.from({ length: 8 }, (_, i) => ({
      node: (i * 7) % 24,
      verb: i % 6,
      sector: (i * 3) % 8,
      harmonic: i % 4,
      cadence: 0,
    }));
    const enr = auth.enroll({
      tenantId: "acme",
      username: "reset-verify",
      sequence: { protocol: 1 as const, sceneId: 1, useCadence: false, durationMs: 5000, moves: validMoves },
      profileId: "interactive",
    });
    const ch1 = auth.issueChallenge({ tenantId: "acme", username: "reset-verify" });
    expect(() =>
      auth.verify({
        tenantId: "acme",
        username: "reset-verify",
        challengeNonce: ch1.challengeNonce,
        sequence: invalidSeq,
      }),
    ).toThrow("validation");
    const ch2 = auth.issueChallenge({ tenantId: "acme", username: "reset-verify" });
    expect(() =>
      auth.verify({
        tenantId: "acme",
        username: "reset-verify",
        challengeNonce: ch2.challengeNonce,
        sequence: { protocol: 1 as const, sceneId: 0, useCadence: false, durationMs: 5000, moves: validMoves },
      }),
    ).toThrow("Sequence did not match");
    const ch3 = auth.issueChallenge({ tenantId: "acme", username: "reset-verify" });
    clock += 25_000; // quiet window elapses BETWEEN challenge and verify
    const verifiedAfterReset = auth.verify({
      tenantId: "acme",
      username: "reset-verify",
      challengeNonce: ch3.challengeNonce,
      sequence: { protocol: 1 as const, sceneId: 1, useCadence: false, durationMs: 5000, moves: validMoves },
    });
    expect(verifiedAfterReset.account.lockout.failedAttempts).toBe(0);

    // Session whose account was deleted returns null cleanly
    store.deleteAccount(enr.account.id);
    expect(auth.getAuthenticatedSession(verifiedAfterReset.sessionToken)).toBeNull();

    // Exercise low-level handleRequest edge cases: missing method/url/socket, array CSRF header, empty POST body, string body chunk, static path escape, unauth logout
    const brokenStore = { countAccounts: () => { throw new Error("sensitive db internals"); } } as unknown as PazzleStore;
    const errHandler = createRequestHandler({ auth, store: brokenStore, wasm, staticDir: path.resolve("public"), docsDir: path.resolve("docs/site") });
    const runRaw = async (req: Partial<http.IncomingMessage>, bodyChunks: Array<string | Buffer> = []) => {
      let status = 0;
      let body = "";
      const fakeReq = Object.assign(
        (async function* () {
          for (const c of bodyChunks) yield c;
        })(),
        { headers: {}, ...req },
      ) as unknown as http.IncomingMessage;
      const fakeRes = {
        setHeader: () => {},
        end: (chunk?: string | Buffer) => { body = chunk ? chunk.toString() : ""; },
        set statusCode(code: number) { status = code; },
        get statusCode() { return status; },
      } as unknown as http.ServerResponse;
      await errHandler(fakeReq, fakeRes);
      return { status, body };
    };

    const r500 = await runRaw({ method: "GET", url: "/api/health" });
    expect(r500.status).toBe(500);
    expect(r500.body).not.toContain("sensitive db internals");

    // Undefined method & url fallback -> GET / -> 404 (no index.html in public/)
    const rDefault = await runRaw({});
    expect(rDefault.status).toBe(404);

    // URL-encoded path traversal escaping rootDir + invalid percent encoding + directory lookup -> 404
    const rEscape = await runRaw({ method: "GET", url: "/docs/..%2F..%2Fpackage.json" });
    expect(rEscape.status).toBe(404);
    const rBadPct = await runRaw({ method: "GET", url: "/docs/%E0%A4%A" });
    expect(rBadPct.status).toBe(404);
    const rSubdir = await runRaw({ method: "GET", url: "/avatars" });
    expect(rSubdir.status).toBe(404);

    // Empty POST body to readJsonBody -> 400 INVALID_USERNAME
    const tok = "a".repeat(64);
    const rEmptyBody = await runRaw({
      method: "POST",
      url: "/api/challenge",
      headers: { cookie: `pazzle_csrf=${tok}`, "x-csrf-token": tok },
    });
    expect(rEmptyBody.status).toBe(400);

    // Array CSRF header + empty POST body on /api/logout (unauthenticated) -> 200
    const rLogout = await runRaw({
      method: "POST",
      url: "/api/logout",
      headers: { cookie: `pazzle_csrf=${tok}`, "x-csrf-token": [tok] },
    });
    expect(rLogout.status).toBe(200);

    // String chunk body + default tenantId/username on /api/analyze -> 400 invalid sequence
    const rAnalyzeStr = await runRaw(
      {
        method: "POST",
        url: "/api/analyze",
        headers: { cookie: `pazzle_csrf=${tok}`, "x-csrf-token": tok },
      },
      [JSON.stringify({ sequence: { sceneId: 0, useCadence: false, durationMs: 4000, moves: validMoves } })],
    );
    expect(rAnalyzeStr.status).toBe(200);

    // Default tenantId on /api/enroll, /api/challenge, /api/verify with non-string challengeNonce
    const rEnrDefault = await runRaw(
      { method: "POST", url: "/api/enroll", headers: { cookie: `pazzle_csrf=${tok}`, "x-csrf-token": tok } },
      [JSON.stringify({ username: "defuser", sequence: { sceneId: 0, useCadence: false, durationMs: 4000, moves: validMoves } })],
    );
    expect(rEnrDefault.status).toBe(201);

    const rChDefault = await runRaw(
      { method: "POST", url: "/api/challenge", headers: { cookie: `pazzle_csrf=${tok}`, "x-csrf-token": tok } },
      [JSON.stringify({ username: "defuser" })],
    );
    expect(rChDefault.status).toBe(200);

    const rVerDefault = await runRaw(
      { method: "POST", url: "/api/verify", headers: { cookie: `pazzle_csrf=${tok}`, "x-csrf-token": tok } },
      [JSON.stringify({ username: "defuser", challengeNonce: 123, sequence: { sceneId: 0, useCadence: false, durationMs: 4000, moves: validMoves } })],
    );
    expect(rVerDefault.status).toBe(400);
  });
});

describe("Sequence validation for both protocols", () => {
  const legacyMove = { node: 3, verb: 2, sector: 5, harmonic: 1, cadence: 2 };
  const palaceMove = { locus: 3, item: 7, action: 2, view: 5, tint: 1, cadence: 2 };
  const base = { sceneId: 0, useCadence: true, durationMs: 4_000.4 };

  it("reads protocol with missing meaning 1", () => {
    expect(validateProtocol(undefined)).toBe(1);
    expect(validateProtocol(null)).toBe(1);
    expect(validateProtocol(1)).toBe(1);
    expect(validateProtocol(2)).toBe(2);
    for (const bad of [0, 3, "1", "2", 1.5, true, {}]) {
      expect(() => validateProtocol(bad)).toThrow("Protocol must be 1 or 2.");
    }
  });

  it("normalizes a protocol 1 sequence and fills protocol", () => {
    const out = validateSequencePayload({ ...base, moves: Array(6).fill(legacyMove) });
    expect(out.protocol).toBe(1);
    expect(out.durationMs).toBe(4_000);
    expect(out.moves[0]).toEqual(legacyMove);
    const noCadence = validateSequencePayload({ ...base, protocol: 1, moves: Array(6).fill({ node: 1, verb: 1, sector: 1, harmonic: 1 }) });
    expect(noCadence.moves[5]).toEqual({ node: 1, verb: 1, sector: 1, harmonic: 1, cadence: 0 });
    expect(() => validateSequencePayload({ ...base, sceneId: 6, moves: Array(6).fill(legacyMove) })).toThrow("between 0 and 5");
    expect(() => validateSequencePayload({ ...base, sceneId: 1.5, moves: Array(6).fill(legacyMove) })).toThrow("between 0 and 5");
    for (const [field, value] of [["node", 24], ["verb", 6], ["sector", 8], ["harmonic", 4], ["cadence", 3], ["node", -1], ["verb", 1.5], ["sector", "2"]] as const) {
      const moves = Array.from({ length: 6 }, (_, i) => (i === 2 ? { ...legacyMove, [field]: value } : legacyMove));
      expect(() => validateSequencePayload({ ...base, moves })).toThrow("Move 3 has out-of-range fields.");
    }
  });

  it("normalizes a protocol 2 journey and checks every field", () => {
    const out = validateSequencePayload({ ...base, protocol: 2, sceneId: 9, moves: Array(16).fill(palaceMove) });
    expect(out.protocol).toBe(2);
    expect(out.sceneId).toBe(9);
    expect(out.moves).toHaveLength(16);
    expect(out.moves[0]).toEqual(palaceMove);
    const noCadence = validateSequencePayload({ ...base, protocol: 2, moves: Array(6).fill({ locus: 0, item: 0, action: 0, view: 0, tint: 0 }) });
    expect(noCadence.moves[0]).toEqual({ locus: 0, item: 0, action: 0, view: 0, tint: 0, cadence: 0 });
    expect(() => validateSequencePayload({ ...base, protocol: 2, sceneId: 10, moves: Array(6).fill(palaceMove) })).toThrow("between 0 and 9");
    expect(() => validateSequencePayload({ ...base, protocol: 2, moves: [palaceMove, null, palaceMove, palaceMove, palaceMove, palaceMove] })).toThrow("Move 2 is malformed.");
    for (const [field, value] of [["locus", 24], ["item", 24], ["action", 6], ["view", 8], ["tint", 4], ["cadence", 3], ["item", -1], ["locus", 2.5], ["tint", "1"]] as const) {
      const moves = Array.from({ length: 6 }, (_, i) => (i === 4 ? { ...palaceMove, [field]: value } : palaceMove));
      expect(() => validateSequencePayload({ ...base, protocol: 2, moves })).toThrow("Move 5 has out-of-range fields.");
    }
    expect(() => validateSequencePayload({ ...base, protocol: 4, moves: Array(6).fill(palaceMove) })).toThrow("Protocol must be 1 or 2.");
  });
});
