// End-to-end HTTP flows for protocol 1 and protocol 2 accounts on one server.
// Author: Prof Ash (ash@keyexchange.org)
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRequestHandler } from "../../server/app.ts";
import { PazzleAuthService } from "../../server/authService.ts";
import { randomHex } from "../../server/crypto.ts";
import { PazzleStore } from "../../server/db.ts";
import { ApiError, PazzleApiClient } from "../../src/services/apiClient.ts";
import type { AnySequencePayload, PalaceSequencePayload, SequencePayload } from "../../src/types.ts";
import { PazzleWasmEngine, type MoveTuple, type PalaceMove } from "../../src/wasm/loader.ts";

const FAST_ARGON2 = { memory: 1024, passes: 1, parallelism: 1, tagLength: 32 };

function palaceMoves(offset = 0, k = 8): PalaceMove[] {
  return Array.from({ length: k }, (_, i) => ({
    locus: (i * 7 + 3 + offset) % 24,
    item: (i * 5 + 1 + offset) % 24,
    action: (i + offset) % 6,
    view: (i * 3 + offset) % 8,
    tint: (i + offset) % 4,
    cadence: i === 0 ? 0 : (i + offset) % 3,
  }));
}

function legacyMoves(offset = 0): MoveTuple[] {
  return Array.from({ length: 8 }, (_, i) => ({
    node: (i * 7 + offset) % 24,
    verb: (i + offset) % 6,
    sector: (i * 3 + offset) % 8,
    harmonic: (i + offset) % 4,
    cadence: i === 0 ? 0 : i % 3,
  }));
}

function palace(sceneId: number, moves: PalaceMove[], useCadence = false): PalaceSequencePayload {
  return { protocol: 2, sceneId, useCadence, durationMs: 6_500, moves };
}

function legacy(sceneId: number, moves: MoveTuple[], useCadence = false): SequencePayload {
  return { sceneId, useCadence, durationMs: 6_200, moves };
}

/** Same numbers as a palace journey, sent as a protocol 1 sequence (the "wrong protocol" case). */
function asLegacy(seq: PalaceSequencePayload): SequencePayload {
  return {
    protocol: 1,
    sceneId: seq.sceneId,
    useCadence: seq.useCadence,
    durationMs: seq.durationMs,
    moves: seq.moves.map((m) => ({ node: m.locus, verb: m.action, sector: m.view, harmonic: m.tint, cadence: m.cadence })),
  };
}

/** A fetch with a tiny cookie jar, so the real API client can talk to the real server. */
function cookieFetch(baseUrl: string, sent: unknown[]): typeof fetch {
  const jar = new Map<string, string>();
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    if (jar.size > 0) {
      headers.set("Cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
    }
    if (typeof init?.body === "string") {
      sent.push(JSON.parse(init.body) as unknown);
    }
    const res = await fetch(new URL(String(input), `${baseUrl}/`), { ...init, headers });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const idx = pair!.indexOf("=");
      jar.set(pair!.slice(0, idx), pair!.slice(idx + 1));
    }
    return res;
  }) as typeof fetch;
}

