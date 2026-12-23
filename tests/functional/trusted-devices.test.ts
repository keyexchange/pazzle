import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createWorkerHandler } from "../../deploy/cloudflare/workerCore.js";
import { createRequestHandler } from "../../server/app.ts";
import { PazzleAuthService } from "../../server/authService.ts";
import { PazzleStore } from "../../server/db.ts";
import { PazzleGeneratorService } from "../../server/generatorService.ts";
import { PazzleWasmEngine, hexToBytes } from "../../src/wasm/loader.ts";

/**
 * Anyone who knows a username can fail on purpose until it locks. A browser that has already
 * proven the secret keeps its own attempt counter, so strangers only lock out strangers. The
 * lockout itself must stay exactly as strict: these tests check both halves on both servers.
 */

const DAY = 86_400_000;
/** "strict" allows 2 grace failures; the 3rd is still checked and then locks. */
const STRICT_ATTEMPTS = 3;
const ALICE = { tenantId: "acme", username: "alice" };
const BOB = { tenantId: "acme", username: "bobby" };
const VERIFIER = "cc".repeat(32);
const DEVICE = /pazzle_device_/;

type Json = Record<string, any>; // eslint-disable-line
type Reply = { status: number; body: Json; setCookie: string[] };

interface Backend {
  secure: boolean;
  fetch(path: string, init: { method: string; headers: Record<string, string>; body?: string }): Promise<Response>;
  close(): Promise<void>;
}

let wasm: PazzleWasmEngine;
let wasmModule: WebAssembly.Module;
let nowMs = 0;
let blinded = "";
let requests = 0;

function journey(offset = 0) {
  return {
    protocol: 2 as const,
    sceneId: 1,
    useCadence: false,
    durationMs: 3900,
    moves: Array.from({ length: 8 }, (_, i) => ({
      locus: (i * 5 + 2 + offset) % 24,
      item: (i * 7 + 1) % 24,
      action: i % 6,
      view: i % 8,
      tint: i % 4,
      cadence: 0,
    })),
  };
}

/** One browser with a cookie jar. */
class Browser {
  jar = new Map<string, string>();
  private csrf = "";
  constructor(
    private readonly backend: Backend,
    private readonly who = ALICE,
  ) {}

  async call(p: string, method = "GET", body?: unknown): Promise<Reply> {
    if (method !== "GET" && !this.csrf) this.csrf = (await this.call("/api/csrf")).body.csrfToken;
    requests += 1;
    // Every request comes from its own address, so only the lockout can stop it.
    const headers: Record<string, string> = { "CF-Connecting-IP": `10.${requests >> 16}.${(requests >> 8) & 255}.${requests & 255}` };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (method !== "GET") headers["X-CSRF-Token"] = this.csrf;
    if (this.jar.size > 0) headers.Cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await this.backend.fetch(p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const setCookie = res.headers.getSetCookie();
    for (const line of setCookie) {
      const pair = line.split(";")[0]!;
      const eq = pair.indexOf("=");
      this.jar.set(pair.slice(0, eq), pair.slice(eq + 1));
    }
    const data = (await res.json()) as Json;
    if (typeof data.csrfToken === "string") this.csrf = data.csrfToken;
    return { status: res.status, body: data, setCookie };
  }

  /** What is left after the 30-minute session cookie is gone. */
  endSession(): void {
    for (const name of this.jar.keys()) if (name.includes("pazzle_session")) this.jar.delete(name);
  }

  devices(): [string, string][] {
    return [...this.jar].filter(([k]) => DEVICE.test(k));
  }

  enroll() {
    return this.call("/api/enroll", "POST", { ...this.who, displayName: "Someone", lockoutProfile: "strict", sequence: journey() });
  }

  async signIn(offset = 0): Promise<Reply> {
    const ch = await this.call("/api/challenge", "POST", this.who);
    return this.call("/api/verify", "POST", { ...this.who, challengeNonce: ch.body.challengeNonce, sequence: journey(offset) });
  }

  evaluate() {
    return this.call("/api/generator/evaluate", "POST", { ...this.who, blindedElementHex: blinded });
  }

  async generate(verifierHex = VERIFIER): Promise<Reply> {
    const ev = await this.evaluate();
    if (ev.status !== 200) return ev;
    return this.call("/api/generator/confirm", "POST", { ...this.who, attemptId: ev.body.attemptId, verifierHex });
  }

  async activateGenerator(): Promise<void> {
    expect((await this.call("/api/generator/setup", "POST", { enableTotp: false })).status).toBe(200);
    expect((await this.generate()).body).toEqual({ confirmed: true, activated: true });
  }
}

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
  const handler = createRequestHandler({ auth, store, wasm, generator, now, rateLimitMaxPerMinute: 1_000_000 });
  const server = http.createServer((req, res) => void handler(req, res));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    secure: false,
    fetch: (p, init) => fetch(`${base}${p}`, init),
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      store.close();
    },
  };
}

