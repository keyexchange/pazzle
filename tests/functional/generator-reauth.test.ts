import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createWorkerHandler } from "../../deploy/cloudflare/workerCore.js";
import { createRequestHandler } from "../../server/app.ts";
import { PazzleAuthService } from "../../server/authService.ts";
import { PazzleStore } from "../../server/db.ts";
import { PazzleGeneratorService } from "../../server/generatorService.ts";
import { PazzleWasmEngine, hexToBytes } from "../../src/wasm/loader.ts";

/**
 * Losing a generator means losing every password made with it. These tests hold both servers to
 * the same rule: a session on its own, for example a stolen one, cannot destroy an active
 * generator. That takes a journey replayed within the last two minutes.
 */

const MINUTE = 60_000;
const WHO = { tenantId: "acme", username: "alice" };
const JOURNEY = {
  protocol: 2 as const,
  sceneId: 1,
  useCadence: false,
  durationMs: 3900,
  moves: Array.from({ length: 8 }, (_, i) => ({
    locus: (i * 5 + 2) % 24,
    item: (i * 7 + 1) % 24,
    action: i % 6,
    view: i % 8,
    tint: i % 4,
    cadence: 0,
  })),
};

let wasm: PazzleWasmEngine;
let wasmModule: WebAssembly.Module;
let nowMs = 0;
let blinded = "";

type Fetcher = (req: { path: string; method: string; headers: Record<string, string>; body?: string }) => Promise<Response>;
type Json = Record<string, any>; // eslint-disable-line

interface Backend {
  fetch: Fetcher;
  close(): Promise<void>;
}

/** One browser: a cookie jar plus the CSRF token. `steal` copies the cookies as they are now. */
class Browser {
  private jar = new Map<string, string>();
  private csrf = "";
  constructor(private readonly backend: Backend) {}

  steal(): Browser {
    const copy = new Browser(this.backend);
    copy.jar = new Map(this.jar);
    copy.csrf = this.csrf;
    return copy;
  }

  async call(p: string, method = "GET", body?: unknown): Promise<{ status: number; body: Json }> {
    if (method !== "GET" && !this.csrf) {
      this.csrf = (await this.call("/api/csrf")).body.csrfToken;
    }
    const headers: Record<string, string> = { Origin: "https://pazzle.org" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (method !== "GET") headers["X-CSRF-Token"] = this.csrf;
    if (this.jar.size > 0) headers.Cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await this.backend.fetch({ path: p, method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const line of res.headers.getSetCookie()) {
      const pair = line.split(";")[0]!;
      const eq = pair.indexOf("=");
      this.jar.set(pair.slice(0, eq), pair.slice(eq + 1));
    }
    const data = (await res.json()) as Json;
    if (typeof data.csrfToken === "string") this.csrf = data.csrfToken;
    return { status: res.status, body: data };
  }

  async signIn(): Promise<void> {
    const ch = await this.call("/api/challenge", "POST", WHO);
    const res = await this.call("/api/verify", "POST", { ...WHO, challengeNonce: ch.body.challengeNonce, sequence: JOURNEY });
    expect(res.status).toBe(200);
  }

  async evaluate(): Promise<Json> {
    const res = await this.call("/api/generator/evaluate", "POST", { ...WHO, blindedElementHex: blinded });
    expect(res.status).toBe(200);
    return res.body;
  }

  confirm(attemptId: string, verifierHex: string) {
    return this.call("/api/generator/confirm", "POST", { ...WHO, attemptId, verifierHex });
  }

  async status(): Promise<Json> {
    return (await this.call("/api/generator/status")).body;
  }
}

const VERIFIER = "cc".repeat(32);

async function nodeBackend(): Promise<Backend> {
  const store = new PazzleStore(":memory:");
  const secrets = {
    pepperKey: crypto.randomBytes(32),
    encryptionKey: crypto.randomBytes(32),
    argon2: { memory: 64, passes: 1, parallelism: 1, tagLength: 32 },
  };
  const now = () => nowMs;
  const auth = new PazzleAuthService({ store, wasm, secrets, now });
  const generator = new PazzleGeneratorService({ store, wasm, secrets, now });
  const handler = createRequestHandler({ auth, store, wasm, generator, now });
  const server = http.createServer((req, res) => void handler(req, res));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    fetch: ({ path: p, method, headers, body }) => {
      const { Origin: _origin, ...rest } = headers;
      return fetch(`${base}${p}`, { method, headers: rest, body });
    },
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      store.close();
    },
  };
}

