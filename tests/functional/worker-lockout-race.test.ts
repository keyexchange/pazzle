import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { createWorkerHandler } from "../../deploy/cloudflare/workerCore.js";
import { base32Decode, generateTotpForStep } from "../../server/totp.ts";
import { PazzleWasmEngine, hexToBytes } from "../../src/wasm/loader.ts";

/** "strict" allows 2 grace failures; the 3rd is still checked and then locks. */
const STRICT_ATTEMPTS = 3;
const STRICT_QUIET_MS = 172_800_000;
const BURST = 40;
const ID = { tenantId: "acme", username: "alice" };
const CSRF = "c".repeat(64);

const module = new WebAssembly.Module(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
const wasm = PazzleWasmEngine.fromModule(module);
const migrations = path.resolve("deploy/cloudflare/migrations");
const schema = fs.readdirSync(migrations).sort().map((file) => fs.readFileSync(path.join(migrations, file), "utf8")).join("\n");

function journey(offset: number) {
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

const times = <T>(count: number, make: (index: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));

/** A Worker on in-memory SQLite. Every query yields first, so parallel requests interleave as they do on D1. */
async function startWorker() {
  const clock = { ms: 1_700_000_000_000 };
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(schema);
  const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 1));
  const prepare = (sql: string) => {
    let bound: never[] = [];
    const stmt = {
      bind(...args: unknown[]) {
        bound = args as never[];
        return stmt;
      },
      async first() {
        await tick();
        return sqlite.prepare(sql).get(...bound) ?? null;
      },
      async all() {
        await tick();
        return { results: sqlite.prepare(sql).all(...bound) };
      },
      async run() {
        await tick();
        return { meta: { changes: sqlite.prepare(sql).run(...bound).changes } };
      },
    };
    return stmt;
  };
  const env = {
    DB: {
      prepare,
      async batch(stmts: Array<{ run(): Promise<unknown> }>) {
        for (const s of stmts) await s.run();
      },
    },
    PAZZLE_PEPPER_KEY: crypto.randomBytes(32).toString("hex"),
    PAZZLE_ENC_KEY: crypto.randomBytes(32).toString("hex"),
  };
  const handle = createWorkerHandler(new WebAssembly.Instance(module, {}).exports, { now: () => clock.ms });

  let requests = 0;
  /** Each request comes from its own address, so only the account lockout can stop it. */
  async function post(route: string, body: unknown, session = "") {
    requests += 1;
    const resp = await handle(
      new Request(`https://pazzle.org${route}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": CSRF,
          "CF-Connecting-IP": `10.0.${requests >> 8}.${requests & 255}`,
          Cookie: `__Host-pazzle_csrf=${CSRF}; __Host-pazzle_session=${session}`,
        },
        body: JSON.stringify(body),
      }),
      env,
    );
    const cookies = resp.headers.getSetCookie().join(";");
    return { status: resp.status, data: await resp.json(), session: /pazzle_session=([0-9a-f]+)/.exec(cookies)?.[1] ?? "" };
  }

  const enrolled = await post("/api/enroll", { ...ID, lockoutProfile: "strict", sequence: journey(0) });
  expect(enrolled.status).toBe(201);
  const session = enrolled.session;

  function blind(offset: number) {
    const res = wasm.evaluateSequence({ ...journey(offset), ...ID });
    if (!res.ok) throw new Error("journey did not evaluate");
    const input = hexToBytes(res.canonicalHex);
    return { input, ...wasm.oprfBlind(input, crypto.randomBytes(64)) };
  }
  const evaluate = (offset: number, totpCode?: string, as = "") =>
    post("/api/generator/evaluate", { ...ID, blindedElementHex: blind(offset).blindedHex, totpCode }, as);

  async function generate(offset: number, totpCode?: string) {
    const b = blind(offset);
    const ev = await post("/api/generator/evaluate", { ...ID, blindedElementHex: b.blindedHex, totpCode }, session);
    expect(ev.status).toBe(200);
    const oprf = wasm.oprfFinalize(b.input, b.stateHex, ev.data.evaluatedElementHex);
    const root = wasm.argon2idRoot(oprf, ev.data.userSeedHex, { memoryKiB: 64, passes: 1, parallelism: 1 });
    const { verifierHex } = wasm.deriveSiteOutput(root, "github.com", 1, 0);
    return post("/api/generator/confirm", { ...ID, attemptId: ev.data.attemptId, verifierHex }, session);
  }

  /** Challenges are written directly, because asking for one can itself reset the lockout. */
  function challenge(): string {
    const nonce = crypto.randomBytes(32).toString("hex");
    sqlite
      .prepare("INSERT INTO challenges (nonce_hex, tenant_id, username, expires_at_ms, consumed, created_at_ms) VALUES (?, ?, ?, ?, 0, ?)")
      .run(nonce, ID.tenantId, ID.username, clock.ms + 60_000, clock.ms);
    return nonce;
  }
  const signIn = (offset: number) => post("/api/verify", { ...ID, challengeNonce: challenge(), sequence: journey(offset) });

  const failures = (table: "accounts" | "generator_configs") =>
    Number((sqlite.prepare(`SELECT failed_attempts AS n FROM ${table}`).get() as { n: number }).n);
  const audits = (...types: string[]) =>
    (sqlite.prepare("SELECT event_type AS t FROM audit_events").all() as Array<{ t: string }>).filter((r) => types.includes(r.t)).length;

  return { clock, session, post, evaluate, generate, signIn, failures, audits };
}

describe("Worker lockout under parallel requests", () => {
  it("gives a parallel burst no more generator evaluations than one-at-a-time guessing", async () => {
    const w = await startWorker();
    await w.post("/api/generator/setup", { enableTotp: false }, w.session);
    expect((await w.generate(3)).data.activated).toBe(true);

    const burst = await Promise.all(times(BURST, (i) => w.evaluate(4 + (i % 20))));
    expect(burst.filter((r) => r.status === 200)).toHaveLength(STRICT_ATTEMPTS);
    expect(w.failures("generator_configs")).toBe(STRICT_ATTEMPTS);

    const again = await Promise.all(times(BURST, (i) => w.evaluate(4 + (i % 20))));
    expect(again.every((r) => r.data.error === "GENERATOR_LOCKED")).toBe(true);
  });

  it("checks no more authenticator codes in a parallel burst than one at a time", async () => {
    const w = await startWorker();
    const setup = await w.post("/api/generator/setup", { enableTotp: true }, w.session);
    const code = generateTotpForStep(base32Decode(setup.data.totpSecretBase32), Math.floor(w.clock.ms / 30_000));
    expect((await w.generate(3, code)).data.activated).toBe(true);

    // Letters can never be a valid code, so the test cannot pass or fail by a lucky guess.
    const burst = await Promise.all(times(BURST, (i) => w.evaluate(3, `wrong${i}`)));
    expect(burst.some((r) => r.status === 200)).toBe(false);
    expect(w.audits("GENERATOR_FAIL", "GENERATOR_LOCKOUT")).toBe(STRICT_ATTEMPTS);
  });

  it("checks no more sign-in journeys in a parallel burst than one at a time", async () => {
    const w = await startWorker();
    const burst = await Promise.all(times(BURST, (i) => w.signIn(1 + (i % 20))));
    expect(burst.some((r) => r.status === 200)).toBe(false);
    expect(w.audits("AUTH_FAIL", "LOCKOUT_TRIGGERED")).toBe(STRICT_ATTEMPTS);
  });

  it("keeps counting when a burst arrives just as the quiet window resets the counters", async () => {
    const w = await startWorker();
    await w.post("/api/generator/setup", { enableTotp: false }, w.session);
    await w.generate(3);
    await w.evaluate(4);
    await w.signIn(1);
    w.clock.ms += STRICT_QUIET_MS;

    const [guesses] = await Promise.all([
      Promise.all(times(BURST, (i) => w.evaluate(4 + (i % 20)))),
      Promise.all(times(BURST, (i) => w.signIn(1 + (i % 20)))),
      Promise.all(times(BURST, () => w.post("/api/challenge", ID))),
    ]);
    expect(guesses.filter((r) => r.status === 200)).toHaveLength(STRICT_ATTEMPTS);
    expect(w.failures("accounts")).toBe(STRICT_ATTEMPTS);
    // One failure before the quiet window, then one burst.
    expect(w.audits("AUTH_FAIL", "LOCKOUT_TRIGGERED")).toBe(1 + STRICT_ATTEMPTS);
  });

  it("still lets the owner in after mistakes and clears the counters", async () => {
    const w = await startWorker();
    await w.signIn(1);
    await w.signIn(2);
    expect((await w.signIn(0)).status).toBe(200);
    expect(w.failures("accounts")).toBe(0);

    const setup = await w.post("/api/generator/setup", { enableTotp: true }, w.session);
    const secret = base32Decode(setup.data.totpSecretBase32);
    // During setup a correct code is not a failed attempt, even before the journey is confirmed.
    const step = Math.floor(w.clock.ms / 30_000);
    expect((await w.evaluate(3, generateTotpForStep(secret, step), w.session)).status).toBe(200);
    expect(w.failures("generator_configs")).toBe(0);

    expect((await w.generate(3, generateTotpForStep(secret, step + 1))).data.activated).toBe(true);
    w.clock.ms += 60_000;
    expect((await w.evaluate(3, "000")).data.error).toBe("TOTP_INVALID");
    const next = generateTotpForStep(secret, Math.floor(w.clock.ms / 30_000));
    expect((await w.generate(3, next)).data).toEqual({ confirmed: true, activated: false });
    expect(w.failures("generator_configs")).toBe(0);
  });
});
