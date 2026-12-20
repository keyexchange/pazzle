// The app can be mounted under a subpath such as /pazzle/ as well as at the root.
// Author: Prof Ash (ash@keyexchange.org)
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRequestHandler, normalizeBasePath } from "../../server/app.ts";
import { PazzleAuthService } from "../../server/authService.ts";
import { randomHex } from "../../server/crypto.ts";
import { PazzleStore } from "../../server/db.ts";
import { PazzleApiClient } from "../../src/services/apiClient.ts";
import { PazzleWasmEngine } from "../../src/wasm/loader.ts";

describe("normalizeBasePath", () => {
  it("accepts one safe segment and rejects anything else", () => {
    expect(normalizeBasePath(undefined)).toBe("");
    expect(normalizeBasePath("")).toBe("");
    expect(normalizeBasePath("/")).toBe("");
    expect(normalizeBasePath("pazzle")).toBe("/pazzle");
    expect(normalizeBasePath("/pazzle/")).toBe("/pazzle");
    expect(normalizeBasePath(" /key_exchange-2 ")).toBe("/key_exchange-2");
    for (const bad of ["../etc", "a/b", "Pazzle", "pa zzle", "%2e%2e", "-x"]) {
      expect(() => normalizeBasePath(bad)).toThrow(/Base path/);
    }
  });
});

describe("Secure cookie names", () => {
  async function csrfCookie(basePath: string | undefined): Promise<string> {
    const wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
    const store = new PazzleStore(":memory:");
    const auth = new PazzleAuthService({
      store,
      wasm,
      secrets: {
        pepperKey: Buffer.from(randomHex(32), "hex"),
        encryptionKey: Buffer.from(randomHex(32), "hex"),
        argon2: { memory: 1024, passes: 1, parallelism: 1, tagLength: 32 },
      },
    });
    const handler = createRequestHandler({ auth, store, wasm, secureCookies: true, basePath });
    const server = http.createServer((req, res) => {
      void handler(req, res);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      const res = await fetch(`http://127.0.0.1:${port}${basePath ? `${basePath}/` : "/"}api/csrf`);
      return res.headers.getSetCookie()[0]!;
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      store.close();
    }
  }

  it("uses __Host- with Path=/ at the root and __Secure- scoped to the prefix when mounted", async () => {
    expect(await csrfCookie(undefined)).toMatch(/^__Host-pazzle_csrf=[0-9a-f]+; Path=\/; SameSite=Strict; Max-Age=3600; Secure$/);
    expect(await csrfCookie("/pazzle")).toMatch(/^__Secure-pazzle_csrf=[0-9a-f]+; Path=\/pazzle\/; SameSite=Strict; Max-Age=3600; Secure$/);
  });
});

describe("Serving under /pazzle/", () => {
  let server: http.Server;
  let origin: string;
  let store: PazzleStore;
  let tmp: string;

  beforeAll(async () => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pazzle-mount-"));
    const staticDir = path.join(tmp, "dist");
    const docsDir = path.join(tmp, "docs");
    fs.mkdirSync(path.join(staticDir, "wasm"), { recursive: true });
    fs.mkdirSync(docsDir);
    fs.writeFileSync(path.join(staticDir, "index.html"), "<!doctype html><title>app shell</title>");
    fs.writeFileSync(path.join(staticDir, "wasm", "pazzle_core.wasm"), Buffer.from([0, 97, 115, 109]));
    fs.writeFileSync(path.join(docsDir, "index.html"), "<!doctype html><title>docs shell</title>");

    const wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
    store = new PazzleStore(":memory:");
    const auth = new PazzleAuthService({
      store,
      wasm,
      secrets: {
        pepperKey: Buffer.from(randomHex(32), "hex"),
        encryptionKey: Buffer.from(randomHex(32), "hex"),
        argon2: { memory: 1024, passes: 1, parallelism: 1, tagLength: 32 },
      },
    });
    const handler = createRequestHandler({
      auth,
      store,
      wasm,
      staticDir,
      docsDir,
      basePath: "/pazzle/",
      rateLimitMaxPerMinute: 1_000,
    });
    server = http.createServer((req, res) => {
      void handler(req, res);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    store.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it("redirects the bare prefix to the trailing-slash URL and keeps the query", async () => {
    const res = await fetch(`${origin}/pazzle?x=1`, { redirect: "manual" });
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("/pazzle/?x=1");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });

  it("serves the app shell, assets, docs and API under the prefix", async () => {
    const shell = await fetch(`${origin}/pazzle/`);
    expect(shell.status).toBe(200);
    expect(await shell.text()).toContain("app shell");

    const wasmRes = await fetch(`${origin}/pazzle/wasm/pazzle_core.wasm`);
    expect(wasmRes.status).toBe(200);
    expect(wasmRes.headers.get("content-type")).toBe("application/wasm");

    const docs = await fetch(`${origin}/pazzle/docs/`);
    expect(await docs.text()).toContain("docs shell");

    const health = await fetch(`${origin}/pazzle/api/health`);
    expect(health.status).toBe(200);
    const body = (await health.json()) as { version: string; protocols: number[] };
    expect(body.version).toBe("2.1.0");
    expect(body.protocols).toEqual([1, 2]);
  });

  it("redirects /pazzle/docs to the trailing-slash form so its relative assets load", async () => {
    const res = await fetch(`${origin}/pazzle/docs?q=1`, { redirect: "manual" });
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("/pazzle/docs/?q=1");
  });

  it("scopes cookies to the prefix", async () => {
    const res = await fetch(`${origin}/pazzle/api/csrf`);
    const [csrf] = res.headers.getSetCookie();
    expect(csrf).toMatch(/^pazzle_csrf=[0-9a-f]+; Path=\/pazzle\/; SameSite=Strict/);
  });

  it("does not answer outside the prefix", async () => {
    for (const p of ["/", "/api/health", "/pazzlex/api/health", "/docs/"]) {
      const res = await fetch(`${origin}${p}`);
      expect(res.status).toBe(404);
      expect(((await res.json()) as { error: string }).error).toBe("NOT_FOUND");
    }
  });

  it("lets the browser client resolve its relative API calls against the mounted page", async () => {
    const seen: string[] = [];
    const pageUrl = `${origin}/pazzle/`;
    const pageFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const resolved = new URL(String(input), pageUrl).toString();
      seen.push(resolved);
      return fetch(resolved, init);
    }) as typeof fetch;
    const client = new PazzleApiClient({ fetchImpl: pageFetch });
    const health = await client.health();
    expect(health.palaceStatesPerMove).toBe(110_592);
    expect(seen).toEqual([`${origin}/pazzle/api/health`]);
  });
});