async function workerBackend(): Promise<Backend> {
  const sqlite = new DatabaseSync(":memory:");
  const migrations = path.resolve("deploy/cloudflare/migrations");
  for (const file of fs.readdirSync(migrations).sort()) sqlite.exec(fs.readFileSync(path.join(migrations, file), "utf8"));
  const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 1));
  const prepare = (sql: string) => {
    let bound: never[] = [];
    const exec = () => ({ success: true, meta: { changes: Number(sqlite.prepare(sql).run(...bound).changes) } });
    const stmt = {
      exec,
      bind(...args: unknown[]) {
        bound = args as never[];
        return stmt;
      },
      first: async () => (await tick(), sqlite.prepare(sql).get(...bound) ?? null),
      all: async () => (await tick(), { results: sqlite.prepare(sql).all(...bound) }),
      run: async () => (await tick(), exec()),
    };
    return stmt;
  };
  const env = {
    // Like D1, a batch is one transaction: nothing else runs between its statements.
    DB: { prepare, batch: async (stmts: Array<{ exec(): unknown }>) => (await tick(), stmts.map((s) => s.exec())) },
    PAZZLE_PEPPER_KEY: crypto.randomBytes(32).toString("hex"),
    PAZZLE_ENC_KEY: crypto.randomBytes(32).toString("hex"),
    PAZZLE_ISSUER: "Pazzle",
    CANONICAL_HOST: "pazzle.org",
    ASSETS: { fetch: async () => new Response("Not Found", { status: 404 }) },
  };
  const inst = new WebAssembly.Instance(wasmModule, {});
  const handle = createWorkerHandler(inst.exports, { now: () => nowMs });
  return {
    fetch: ({ path: p, ...init }) => handle(new Request(`https://pazzle.org${p}`, init), env, { waitUntil: () => {} }),
    close: async () => sqlite.close(),
  };
}

