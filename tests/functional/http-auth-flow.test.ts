import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRequestHandler } from "../../server/app.ts";
import { PazzleAuthService } from "../../server/authService.ts";
import { randomHex } from "../../server/crypto.ts";
import { PazzleStore } from "../../server/db.ts";
import { PazzleWasmEngine, type MoveTuple } from "../../src/wasm/loader.ts";

const FAST_ARGON2 = { memory: 1024, passes: 1, parallelism: 1, tagLength: 32 };

function strongMoves(offset = 0): MoveTuple[] {
  return Array.from({ length: 8 }, (_, i) => ({
    node: (i * 7 + offset) % 24,
    verb: (i + offset) % 6,
    sector: (i * 3 + offset) % 8,
    harmonic: (i + offset) % 4,
    cadence: i === 0 ? 0 : i % 3,
  }));
}

function weakMoves(): MoveTuple[] {
  return Array.from({ length: 6 }, (_, i) => ({
    node: i % 3,
    verb: 0,
    sector: 0,
    harmonic: 0,
    cadence: 0,
  }));
}

function extractCookies(setCookie: string[]): string {
  return setCookie.map((c) => c.split(";")[0]!).join("; ");
}

describe("Functional HTTP end-to-end authentication and persistence flow", () => {
  let server: http.Server;
  let baseUrl: string;
  let store: PazzleStore;
  let tmpStaticDir: string;
  let currentNow = 1_700_000_000_000;

  beforeAll(async () => {
    const wasm = await PazzleWasmEngine.fromBytes(
      fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")),
    );
    store = new PazzleStore(":memory:");
    const auth = new PazzleAuthService({
      store,
      wasm,
      secrets: {
        pepperKey: Buffer.from(randomHex(32), "hex"),
        encryptionKey: Buffer.from(randomHex(32), "hex"),
        argon2: FAST_ARGON2,
      },
      now: () => currentNow,
    });

    tmpStaticDir = fs.mkdtempSync(path.join(os.tmpdir(), "pazzle-static-"));
    fs.writeFileSync(path.join(tmpStaticDir, "index.html"), "<!doctype html><title>Pazzle</title>");
    fs.writeFileSync(path.join(tmpStaticDir, "extra.bin"), "opaque");

    const handler = createRequestHandler({
      auth,
      store,
      wasm,
      staticDir: tmpStaticDir,
      docsDir: path.resolve("docs/site"),
      now: () => currentNow,
    });

    server = http.createServer((req, res) => {
      void handler(req, res);
    });
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    store.close();
    fs.rmSync(tmpStaticDir, { recursive: true, force: true });
  });

  it("executes full enroll -> challenge -> lockout -> auto-reset -> verify -> rotate -> policy -> logout -> delete flow", async () => {
    // Health & policies
    const health = await fetch(`${baseUrl}/api/health`);
    expect(health.status).toBe(200);
    expect((await health.json()).wasmCoreVersion).toBe("1.1.0");

    const pol = await fetch(`${baseUrl}/api/policies`);
    expect((await pol.json()).policies).toHaveLength(3);

    // CSRF
    const csrfRes = await fetch(`${baseUrl}/api/csrf`);
    const csrfJson = (await csrfRes.json()) as { csrfToken: string };
    let cookieHeader = extractCookies(csrfRes.headers.getSetCookie());
    let csrfToken = csrfJson.csrfToken;

    // Analyze strong sequence
    const analyzeRes = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: JSON.stringify({
        tenantId: "acme-corp",
        username: "alice.chen",
        lockoutProfile: "interactive",
        sequence: { sceneId: 2, useCadence: false, durationMs: 6200, moves: strongMoves(0) },
      }),
    });
    expect(analyzeRes.status).toBe(200);
    expect((await analyzeRes.json()).meetsPolicy).toBe(true);

    // Enroll weak sequence -> 422
    const weakEnroll = await fetch(`${baseUrl}/api/enroll`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: JSON.stringify({
        tenantId: "acme-corp",
        username: "alice.chen",
        lockoutProfile: "interactive",
        sequence: { sceneId: 2, useCadence: false, durationMs: 4200, moves: weakMoves() },
      }),
    });
    expect(weakEnroll.status).toBe(422);

    // Enroll strong sequence -> 201 + HttpOnly session
    const enrollRes = await fetch(`${baseUrl}/api/enroll`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: JSON.stringify({
        tenantId: "acme-corp",
        username: "alice.chen",
        displayName: "Alice Chen",
        lockoutProfile: "interactive",
        sequence: { sceneId: 2, useCadence: false, durationMs: 6400, moves: strongMoves(0) },
      }),
    });
    expect(enrollRes.status).toBe(201);
    const enrollBody = (await enrollRes.json()) as { csrfToken: string; account: { usernameMasked: string } };
    expect(enrollBody.account.usernameMasked).toBe("al******n");
    cookieHeader = extractCookies(enrollRes.headers.getSetCookie());
    csrfToken = enrollBody.csrfToken;

    // Duplicate enroll -> 409
    const dupRes = await fetch(`${baseUrl}/api/enroll`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: JSON.stringify({
        tenantId: "acme-corp",
        username: "alice.chen",
        lockoutProfile: "interactive",
        sequence: { sceneId: 2, useCadence: false, durationMs: 6400, moves: strongMoves(0) },
      }),
    });
    expect(dupRes.status).toBe(409);

    // Check authenticated session
    const sess1 = await fetch(`${baseUrl}/api/session`, { headers: { Cookie: cookieHeader } });
    expect((await sess1.json()).authenticated).toBe(true);

    // Logout revokes session
    const logoutRes = await fetch(`${baseUrl}/api/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: "{}",
    });
    expect(logoutRes.status).toBe(200);
    const sessAfterLogout = await fetch(`${baseUrl}/api/session`, { headers: { Cookie: cookieHeader } });
    expect((await sessAfterLogout.json()).authenticated).toBe(false);

    // Re-issue CSRF after logout
    const csrf2 = await fetch(`${baseUrl}/api/csrf`);
    csrfToken = ((await csrf2.json()) as { csrfToken: string }).csrfToken;
    cookieHeader = extractCookies(csrf2.headers.getSetCookie());

    // Trigger 3 consecutive failures under Interactive policy (2 grace, 3rd locks for 2000ms)
    const getChallenge = async (user = "alice.chen") => {
      const r = await fetch(`${baseUrl}/api/challenge`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
        body: JSON.stringify({ tenantId: "acme-corp", username: user }),
      });
      return (await r.json()) as { challengeNonce: string; lockout: { isLocked: boolean; autoResetApplied: boolean } };
    };

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const ch = await getChallenge();
      const bad = await fetch(`${baseUrl}/api/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
        body: JSON.stringify({
          tenantId: "acme-corp",
          username: "alice.chen",
          challengeNonce: ch.challengeNonce,
          sequence: { sceneId: 2, useCadence: false, durationMs: 5000, moves: strongMoves(1) },
        }),
      });
      expect(bad.status).toBe(attempt < 3 ? 401 : 429);
    }

    // Attempting while locked returns 429 ACCOUNT_LOCKED immediately
    const lockedChal = await getChallenge();
    expect(lockedChal.lockout.isLocked).toBe(true);
    const blocked = await fetch(`${baseUrl}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: JSON.stringify({
        tenantId: "acme-corp",
        username: "alice.chen",
        challengeNonce: lockedChal.challengeNonce,
        sequence: { sceneId: 2, useCadence: false, durationMs: 6400, moves: strongMoves(0) },
      }),
    });
    expect(blocked.status).toBe(429);

    // Advance virtual clock past 20s quiet window -> auto-reset clears lockout!
    currentNow += 25_000;
    const resetChal = await getChallenge();
    expect(resetChal.lockout.autoResetApplied).toBe(true);
    expect(resetChal.lockout.isLocked).toBe(false);

    // Valid verify succeeds & resets lockout
    const okVerify = await fetch(`${baseUrl}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: JSON.stringify({
        tenantId: "acme-corp",
        username: "alice.chen",
        challengeNonce: resetChal.challengeNonce,
        sequence: { sceneId: 2, useCadence: false, durationMs: 6400, moves: strongMoves(0) },
      }),
    });
    expect(okVerify.status).toBe(200);
    const verifyBody = (await okVerify.json()) as { csrfToken: string };
    cookieHeader = extractCookies(okVerify.headers.getSetCookie());
    csrfToken = verifyBody.csrfToken;

    // Policy update & sequence rotation
    const polUpd = await fetch(`${baseUrl}/api/account/policy`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: JSON.stringify({ lockoutProfile: "enterprise" }),
    });
    expect(polUpd.status).toBe(200);

    const rotBadCur = await fetch(`${baseUrl}/api/account/rotate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: JSON.stringify({
        currentSequence: { sceneId: 2, useCadence: false, durationMs: 6400, moves: strongMoves(3) },
        newSequence: { sceneId: 4, useCadence: false, durationMs: 6000, moves: strongMoves(2) },
      }),
    });
    expect(rotBadCur.status).toBe(401);

    const rotWeakNew = await fetch(`${baseUrl}/api/account/rotate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: JSON.stringify({
        currentSequence: { sceneId: 2, useCadence: false, durationMs: 6400, moves: strongMoves(0) },
        newSequence: { sceneId: 4, useCadence: false, durationMs: 5000, moves: weakMoves() },
      }),
    });
    expect(rotWeakNew.status).toBe(422);

    const rotOk = await fetch(`${baseUrl}/api/account/rotate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: JSON.stringify({
        currentSequence: { sceneId: 2, useCadence: false, durationMs: 6400, moves: strongMoves(0) },
        newSequence: { sceneId: 4, useCadence: true, durationMs: 6000, moves: strongMoves(2) },
      }),
    });
    expect(rotOk.status).toBe(200);

    // Rotate back with useCadence: false to cover both cadence persistence branches
    const rotOk2 = await fetch(`${baseUrl}/api/account/rotate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: JSON.stringify({
        currentSequence: { sceneId: 4, useCadence: true, durationMs: 6000, moves: strongMoves(2) },
        newSequence: { sceneId: 4, useCadence: false, durationMs: 6000, moves: strongMoves(3) },
      }),
    });
    expect(rotOk2.status).toBe(200);

    // Delete account
    const delRes = await fetch(`${baseUrl}/api/account`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
    });
    expect(delRes.status).toBe(200);

    // Missing account challenge + verify returns generic 401 without leaking existence
    const ghostChal = await getChallenge("ghost.user");
    const ghostVerify = await fetch(`${baseUrl}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Cookie: cookieHeader },
      body: JSON.stringify({
        tenantId: "acme-corp",
        username: "ghost.user",
        challengeNonce: ghostChal.challengeNonce,
        sequence: { sceneId: 0, useCadence: false, durationMs: 6000, moves: strongMoves(0) },
      }),
    });
    expect(ghostVerify.status).toBe(401);

    // Static SPA, docs SPA, unknown extension, SPA fallback, HEAD, and 404 checks
    expect((await fetch(`${baseUrl}/`)).status).toBe(200);
    expect((await fetch(`${baseUrl}/`, { method: "HEAD" })).status).toBe(200);
    expect((await fetch(`${baseUrl}/extra.bin`)).headers.get("content-type")).toBe("application/octet-stream");
    expect((await fetch(`${baseUrl}/client-route`)).status).toBe(200);
    expect((await fetch(`${baseUrl}/docs`)).status).toBe(200);
    expect((await fetch(`${baseUrl}/docs/styles.css`)).status).toBe(200);
    expect((await fetch(`${baseUrl}/missing.js`)).status).toBe(404);
    expect((await fetch(`${baseUrl}/api/unknown`)).status).toBe(404);
  });
});
