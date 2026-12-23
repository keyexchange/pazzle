import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { createWorkerHandler } from "../../deploy/cloudflare/workerCore.js";
import { base32Decode, generateTotpForStep } from "../../server/totp.ts";
import { PazzleWasmEngine, hexToBytes } from "../../src/wasm/loader.ts";

/** Minimal async D1-compatible adapter over Node's in-memory SQLite for Worker parity tests. */
function makeD1(sqlite: DatabaseSync) {
  // Yield a timer turn before each query so Promise.all interleaves like real network-backed D1.
  const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 1));
  function prepare(sql: string) {
    let bound: unknown[] = [];
    const stmt = {
      bind(...args: unknown[]) {
        bound = args;
        return stmt;
      },
      async first() {
        await tick();
        return sqlite.prepare(sql).get(...(bound as never[])) ?? null;
      },
      async all() {
        await tick();
        return { results: sqlite.prepare(sql).all(...(bound as never[])) };
      },
      async run() {
        await tick();
        const info = sqlite.prepare(sql).run(...(bound as never[]));
        return { success: true, meta: { changes: info.changes } };
      },
    };
    return stmt;
  }
  return {
    prepare,
    async batch(stmts: Array<{ run(): Promise<unknown> }>) {
      const out = [];
      for (const s of stmts) out.push(await s.run());
      return out;
    },
  };
}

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