async function workerBackend(): Promise<Backend> {
  const sqlite = new DatabaseSync(":memory:");
  const dir = path.resolve("deploy/cloudflare/migrations");
  for (const file of fs.readdirSync(dir).sort()) sqlite.exec(fs.readFileSync(path.join(dir, file), "utf8"));
  // Yield before each query so parallel requests interleave as they do on D1.
  const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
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
    DB: { prepare, batch: async (stmts: Array<{ exec(): unknown }>) => (await tick(), stmts.map((s) => s.exec())) },
    PAZZLE_PEPPER_KEY: crypto.randomBytes(32).toString("hex"),
    PAZZLE_ENC_KEY: crypto.randomBytes(32).toString("hex"),
  };
  const handle = createWorkerHandler(new WebAssembly.Instance(wasmModule, {}).exports, { now: () => nowMs });
  return {
    secure: true,
    fetch: (p, init) => handle(new Request(`https://pazzle.org${p}`, init), env),
    close: async () => sqlite.close(),
  };
}

beforeAll(async () => {
  wasmModule = new WebAssembly.Module(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
  wasm = PazzleWasmEngine.fromModule(wasmModule);
  const ev = wasm.evaluateSequence({ ...journey(), ...ALICE });
  if (!ev.ok) throw new Error("The test journey is invalid.");
  blinded = wasm.oprfBlind(hexToBytes(ev.canonicalHex), new Uint8Array(64).fill(7)).blindedHex;
});

describe.each([
  ["Node server", nodeBackend],
  ["Cloudflare Worker", workerBackend],
])("Trusted devices on the %s", (_name, start) => {
  let backend: Backend;
  let owner: Browser;
  let stranger: Browser;

  beforeEach(async () => {
    nowMs = 1_700_000_000_000;
    backend = await start();
    owner = new Browser(backend);
    stranger = new Browser(backend);
    expect((await owner.enroll()).status).toBe(201);
    return () => backend.close();
  });

  /** Fail as fast as the lockout allows for `days`, then stay locked. */
  async function grief(attempt: () => Promise<Reply>, days: number): Promise<void> {
    const end = nowMs + days * DAY;
    for (;;) {
      const res = await attempt();
      expect(res.status).toBeGreaterThanOrEqual(400);
      const wait = Number(res.body.details.remainingMs);
      if (nowMs + wait >= end && wait > 0) return;
      nowMs += wait + 1;
    }
  }

  it("strangers failing to sign in for 30 days do not lock out the owner's browser", async () => {
    owner.endSession();
    await grief(() => stranger.signIn(1), 30);
    expect((await stranger.signIn()).body.error).toBe("ACCOUNT_LOCKED");
    const res = await owner.signIn();
    expect(res.status).toBe(200);
    // The strangers' lockout is not lifted by the owner getting in.
    expect((await stranger.signIn()).body.error).toBe("ACCOUNT_LOCKED");
  });

  it("strangers failing to generate for 30 days do not lock out the owner's browser", async () => {
    await owner.activateGenerator();
    owner.endSession();
    await grief(() => stranger.generate("ee".repeat(32)), 30);
    expect((await stranger.generate()).body.error).toBe("GENERATOR_LOCKED");
    // Signing in on a new browser is not proof of the generator journey, and its status says so.
    const laptop = new Browser(backend);
    expect((await laptop.signIn()).status).toBe(200);
    expect((await laptop.call("/api/generator/status")).body.lockout.isLocked).toBe(true);
    expect((await laptop.evaluate()).body.error).toBe("GENERATOR_LOCKED");
    expect((await owner.generate()).body).toEqual({ confirmed: true, activated: false });
    expect((await stranger.generate()).body.error).toBe("GENERATOR_LOCKED");
  });

  it("wrong guesses from a trusted browser lock that browser, and only that one", async () => {
    await owner.activateGenerator();
    for (let i = 1; i <= STRICT_ATTEMPTS; i += 1) {
      expect((await owner.signIn(1)).body.details.failedAttempts).toBe(i);
      expect((await owner.generate("ee".repeat(32))).body.details.failedAttempts).toBe(i);
    }
    const ch = await owner.call("/api/challenge", "POST", ALICE);
    expect(ch.body.lockout).toMatchObject({ isLocked: true, failedAttempts: STRICT_ATTEMPTS });
    expect((await owner.call("/api/generator/status")).body.lockout).toMatchObject({ isLocked: true, failedAttempts: STRICT_ATTEMPTS });
    expect((await owner.signIn()).body.error).toBe("ACCOUNT_LOCKED");
    expect((await owner.generate()).body.error).toBe("GENERATOR_LOCKED");
    expect((await stranger.signIn()).status).toBe(200);
    expect((await stranger.generate()).status).toBe(200);
    // Those two successes make the other browser trusted; they do not unlock this one.
    expect((await owner.signIn()).body.error).toBe("ACCOUNT_LOCKED");
  });

  it("a trusted browser starts from zero again after it gets in, or after the quiet window", async () => {
    await owner.signIn(1);
    expect((await owner.signIn()).status).toBe(200);
    expect((await owner.signIn(1)).body.details.failedAttempts).toBe(1);
    nowMs += 2 * DAY;
    expect((await owner.call("/api/challenge", "POST", ALICE)).body.lockout).toMatchObject({ failedAttempts: 0, autoResetApplied: true });
    expect((await owner.signIn(1)).body.details.failedAttempts).toBe(1);
  });

  it("parallel guesses from a trusted browser get no more tries than one at a time", async () => {
    await owner.activateGenerator();
    const replies = await Promise.all(Array.from({ length: 20 }, () => owner.evaluate()));
    expect(replies.filter((r) => r.status === 200).length).toBeLessThanOrEqual(STRICT_ATTEMPTS);
    expect((await owner.evaluate()).body.error).toBe("GENERATOR_LOCKED");
  });

  it("knowing the sign-in journey earns no extra guesses at the generator journey", async () => {
    await owner.activateGenerator();
    let checked = 0;
    for (let i = 0; i < 12; i += 1) {
      const fresh = new Browser(backend);
      expect((await fresh.signIn()).status).toBe(200);
      if ((await fresh.evaluate()).status === 200) checked += 1;
    }
    expect(checked).toBe(STRICT_ATTEMPTS);
  });

  it("a trust cookie works only for the account and the purpose it was issued for", async () => {
    await owner.activateGenerator();
    const bob = new Browser(backend, BOB);
    expect((await bob.enroll()).status).toBe(201);
    await grief(() => stranger.signIn(1), 1);
    await grief(() => stranger.generate("ee".repeat(32)), 1);

    const [signInName, generatorName] = owner.devices().map(([name]) => name) as [string, string];
    const forged = new Browser(backend);
    forged.jar.set(signInName, bob.devices()[0]![1]);
    forged.jar.set(generatorName, owner.jar.get(signInName)!);
    expect((await forged.signIn()).body.error).toBe("ACCOUNT_LOCKED");
    expect((await forged.generate()).body.error).toBe("GENERATOR_LOCKED");
    forged.jar.set(signInName, "not-a-token");
    expect((await forged.signIn()).body.error).toBe("ACCOUNT_LOCKED");
  });

  it("changing the sign-in journey keeps this browser and forgets the others", async () => {
    const laptop = new Browser(backend);
    expect((await laptop.signIn()).status).toBe(200);
    const rotated = await owner.call("/api/account/rotate", "POST", { currentSequence: journey(), newSequence: journey(3) });
    expect(rotated.status).toBe(200);
    await grief(() => stranger.signIn(1), 1);
    expect((await laptop.signIn(3)).body.error).toBe("ACCOUNT_LOCKED");
    expect((await owner.signIn(3)).status).toBe(200);
  });

  it("setting up a new generator forgets browsers trusted for the old one", async () => {
    await owner.activateGenerator();
    const laptop = new Browser(backend);
    expect((await laptop.generate()).status).toBe(200);
    await owner.call("/api/generator/disable", "POST", {});
    await owner.activateGenerator();
    await grief(() => stranger.generate("ee".repeat(32)), 1);
    expect((await laptop.generate()).body.error).toBe("GENERATOR_LOCKED");
    expect((await owner.generate()).status).toBe(200);
  });

  it("trust runs out after 180 days without use, and each use renews it", async () => {
    nowMs += 170 * DAY;
    expect((await owner.signIn()).status).toBe(200);
    nowMs += 170 * DAY;
    await grief(() => stranger.signIn(1), 1);
    expect((await owner.signIn()).status).toBe(200);
    nowMs += 181 * DAY;
    await grief(() => stranger.signIn(1), 1);
    expect((await owner.signIn()).body.error).toBe("ACCOUNT_LOCKED");
  });

  it("remembers at most 20 browsers, dropping the one unused for longest", async () => {
    const others = Array.from({ length: 20 }, () => new Browser(backend));
    for (const other of others) {
      nowMs += 1000;
      expect((await other.signIn()).status).toBe(200);
    }
    await grief(() => stranger.signIn(1), 1);
    expect((await others[0]!.signIn()).status).toBe(200);
    expect((await owner.signIn()).body.error).toBe("ACCOUNT_LOCKED");
  });

  it("sets the cookie only after proof, hidden from scripts and other sites", async () => {
    const failed = await stranger.signIn(1);
    expect(failed.setCookie.some((c) => DEVICE.test(c))).toBe(false);
    const line = (await stranger.signIn()).setCookie.find((c) => DEVICE.test(c))!;
    expect(line).toContain("HttpOnly");
    expect(line).toContain("SameSite=Strict");
    expect(line).toContain(`Max-Age=${180 * 86_400}`);
    expect(line.startsWith("__Host-")).toBe(backend.secure);
    expect(line.includes("Secure")).toBe(backend.secure);
  });
});
