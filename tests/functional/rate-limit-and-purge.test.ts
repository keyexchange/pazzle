import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { createWorkerHandler } from "../../deploy/cloudflare/workerCore.js";
import { clientAddress, createRequestHandler, parseProxyHops } from "../../server/app.ts";
import { PazzleAuthService } from "../../server/authService.ts";
import { PazzleStore } from "../../server/db.ts";
import { PazzleWasmEngine } from "../../src/wasm/loader.ts";

const LIMIT = 3;
const START_MS = 1_700_000_000_000;
const EXPIRING = ["challenges", "sessions", "generator_attempts"] as const;
const module = new WebAssembly.Module(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));

const cleanups: Array<() => void> = [];
afterEach(() => {
  for (const done of cleanups.splice(0)) done();
});

async function startServer(proxyHops?: number) {
  const clock = { ms: START_MS };
  const now = () => clock.ms;
  const wasm = PazzleWasmEngine.fromModule(module);
  const store = new PazzleStore(":memory:");
  const secrets = {
    pepperKey: crypto.randomBytes(32),
    encryptionKey: crypto.randomBytes(32),
    argon2: { memory: 1024, passes: 1, parallelism: 1, tagLength: 32 },
  };
  const auth = new PazzleAuthService({ store, wasm, secrets, now });
  const server = http.createServer(createRequestHandler({ auth, store, wasm, now, proxyHops, rateLimitMaxPerMinute: LIMIT }));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  cleanups.push(() => {
    server.closeAllConnections();
    server.close();
    store.close();
  });
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/policies`;
  const get = async (forwardedFor: string) => (await fetch(url, { headers: { "X-Forwarded-For": forwardedFor } })).status;
  return { clock, get };
}

async function useUpLimit(get: (forwardedFor: string) => Promise<number>, address: (i: number) => string) {
  for (let i = 0; i < LIMIT; i += 1) expect(await get(address(i))).toBe(200);
}

describe("Rate limiting behind a reverse proxy", () => {
  it("one visitor using up the limit does not block another", async () => {
    const { clock, get } = await startServer(1);
    await useUpLimit(get, () => "203.0.113.1");
    expect(await get("203.0.113.1")).toBe(429);
    expect(await get("203.0.113.2")).toBe(200);
    clock.ms += 60_001;
    expect(await get("203.0.113.1")).toBe(200);
  });

  it("a visitor cannot get a new limit by forging the header", async () => {
    const { get } = await startServer(1);
    await useUpLimit(get, (i) => `198.51.100.${i}, 203.0.113.1`);
    expect(await get("198.51.100.99, 203.0.113.1")).toBe(429);
  });

  it("ignores the header unless a proxy is configured", async () => {
    const { get } = await startServer();
    await useUpLimit(get, (i) => `203.0.113.${i}`);
    expect(await get("203.0.113.99")).toBe(429);
  });

  it("picks the address added by the outermost trusted proxy, and falls back to the connection", () => {
    const req = (header?: string, remoteAddress?: string) =>
      ({ headers: { "x-forwarded-for": header }, socket: { remoteAddress } }) as unknown as http.IncomingMessage;
    expect(clientAddress(req("6.6.6.6, 203.0.113.1, 10.0.0.2", "10.0.0.1"), 2)).toBe("203.0.113.1");
    expect(clientAddress(req("2001:db8::1", "10.0.0.1"), 1)).toBe("2001:db8::1");
    expect(clientAddress(req("203.0.113.1", "10.0.0.1"), 2)).toBe("10.0.0.1");
    expect(clientAddress(req("not-an-address", "10.0.0.1"), 1)).toBe("10.0.0.1");
    expect(clientAddress(req(undefined, "10.0.0.1"), 1)).toBe("10.0.0.1");
    expect(clientAddress(req("203.0.113.1"), 0)).toBe("127.0.0.1");
  });

  it("reads the number of proxies strictly", () => {
    expect([undefined, "", "0", " 2 "].map(parseProxyHops)).toEqual([0, 0, 0, 2]);
    for (const bad of ["-1", "1.5", "10", "true"]) expect(() => parseProxyHops(bad)).toThrow("whole number");
  });
});

/** An account with one row per expiring table: expired, expiring exactly now, and still live. */
function seed(db: DatabaseSync, nowMs: number) {
  db.prepare(
    `INSERT INTO accounts (id, tenant_id, username, display_name, scene_id, use_cadence, move_count, effective_bits, strength_tier, kdf_salt_hex, verifier_hash_hex, metadata_enc, created_at_ms, updated_at_ms)
     VALUES ('a', 'acme', 'alice', 'Alice', 0, 0, 8, 80, 'strong', '', '', '', 0, 0)`,
  ).run();
  for (const [key, expires] of [["old", nowMs - 1], ["edge", nowMs], ["live", nowMs + 1]] as const) {
    db.prepare("INSERT INTO challenges (nonce_hex, tenant_id, username, expires_at_ms, created_at_ms) VALUES (?, 'acme', 'alice', ?, 0)").run(key, expires);
    db.prepare("INSERT INTO sessions (token_hash_hex, account_id, tenant_id, username, role, csrf_token_hex, expires_at_ms, created_at_ms) VALUES (?, 'a', 'acme', 'alice', 'user', '', ?, 0)").run(key, expires);
    db.prepare("INSERT INTO generator_attempts (attempt_id, account_id, tenant_id, username, expires_at_ms, created_at_ms) VALUES (?, 'a', 'acme', 'alice', ?, 0)").run(key, expires);
  }
}

const keys = (db: DatabaseSync, table: string) =>
  (db.prepare(`SELECT * FROM ${table} ORDER BY expires_at_ms`).all() as Record<string, unknown>[]).map((row) => Object.values(row)[0]);

describe("Deleting expired rows", () => {
  it("the Node store clears expired rows whenever it adds one", () => {
    const store = new PazzleStore(":memory:");
    cleanups.push(() => store.close());
    const db = (store as unknown as { db: DatabaseSync }).db;
    seed(db, START_MS);
    const row = { tenantId: "acme", username: "alice", createdAtMs: START_MS, expiresAtMs: START_MS + 9 };
    store.createChallenge({ ...row, nonceHex: "new" });
    store.createSession({ ...row, tokenHashHex: "new", accountId: "a", role: "user", csrfTokenHex: "", revoked: false });
    store.createGeneratorAttempt({ ...row, attemptId: "new", accountId: "a", isSetup: false });
    for (const table of EXPIRING) expect(keys(db, table), table).toEqual(["edge", "live", "new"]);
  });

  it("the Worker clears expired rows in the background", async () => {
    const db = new DatabaseSync(":memory:");
    cleanups.push(() => db.close());
    const dir = path.resolve("deploy/cloudflare/migrations");
    for (const file of fs.readdirSync(dir).sort()) db.exec(fs.readFileSync(path.join(dir, file), "utf8"));
    // Cleanup runs during every tenth minute.
    const nowMs = Math.ceil(START_MS / 600_000) * 600_000;
    seed(db, nowMs);
    const prepare = (sql: string) => {
      let bound: never[] = [];
      const stmt = {
        bind(...args: unknown[]) {
          bound = args as never[];
          return stmt;
        },
        first: async () => db.prepare(sql).get(...bound) ?? null,
        run: async () => db.prepare(sql).run(...bound),
      };
      return stmt;
    };
    const env = { DB: { prepare }, PAZZLE_PEPPER_KEY: "a".repeat(64), PAZZLE_ENC_KEY: "b".repeat(64) };
    const handle = createWorkerHandler(new WebAssembly.Instance(module, {}).exports, { now: () => nowMs });
    const background: Promise<unknown>[] = [];
    const resp = await handle(new Request("https://pazzle.org/api/policies"), env, { waitUntil: (p: Promise<unknown>) => background.push(p) });
    expect(resp.status).toBe(200);
    await Promise.all(background);
    for (const table of EXPIRING) expect(keys(db, table), table).toEqual(["edge", "live"]);
  });
});
