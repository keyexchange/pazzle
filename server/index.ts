import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { APP_VERSION } from "../src/core/version.ts";
import { PazzleWasmEngine } from "../src/wasm/loader.ts";
import { createRequestHandler, normalizeBasePath, parseProxyHops } from "./app.ts";
import { PazzleAuthService } from "./authService.ts";
import { DEFAULT_ARGON2_PARAMS, resolveKeyMaterial } from "./crypto.ts";
import { PazzleStore } from "./db.ts";
import { PazzleGeneratorService } from "./generatorService.ts";

async function start(): Promise<void> {
  const rootDir = process.cwd();
  const dataDir = path.resolve(rootDir, process.env.PAZZLE_DATA_DIR ?? ".pazzle-data");
  const wasmPath = path.resolve(rootDir, "public/wasm/pazzle_core.wasm");
  const wasmBytes = fs.readFileSync(wasmPath);
  const wasm = await PazzleWasmEngine.fromBytes(wasmBytes);

  const store = new PazzleStore(path.join(dataDir, "pazzle.sqlite"));
  const pepperKey = resolveKeyMaterial("PAZZLE_PEPPER_KEY", path.join(dataDir, "pepper.key"));
  const encryptionKey = resolveKeyMaterial("PAZZLE_ENC_KEY", path.join(dataDir, "enc.key"));

  const secrets = {
    pepperKey,
    encryptionKey,
    argon2: DEFAULT_ARGON2_PARAMS,
  };
  const auth = new PazzleAuthService({ store, wasm, secrets });
  const generator = new PazzleGeneratorService({
    store,
    wasm,
    secrets,
    issuer: process.env.PAZZLE_ISSUER ?? "Pazzle",
  });

  const distDir = path.resolve(rootDir, "dist");
  const docsDir = path.resolve(rootDir, "docs/site");
  const handler = createRequestHandler({
    auth,
    store,
    wasm,
    generator,
    staticDir: fs.existsSync(distDir) ? distDir : undefined,
    docsDir: fs.existsSync(docsDir) ? docsDir : undefined,
    secureCookies: process.env.PAZZLE_SECURE_COOKIES === "1",
    basePath: normalizeBasePath(process.env.PAZZLE_BASE_PATH),
    proxyHops: parseProxyHops(process.env.PAZZLE_PROXY_HOPS),
  });

  const host = "127.0.0.1";
  const port = Number(process.env.PORT ?? "8787");
  const server = http.createServer((req, res) => {
    void handler(req, res);
  });

  server.listen(port, host, () => {
    const mount = normalizeBasePath(process.env.PAZZLE_BASE_PATH);
    console.log(`Pazzle server v${APP_VERSION} listening on http://${host}:${port}${mount}/ (WASM ${wasm.versionString()})`);
  });

  const shutdown = (): void => {
    server.close(() => {
      store.close();
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

void start();