describe("Functional HTTP flow with protocol 1 and protocol 2 accounts", () => {
  let server: http.Server;
  let baseUrl: string;
  let store: PazzleStore;
  let now = 1_760_000_000_000;

  beforeAll(async () => {
    const wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
    store = new PazzleStore(":memory:");
    const auth = new PazzleAuthService({
      store,
      wasm,
      secrets: {
        pepperKey: Buffer.from(randomHex(32), "hex"),
        encryptionKey: Buffer.from(randomHex(32), "hex"),
        argon2: FAST_ARGON2,
      },
      now: () => now,
    });
    const handler = createRequestHandler({ auth, store, wasm, now: () => now, rateLimitMaxPerMinute: 1_000 });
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

  it("reports both protocols in health", async () => {
    const client = new PazzleApiClient({ fetchImpl: cookieFetch(baseUrl, []) });
    const health = await client.health();
    expect(health.version).toBe("2.2.0");
    expect(health.wasmCoreVersion).toBe("2.2.0");
    expect(health.statesPerMove).toBe(4_608);
    expect(health.palaceStatesPerMove).toBe(110_592);
    expect(health.protocols).toEqual([1, 2]);
  });

  it("enrolls and signs in a protocol 2 account through the API client", async () => {
    const sent: unknown[] = [];
    const client = new PazzleApiClient({ fetchImpl: cookieFetch(baseUrl, sent) });
    const seq = palace(9, palaceMoves(0), true);

    const analysis = await client.analyze({ tenantId: "acme", username: "pat.walker", lockoutProfile: "enterprise", sequence: seq });
    expect(analysis.evaluation.protocol).toBe(2);
    expect(analysis.evaluation.statesPerMove).toBe(110_592);
    expect(analysis.evaluation.uniqueItems).toBe(8);
    expect(analysis.meetsPolicy).toBe(true);

    const enrolled = await client.enroll({ tenantId: "acme", username: "pat.walker", displayName: "Pat", lockoutProfile: "enterprise", sequence: seq });
    expect(enrolled.account.protocol).toBe(2);
    expect(enrolled.account.sceneId).toBe(9);
    expect(enrolled.account.metadata).toMatchObject({ uniqueItems: 8 });
    expect(enrolled.evaluation.protocol).toBe(2);

    const session = await client.getSession();
    expect(session.account?.protocol).toBe(2);
    const enrollAudit = session.auditEvents.find((e) => e.eventType === "ENROLL");
    expect(JSON.parse(enrollAudit!.detailJson)).toMatchObject({ protocol: 2, moveCount: 8 });

    await client.logout();
    const challenge = await client.challenge({ tenantId: "acme", username: "pat.walker" });
    const verified = await client.verify({ tenantId: "acme", username: "pat.walker", challengeNonce: challenge.challengeNonce, sequence: seq });
    expect(verified.authenticated).toBe(true);
    expect(verified.account.protocol).toBe(2);

    // Every sequence the client sent carried an explicit protocol.
    const sequences = sent
      .map((b) => (b as { sequence?: AnySequencePayload }).sequence)
      .filter((s): s is AnySequencePayload => s !== undefined);
    expect(sequences.length).toBe(3);
    for (const s of sequences) {
      expect(s.protocol).toBe(2);
    }
  });

  it("keeps protocol 1 working for older clients that omit protocol", async () => {
    const sent: unknown[] = [];
    const client = new PazzleApiClient({ fetchImpl: cookieFetch(baseUrl, sent) });
    const seq = legacy(5, legacyMoves(0));
    expect("protocol" in seq).toBe(false);
    const enrolled = await client.enroll({ tenantId: "acme", username: "lee.shapes", displayName: "Lee", lockoutProfile: "enterprise", sequence: seq });
    expect(enrolled.account.protocol).toBe(1);
    expect(enrolled.evaluation.protocol).toBe(1);
    expect(enrolled.evaluation.uniqueItems).toBe(0);
    // The client added protocol 1 on the wire.
    expect((sent.at(-1) as { sequence: AnySequencePayload }).sequence.protocol).toBe(1);

    // A raw request without protocol (an older client) still signs in.
    const csrf = (await (await fetch(`${baseUrl}/api/csrf`)).json()) as { csrfToken: string };
    const cookie = `pazzle_csrf=${csrf.csrfToken}`;
    const headers = { "Content-Type": "application/json", "X-CSRF-Token": csrf.csrfToken, Cookie: cookie };
    const chal = (await (await fetch(`${baseUrl}/api/challenge`, { method: "POST", headers, body: JSON.stringify({ tenantId: "acme", username: "lee.shapes" }) })).json()) as { challengeNonce: string };
    const res = await fetch(`${baseUrl}/api/verify`, {
      method: "POST",
      headers,
      body: JSON.stringify({ tenantId: "acme", username: "lee.shapes", challengeNonce: chal.challengeNonce, sequence: seq }),
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { account: { protocol: number } }).account.protocol).toBe(1);
  });

  it("checks the scene range per protocol and rejects unknown protocols", async () => {
    const client = new PazzleApiClient({ fetchImpl: cookieFetch(baseUrl, []) });
    const attempt = async (sequence: unknown) => {
      try {
        await client.analyze({ tenantId: "acme", username: "range.check", lockoutProfile: "enterprise", sequence: sequence as AnySequencePayload });
        return null;
      } catch (err) {
        return err as ApiError;
      }
    };
    expect(await attempt(palace(9, palaceMoves()))).toBeNull();
    expect((await attempt(palace(10, palaceMoves())))?.code).toBe("INVALID_SCENE");
    expect((await attempt(palace(10, palaceMoves())))?.message).toBe("Scene selection must be between 0 and 9.");
    expect((await attempt(legacy(6, legacyMoves())))?.message).toBe("Scene selection must be between 0 and 5.");
    expect((await attempt(legacy(5, legacyMoves())))).toBeNull();
    expect((await attempt({ ...palace(1, palaceMoves()), protocol: 3 }))?.code).toBe("INVALID_PROTOCOL");
    expect((await attempt({ ...palace(1, palaceMoves()), protocol: "2" }))?.code).toBe("INVALID_PROTOCOL");
    const badItem = palaceMoves().map((m, i) => (i === 4 ? { ...m, item: 24 } : m));
    const err = await attempt(palace(1, badItem));
    expect(err?.status).toBe(400);
    expect(err?.code).toBe("INVALID_MOVE_BOUNDS");
    // A protocol 1 move shape sent as protocol 2 is out of range, not silently accepted.
    expect((await attempt({ ...legacy(1, legacyMoves()), protocol: 2 }))?.code).toBe("INVALID_MOVE_BOUNDS");
  });

  it("treats the wrong protocol at sign-in exactly like a wrong sequence", async () => {
    const client = new PazzleApiClient({ fetchImpl: cookieFetch(baseUrl, []) });
    const seq = palace(2, palaceMoves(1));
    await client.enroll({ tenantId: "acme", username: "sam.rooms", displayName: "Sam", lockoutProfile: "enterprise", sequence: seq });
    await client.logout();

    const tryVerify = async (sequence: AnySequencePayload) => {
      const ch = await client.challenge({ tenantId: "acme", username: "sam.rooms" });
      try {
        await client.verify({ tenantId: "acme", username: "sam.rooms", challengeNonce: ch.challengeNonce, sequence });
        return null;
      } catch (err) {
        return err as ApiError;
      }
    };

    const wrongSequence = await tryVerify(palace(2, palaceMoves(2)));
    const wrongProtocol = await tryVerify(asLegacy(seq));
    expect(wrongSequence).toBeInstanceOf(ApiError);
    expect(wrongProtocol).toBeInstanceOf(ApiError);
    expect(wrongProtocol!.status).toBe(wrongSequence!.status);
    expect(wrongProtocol!.code).toBe(wrongSequence!.code);
    expect(wrongProtocol!.message).toBe(wrongSequence!.message);
    expect(Object.keys(wrongProtocol!.details!).sort()).toEqual(Object.keys(wrongSequence!.details!).sort());
    expect(wrongSequence!.status).toBe(401);
    expect(wrongSequence!.code).toBe("AUTH_FAILED");
    // Each failure counted once on the same lockout counter.
    expect(wrongSequence!.details!.failedAttempts).toBe(1);
    expect(wrongProtocol!.details!.failedAttempts).toBe(2);

    // The protocol 1 account rejects a protocol 2 journey the same way.
    const v1Client = new PazzleApiClient({ fetchImpl: cookieFetch(baseUrl, []) });
    await v1Client.enroll({ tenantId: "acme", username: "kim.shapes", displayName: "Kim", lockoutProfile: "enterprise", sequence: legacy(2, legacyMoves(4)) });
    await v1Client.logout();
    const ch = await v1Client.challenge({ tenantId: "acme", username: "kim.shapes" });
    const asPalace = palace(2, legacyMoves(4).map((m, i) => ({ locus: m.node, item: i, action: m.verb, view: m.sector, tint: m.harmonic, cadence: m.cadence })));
    const v1Wrong = await v1Client
      .verify({ tenantId: "acme", username: "kim.shapes", challengeNonce: ch.challengeNonce, sequence: asPalace })
      .catch((e: unknown) => e as ApiError);
    expect(v1Wrong).toBeInstanceOf(ApiError);
    expect((v1Wrong as ApiError).code).toBe("AUTH_FAILED");
    expect((v1Wrong as ApiError).details!.failedAttempts).toBe(1);

    // The right journey still signs in and clears the counter.
    const ok = await tryVerify(seq);
    expect(ok).toBeNull();
    expect(store.findAccountByUsername("acme", "sam.rooms")!.failedAttempts).toBe(0);
  });

  it("lets rotation switch protocol in both directions", async () => {
    const client = new PazzleApiClient({ fetchImpl: cookieFetch(baseUrl, []) });
    const first = legacy(1, legacyMoves(2));
    const enrolled = await client.enroll({ tenantId: "acme", username: "ria.moves", displayName: "Ria", lockoutProfile: "enterprise", sequence: first });
    expect(enrolled.account.protocol).toBe(1);

    const second = palace(7, palaceMoves(5), true);
    const toV2 = await client.rotateSequence({ currentSequence: first, newSequence: second });
    expect(toV2.account.protocol).toBe(2);
    expect(toV2.account.sceneId).toBe(7);
    expect(toV2.account.useCadence).toBe(true);

    // The old protocol 1 sequence no longer works as the current one.
    await expect(client.rotateSequence({ currentSequence: first, newSequence: second })).rejects.toMatchObject({ code: "CURRENT_SEQUENCE_INVALID" });
    // A weak journey is refused with palace advice.
    const weak = palace(7, [0, 1, 2, 3, 4, 5].map((l) => ({ locus: l, item: 0, action: 0, view: 0, tint: 0, cadence: 0 })));
    await expect(client.rotateSequence({ currentSequence: second, newSequence: weak })).rejects.toMatchObject({ code: "WEAK_SEQUENCE" });

    const third = legacy(4, legacyMoves(6));
    const toV1 = await client.rotateSequence({ currentSequence: second, newSequence: third });
    expect(toV1.account.protocol).toBe(1);
    expect(toV1.account.sceneId).toBe(4);

    await client.logout();
    const ch = await client.challenge({ tenantId: "acme", username: "ria.moves" });
    const signedIn = await client.verify({ tenantId: "acme", username: "ria.moves", challengeNonce: ch.challengeNonce, sequence: third });
    expect(signedIn.account.protocol).toBe(1);
  });

  it("refuses a weak palace journey at enrollment with palace advice", async () => {
    const client = new PazzleApiClient({ fetchImpl: cookieFetch(baseUrl, []) });
    const careless = palace(0, [0, 1, 2, 3, 4, 5].map((l) => ({ locus: l, item: 3, action: 1, view: 2, tint: 0, cadence: 0 })));
    const err = await client
      .enroll({ tenantId: "acme", username: "weak.walker", displayName: "W", lockoutProfile: "enterprise", sequence: careless })
      .catch((e: unknown) => e as ApiError);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(422);
    expect((err as ApiError).message).toContain("Visit stations off the numbered walk");
    const v1Err = await client
      .enroll({ tenantId: "acme", username: "weak.shapes", displayName: "W", lockoutProfile: "enterprise", sequence: legacy(0, legacyMoves().map((m) => ({ ...m, verb: 0, sector: 0, harmonic: 0, node: 0 }))) })
      .catch((e: unknown) => e as ApiError);
    expect((v1Err as ApiError).message).toContain("Vary nodes, gestures, camera angles, or harmonics.");
  });
});