beforeAll(async () => {
  wasmModule = new WebAssembly.Module(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
  wasm = PazzleWasmEngine.fromModule(wasmModule);
  const ev = wasm.evaluateSequence({ ...JOURNEY, ...WHO });
  if (!ev.ok) throw new Error("The test journey is invalid.");
  blinded = wasm.oprfBlind(hexToBytes(ev.canonicalHex), new Uint8Array(64).fill(7)).blindedHex;
});

describe.each([
  ["Node server", nodeBackend],
  ["Cloudflare Worker", workerBackend],
])("Destroying a generator on the %s", (_name, start) => {
  let backend: Backend;
  let owner: Browser;

  beforeEach(async () => {
    nowMs = 1_700_000_000_000;
    backend = await start();
    owner = new Browser(backend);
    const res = await owner.call("/api/enroll", "POST", { ...WHO, displayName: "Alice", lockoutProfile: "enterprise", sequence: JOURNEY });
    expect(res.status).toBe(201);
    return () => backend.close();
  });

  async function activate(): Promise<Json> {
    expect((await owner.call("/api/generator/setup", "POST", { enableTotp: false })).status).toBe(200);
    const ev = await owner.evaluate();
    expect((await owner.confirm(ev.attemptId, VERIFIER)).body).toEqual({ confirmed: true, activated: true });
    return ev;
  }

  it("a stolen session cannot replace, turn off or delete an active generator", async () => {
    const before = await activate();
    const thief = owner.steal();
    nowMs += 3 * MINUTE;

    expect(await thief.call("/api/generator/setup", "POST", { enableTotp: true })).toMatchObject({ status: 409, body: { error: "GENERATOR_ACTIVE" } });
    expect(await thief.call("/api/generator/disable", "POST", {})).toMatchObject({ status: 403, body: { error: "REAUTH_REQUIRED" } });
    expect(await thief.call("/api/account", "DELETE")).toMatchObject({ status: 403, body: { error: "REAUTH_REQUIRED" } });

    // The owner signing in again does not make the stolen copy any fresher.
    await owner.signIn();
    expect((await thief.call("/api/generator/disable", "POST", {})).status).toBe(403);
    expect((await thief.call("/api/account", "DELETE")).status).toBe(403);

    const after = await owner.evaluate();
    expect(after.evaluatedElementHex).toBe(before.evaluatedElementHex);
    expect(after.userSeedHex).toBe(before.userSeedHex);
    expect((await owner.confirm(after.attemptId, VERIFIER)).body).toEqual({ confirmed: true, activated: false });
  });

  it("the owner can turn it off, set up a new one and delete the account after replaying the journey", async () => {
    const before = await activate();
    nowMs += 3 * MINUTE;
    await owner.signIn();
    nowMs += MINUTE;
    // Even then, replacing takes two deliberate steps.
    expect((await owner.call("/api/generator/setup", "POST", { enableTotp: false })).status).toBe(409);
    expect((await owner.call("/api/generator/disable", "POST", {})).body).toEqual({ disabled: true });
    expect((await owner.status()).status).toBe("none");
    const again = await activate();
    expect(again.evaluatedElementHex).not.toBe(before.evaluatedElementHex);

    nowMs += 3 * MINUTE;
    expect((await owner.call("/api/account", "DELETE")).status).toBe(403);
    await owner.signIn();
    expect((await owner.call("/api/account", "DELETE")).body).toEqual({ deleted: true });
    expect((await owner.call("/api/generator/status")).status).toBe(401);
  });

  it("restarting or canceling a setup that was never confirmed needs no replay", async () => {
    nowMs += 3 * MINUTE;
    const first = await owner.call("/api/generator/setup", "POST", { enableTotp: false });
    const second = await owner.call("/api/generator/setup", "POST", { enableTotp: true });
    expect(second.status).toBe(200);
    expect(second.body.userSeedHex).not.toBe(first.body.userSeedHex);
    expect((await owner.status()).recoveryCodesRemaining).toBe(8);
    expect((await owner.call("/api/generator/disable", "POST", {})).body).toEqual({ disabled: true });
    expect((await owner.status()).status).toBe("none");
  });

  it("a refused setup leaves the recovery codes alone", async () => {
    await owner.call("/api/generator/setup", "POST", { enableTotp: true }).then(async (setup) => {
      const code = setup.body.recoveryCodes[0];
      const ev = await owner.call("/api/generator/evaluate", "POST", { ...WHO, blindedElementHex: blinded, totpCode: code });
      expect((await owner.confirm(ev.body.attemptId, VERIFIER)).status).toBe(200);
    });
    expect((await owner.status()).recoveryCodesRemaining).toBe(7);
    expect((await owner.call("/api/generator/setup", "POST", { enableTotp: true })).status).toBe(409);
    expect((await owner.status()).recoveryCodesRemaining).toBe(7);
    expect((await owner.status()).totpEnabled).toBe(true);
  });

  it("a leftover setup attempt cannot overwrite the verifier of an active generator", async () => {
    expect((await owner.call("/api/generator/setup", "POST", { enableTotp: false })).status).toBe(200);
    const thief = owner.steal();
    const leftover = await thief.evaluate();
    const real = await owner.evaluate();
    expect((await owner.confirm(real.attemptId, VERIFIER)).status).toBe(200);

    expect(await thief.confirm(leftover.attemptId, "ee".repeat(32))).toMatchObject({ status: 409, body: { error: "GENERATOR_ACTIVE" } });
    const ev = await owner.evaluate();
    expect((await owner.confirm(ev.attemptId, VERIFIER)).status).toBe(200);
  });

  it("a setup racing a confirm never activates a key the journey was not checked against", async () => {
    for (let delay = 0; delay < 12; delay += 2) {
      const setup = await owner.call("/api/generator/setup", "POST", { enableTotp: false });
      const ev = await owner.evaluate();
      const rival = owner.steal();
      const wait = new Promise<void>((resolve) => setTimeout(resolve, delay));
      const [confirmed] = await Promise.all([
        owner.confirm(ev.attemptId, VERIFIER),
        wait.then(() => rival.call("/api/generator/setup", "POST", { enableTotp: false })),
      ]);
      const status = await owner.status();
      expect(status.status).toBe(confirmed.status === 200 ? "active" : "pending");
      expect(status.userSeedHex === setup.body.userSeedHex).toBe(confirmed.status === 200);
      await owner.signIn();
      expect((await owner.call("/api/generator/disable", "POST", {})).status).toBe(200);
    }
  });
});

afterAll(() => {
  nowMs = 0;
});
