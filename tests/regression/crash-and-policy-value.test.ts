import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net, { type AddressInfo } from "node:net";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { createWorkerHandler } from "../../deploy/cloudflare/workerCore.js";
import { createRequestHandler } from "../../server/app.ts";
import { PazzleAuthService } from "../../server/authService.ts";
import { PazzleStore } from "../../server/db.ts";
import { PazzleWasmEngine } from "../../src/wasm/loader.ts";

const module = new WebAssembly.Module(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
const CSRF = "c".repeat(64);
const ID = { tenantId: "acme", username: "alice" };
const INHERITED = ["constructor", "toString", "__proto__"];
const SEQUENCE = {
  protocol: 2,
  sceneId: 1,
  useCadence: false,
  durationMs: 3900,
  moves: Array.from({ length: 8 }, (_, i) => ({ locus: (i * 5 + 2) % 24, item: (i * 7 + 1) % 24, action: i % 6, view: i % 8, tint: i % 4, cadence: 0 })),
};

const cleanups: Array<() => void> = [];
afterEach(() => {
  for (const done of cleanups.splice(0)) done();
});

async function startNode() {
  const wasm = PazzleWasmEngine.fromModule(module);
  const store = new PazzleStore(":memory:");
  const secrets = {
    pepperKey: crypto.randomBytes(32),
    encryptionKey: crypto.randomBytes(32),
    argon2: { memory: 1024, passes: 1, parallelism: 1, tagLength: 32 },
  };
  const auth = new PazzleAuthService({ store, wasm, secrets });
  const failures: unknown[] = [];
  const handler = createRequestHandler({ auth, store, wasm });
  // index.ts does not wait for the handler, so a rejection there ends the process.
  const server = http.createServer((req, res) => {
    handler(req, res).catch((err: unknown) => {
      failures.push(err);
      res.destroy();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  cleanups.push(() => {
    server.closeAllConnections();
    server.close();
    store.close();
  });
  const port = (server.address() as AddressInfo).port;
  return {
    port,
    failures,
    db: (store as unknown as { db: DatabaseSync }).db,
    cookiePrefix: "",
    fetch: (route: string, init: RequestInit) => fetch(`http://127.0.0.1:${port}${route}`, init),
  };
}

async function startWorker() {
  const db = new DatabaseSync(":memory:");
  cleanups.push(() => db.close());
  const dir = path.resolve("deploy/cloudflare/migrations");
  for (const file of fs.readdirSync(dir).sort()) db.exec(fs.readFileSync(path.join(dir, file), "utf8"));
  const prepare = (sql: string) => {
    let bound: never[] = [];
    const stmt = {
      bind(...args: unknown[]) {
        bound = args as never[];
        return stmt;
      },
      first: async () => db.prepare(sql).get(...bound) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...bound) }),
      run: async () => db.prepare(sql).run(...bound),
    };
    return stmt;
  };
  const batch = async (stmts: Array<{ run(): Promise<unknown> }>) => {
    for (const s of stmts) await s.run();
  };
  const env = { DB: { prepare, batch }, PAZZLE_PEPPER_KEY: "a".repeat(64), PAZZLE_ENC_KEY: "b".repeat(64) };
  const handle = createWorkerHandler(new WebAssembly.Instance(module, {}).exports);
  return {
    db,
    cookiePrefix: "__Host-",
    fetch: (route: string, init: RequestInit): Promise<Response> => handle(new Request(`https://pazzle.org${route}`, init), env),
  };
}

describe("Malformed request paths", () => {
  it.each(["//", "http://"])("the Node server answers %s with 400 and keeps running", async (target) => {
    const { port, failures, fetch: get } = await startNode();
    const reply = await new Promise<string>((resolve, reject) => {
      let text = "";
      const socket = net.connect(port, "127.0.0.1", () => socket.write(`GET ${target} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`));
      socket.on("data", (chunk) => (text += chunk));
      socket.on("close", () => resolve(text));
      socket.on("error", reject);
    });
    expect(failures).toEqual([]);
    expect(reply).toContain("400 Bad Request");
    expect(reply).toContain("INVALID_URL");
    expect((await get("/api/health", {})).status).toBe(200);
  });
});

describe.each([
  ["Node server", startNode],
  ["Cloudflare Worker", startWorker],
] as const)("Lockout policy names on the %s", (_name, start) => {
  async function enrolled() {
    const server = await start();
    const call = async (method: string, route: string, body?: unknown, session = "") => {
      const resp = await server.fetch(route, {
        method,
        headers: { "X-CSRF-Token": CSRF, Cookie: `${server.cookiePrefix}pazzle_csrf=${CSRF}; ${server.cookiePrefix}pazzle_session=${session}` },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const session2 = /pazzle_session=([0-9a-f]+)/.exec(resp.headers.getSetCookie().join(";"))?.[1] ?? "";
      return { status: resp.status, data: (await resp.json()) as Record<string, any>, session: session2 };
    };
    const { status, session } = await call("POST", "/api/enroll", { ...ID, lockoutProfile: "strict", sequence: SEQUENCE });
    expect(status).toBe(201);
    return { ...server, call, session };
  }

  it("refuses inherited object names and leaves the account alone", async () => {
    const { call, session } = await enrolled();
    for (const lockoutProfile of INHERITED) {
      const changed = await call("POST", "/api/account/policy", { lockoutProfile }, session);
      expect([changed.status, changed.data.error], lockoutProfile).toEqual([400, "INVALID_POLICY"]);
      const enroll = await call("POST", "/api/enroll", { tenantId: "acme", username: "bob", lockoutProfile, sequence: SEQUENCE });
      expect([enroll.status, enroll.data.error], lockoutProfile).toEqual([400, "INVALID_POLICY"]);
    }
    expect((await call("GET", "/api/session", undefined, session)).data.account.lockoutProfile).toBe("strict");
  });

  it("an account that already has a bad policy works again under enterprise", async () => {
    const { call, session, db } = await enrolled();
    db.prepare("UPDATE accounts SET lockout_profile = 'constructor'").run();
    const view = await call("GET", "/api/session", undefined, session);
    expect([view.status, view.data.account?.lockoutProfile]).toEqual([200, "enterprise"]);
    const challenge = await call("POST", "/api/challenge", ID);
    expect(challenge.status).toBe(200);
    const signIn = await call("POST", "/api/verify", { ...ID, challengeNonce: challenge.data.challengeNonce, sequence: SEQUENCE });
    expect(signIn.status).toBe(200);
    expect((await call("POST", "/api/account/policy", { lockoutProfile: "strict" }, signIn.session)).status).toBe(200);
  });
});