describe("Cloudflare Pages Worker (workerCore.js)", () => {
  it("handles redirects, headers, 503 unconfigured, auth lifecycle, and generator + TOTP on D1 + real WASM", async () => {
    const wasmBytes = fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm"));
    const mod = new WebAssembly.Module(wasmBytes);
    const inst = new WebAssembly.Instance(mod, {});
    const wasm = PazzleWasmEngine.fromModule(mod);
    let nowMs = 1_700_000_000_000;
    const handle = createWorkerHandler(inst.exports, { now: () => nowMs });

    const sqlite = new DatabaseSync(":memory:");
    const migrations = path.resolve("deploy/cloudflare/migrations");
    for (const file of fs.readdirSync(migrations).sort()) sqlite.exec(fs.readFileSync(path.join(migrations, file), "utf8"));
    const env = {
      DB: makeD1(sqlite),
      PAZZLE_PEPPER_KEY: crypto.randomBytes(32).toString("hex"),
      PAZZLE_ENC_KEY: crypto.randomBytes(32).toString("hex"),
      PAZZLE_ISSUER: "Pazzle",
      CANONICAL_HOST: "pazzle.org",
      ASSETS: {
        async fetch(req: Request) {
          const u = new URL(req.url);
          if (u.pathname === "/index.html" || u.pathname === "/") {
            return new Response("<!doctype html><div id='pazzle-root'></div>", { status: 200, headers: { "Content-Type": "text/html" } });
          }
          return new Response("Not Found", { status: 404 });
        },
      },
    };
    const ctx = { waitUntil: (_p: Promise<unknown>) => {} };

    // www -> apex 308 redirect (with HSTS)
    const rWww = await handle(new Request("https://www.pazzle.org/docs/?a=1"), env, ctx);
    expect(rWww.status).toBe(308);
    expect(rWww.headers.get("location")).toBe("https://pazzle.org/docs/?a=1");
    expect(rWww.headers.get("strict-transport-security")).toContain("max-age=31536000");

    // /docs -> /docs/ 308 redirect
    const rDocs = await handle(new Request("https://pazzle.org/docs"), env, ctx);
    expect(rDocs.status).toBe(308);
    expect(rDocs.headers.get("location")).toBe("/docs/");

    // Static asset + SPA fallback + HSTS + CSP
    const rSpa = await handle(new Request("https://pazzle.org/some-route"), env, ctx);
    expect(rSpa.status).toBe(200);
    expect(rSpa.headers.get("strict-transport-security")).toContain("max-age=31536000");
    expect(rSpa.headers.get("content-security-policy")).toContain("wasm-unsafe-eval");

    // Missing secrets -> 503
    const rBadEnv = await handle(new Request("https://pazzle.org/api/health"), { ...env, PAZZLE_ENC_KEY: "short" }, ctx);
    expect(rBadEnv.status).toBe(503);

    // Health
    const rHealth = await handle(new Request("https://pazzle.org/api/health"), env, ctx);
    expect(rHealth.status).toBe(200);
    expect(await rHealth.json()).toMatchObject({
      status: "ok",
      version: "2.2.0",
      wasmCoreVersion: "2.2.0",
      generator: true,
      runtime: "cloudflare-pages-d1",
      signInKdf: "pbkdf2-sha256-100000",
    });

    // Helper with cookie jar + CSRF
    const jar = new Map<string, string>();
    let csrf = "";
    async function call(p: string, method = "GET", body?: unknown) {
      const headers = new Headers({ Origin: "https://pazzle.org" });
      if (body !== undefined) headers.set("Content-Type", "application/json");
      if (csrf && method !== "GET") headers.set("X-CSRF-Token", csrf);
      if (jar.size > 0) headers.set("Cookie", Array.from(jar.entries()).map(([k, v]) => `${k}=${v}`).join("; "));
      const resp = await handle(new Request(`https://pazzle.org${p}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined }), env, ctx);
      for (const sc of resp.headers.getSetCookie()) {
        const [pair] = sc.split(";");
        if (!pair) continue;
        const i = pair.indexOf("=");
        const k = pair.slice(0, i).trim();
        const v = pair.slice(i + 1).trim();
        if (sc.includes("Max-Age=0")) jar.delete(k);
        else jar.set(k, v);
      }
      const data = await resp.json();
      if (data.csrfToken) csrf = data.csrfToken;
      return { status: resp.status, data };
    }

    expect((await call("/api/csrf")).status).toBe(200);
    expect(jar.has("__Host-pazzle_csrf")).toBe(true);
    expect((await call("/api/policies")).data.policies).toHaveLength(3);

    // Cross-origin CSRF rejected
    const rCross = await handle(new Request("https://pazzle.org/api/enroll", { method: "POST", headers: { Origin: "https://evil.example", "X-CSRF-Token": csrf } }), env, ctx);
    expect(rCross.status).toBe(403);

    // Enroll -> session -> logout -> challenge -> verify
    const enrolled = await call("/api/enroll", "POST", { tenantId: "acme", username: "alice", displayName: "Alice", lockoutProfile: "interactive", sequence: JOURNEY });
    expect(enrolled.status).toBe(201);
    expect(jar.has("__Host-pazzle_session")).toBe(true);
    expect((await call("/api/session")).data.authenticated).toBe(true);
    expect((await call("/api/logout", "POST", {})).status).toBe(200);

    const ch = await call("/api/challenge", "POST", { tenantId: "acme", username: "alice" });
    // Concurrent challenge replay must yield exactly one 200 and one 401 (atomic consume)
    const [v1, v2] = await Promise.all([
      call("/api/verify", "POST", { tenantId: "acme", username: "alice", challengeNonce: ch.data.challengeNonce, sequence: JOURNEY }),
      call("/api/verify", "POST", { tenantId: "acme", username: "alice", challengeNonce: ch.data.challengeNonce, sequence: JOURNEY }),
    ]);
    expect([v1.status, v2.status].sort()).toEqual([200, 401]);
    expect(v1.data.authenticated || v2.data.authenticated).toBe(true);

    // Oversized JSON body rejected with 413
    const bigRes = await call("/api/analyze", "POST", { pad: "x".repeat(70_000) });
    expect(bigRes.status).toBe(413);

    // Generator setup with TOTP -> evaluate -> confirm -> active -> recovery code -> export -> disable -> delete account
    const setup = await call("/api/generator/setup", "POST", { enableTotp: true });
    expect(setup.status).toBe(200);
    const evRes = wasm.evaluateSequence({ ...JOURNEY, tenantId: "acme", username: "alice" });
    if (!evRes.ok) throw new Error("eval failed");
    const input = hexToBytes(evRes.canonicalHex);
    const blind = wasm.oprfBlind(input, new Uint8Array(64).fill(3));

    const sec = base32Decode(setup.data.totpSecretBase32);
    const code = generateTotpForStep(sec, Math.floor(nowMs / 1000 / 30), 6);
    // Concurrent identical TOTP codes must yield exactly one 200 and one 401 (atomic step advance)
    const [eA, eB] = await Promise.all([
      call("/api/generator/evaluate", "POST", { tenantId: "acme", username: "alice", blindedElementHex: blind.blindedHex, totpCode: code }),
      call("/api/generator/evaluate", "POST", { tenantId: "acme", username: "alice", blindedElementHex: blind.blindedHex, totpCode: code }),
    ]);
    expect([eA.status, eB.status].sort()).toEqual([200, 401]);
    const eval1 = eA.status === 200 ? eA : eB;
    const oprfOut = wasm.oprfFinalize(input, blind.stateHex, eval1.data.evaluatedElementHex);
    const root = wasm.argon2idRoot(oprfOut, eval1.data.userSeedHex, { memoryKiB: 64, passes: 1, parallelism: 1 });
    const derived = wasm.deriveSiteOutput(root, "github.com", 1, 0);

    // Concurrent identical confirm attempts must yield exactly one 200 and one 401
    const [cA, cB] = await Promise.all([
      call("/api/generator/confirm", "POST", { tenantId: "acme", username: "alice", attemptId: eval1.data.attemptId, verifierHex: derived.verifierHex }),
      call("/api/generator/confirm", "POST", { tenantId: "acme", username: "alice", attemptId: eval1.data.attemptId, verifierHex: derived.verifierHex }),
    ]);
    expect([cA.status, cB.status].sort()).toEqual([200, 401]);
    expect((cA.status === 200 ? cA : cB).data).toEqual({ confirmed: true, activated: true });
    // Replay rejected
    expect((await call("/api/generator/evaluate", "POST", { tenantId: "acme", username: "alice", blindedElementHex: blind.blindedHex, totpCode: code })).status).toBe(401);
    // Concurrent identical recovery code must yield exactly one 200 and one 401
    nowMs += 30_000;
    const [rA, rB] = await Promise.all([
      call("/api/generator/evaluate", "POST", { tenantId: "acme", username: "alice", blindedElementHex: blind.blindedHex, totpCode: setup.data.recoveryCodes[0] }),
      call("/api/generator/evaluate", "POST", { tenantId: "acme", username: "alice", blindedElementHex: blind.blindedHex, totpCode: setup.data.recoveryCodes[0] }),
    ]);
    expect([rA.status, rB.status].sort()).toEqual([200, 401]);
    expect((await call("/api/generator/status")).data.recoveryCodesRemaining).toBe(7);
    expect((await call("/api/generator/export")).data.schema).toBe("pazzle-generator-export-v1");
    expect((await call("/api/generator/disable", "POST", {})).status).toBe(200);
    expect((await call("/api/account", "DELETE")).status).toBe(200);
    expect((await call("/api/health")).data.accountsEnrolled).toBe(0);
    sqlite.close();
  });
});
