import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { isIP } from "node:net";
import path from "node:path";
import { APP_VERSION } from "../src/core/version.ts";
import type { PazzleWasmEngine } from "../src/wasm/loader.ts";
import {
  PazzleAuthService,
  ServiceError,
  normalizeTenant,
  normalizeUsername,
  validateProfileId,
  validateSequencePayload,
} from "./authService.ts";
import { randomHex, timingSafeStringEqual } from "./crypto.ts";
import { DEVICE_TTL_MS, type DeviceCookie, type DeviceTokens } from "./trustedDevices.ts";
import type { PazzleStore } from "./db.ts";
import type { PazzleGeneratorService } from "./generatorService.ts";
import { LOCKOUT_PROFILES } from "./types.ts";

const MAX_BODY_BYTES = 64 * 1024;
const ALLOWED_METHODS = new Set(["GET", "POST", "DELETE", "HEAD"]);

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

export interface AppOptions {
  auth: PazzleAuthService;
  store: PazzleStore;
  wasm: PazzleWasmEngine;
  generator?: PazzleGeneratorService;
  staticDir?: string;
  docsDir?: string;
  secureCookies?: boolean;
  rateLimitMaxPerMinute?: number;
  /** How many reverse proxies sit in front of the server and append to X-Forwarded-For. 0 ignores the header. */
  proxyHops?: number;
  now?: () => number;
  /** Optional mount prefix such as "/pazzle". When set, the app is served only under that prefix. */
  basePath?: string;
}

const BASE_PATH_PATTERN = /^\/[a-z0-9][a-z0-9_-]{0,62}$/;

/** Normalize a mount prefix ("pazzle", "/pazzle/" -> "/pazzle"); empty means root. Throws on anything unsafe. */
export function normalizeBasePath(raw: string | undefined): string {
  const trimmed = (raw ?? "").trim().replace(/^\/+|\/+$/g, "");
  if (trimmed === "") {
    return "";
  }
  const candidate = `/${trimmed}`;
  if (!BASE_PATH_PATTERN.test(candidate)) {
    throw new Error("Base path must be one lowercase segment of letters, digits, '-' or '_'.");
  }
  return candidate;
}

/** Read the proxy count from the environment; empty means none. Throws on anything else that is not 0 to 9. */
export function parseProxyHops(raw: string | undefined): number {
  const trimmed = (raw ?? "").trim();
  if (!/^[0-9]?$/.test(trimmed)) {
    throw new Error("Proxy hops must be a whole number from 0 to 9.");
  }
  return Number(trimmed);
}

/**
 * Address to rate limit. Each proxy appends the address it saw, so only the last `proxyHops` entries
 * of X-Forwarded-For can be trusted; anything further left was sent by the client and can be forged.
 */
export function clientAddress(req: Pick<IncomingMessage, "headers" | "socket">, proxyHops: number): string {
  const peer = req.socket?.remoteAddress ?? "127.0.0.1";
  if (proxyHops === 0) {
    return peer;
  }
  const forwarded = String(req.headers["x-forwarded-for"] ?? "").split(",").at(-proxyHops)?.trim() ?? "";
  return isIP(forwarded) ? forwarded : peer;
}

class RateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly limit: number;
  private readonly windowMs = 60_000;
  private lastSweepMs = 0;

  constructor(limit: number) {
    this.limit = limit;
  }

  allow(ip: string, nowMs: number): { ok: boolean; retryAfterSec: number } {
    const cutoff = nowMs - this.windowMs;
    if (this.lastSweepMs <= cutoff) {
      // Forget addresses that have gone quiet, so the map does not grow with every visitor.
      this.lastSweepMs = nowMs;
      for (const [key, times] of this.buckets) {
        if (times.at(-1)! <= cutoff) {
          this.buckets.delete(key);
        }
      }
    }
    const prev = (this.buckets.get(ip) ?? []).filter((ts) => ts > cutoff);
    if (prev.length >= this.limit) {
      const oldest = prev[0]!;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      this.buckets.set(ip, prev);
      return { ok: false, retryAfterSec };
    }
    prev.push(nowMs);
    this.buckets.set(ip, prev);
    return { ok: true, retryAfterSec: 0 };
  }
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) {
    return out;
  }
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) {
      continue;
    }
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      out[key] = val;
    }
  }
  return out;
}

function formatCookie(
  name: string,
  value: string,
  options: { httpOnly: boolean; secure: boolean; maxAgeSec: number; path: string },
): string {
  const parts = [`${name}=${value}`, `Path=${options.path}`, "SameSite=Strict", `Max-Age=${options.maxAgeSec}`];
  if (options.httpOnly) {
    parts.push("HttpOnly");
  }
  if (options.secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let receivedBytes = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk) : (chunk as Buffer);
    receivedBytes += buf.length;
    if (receivedBytes > MAX_BODY_BYTES) {
      throw new ServiceError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 64 KB limit.");
    }
    chunks.push(buf);
  }
  if (receivedBytes === 0) {
    return {};
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new ServiceError(400, "INVALID_JSON", "Request body must be a JSON object.");
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof ServiceError) {
      throw err;
    }
    throw new ServiceError(400, "INVALID_JSON", "Malformed JSON request body.");
  }
}

export function createRequestHandler(options: AppOptions) {
  const now = options.now ?? (() => Date.now());
  const secureCookies = options.secureCookies ?? false;
  const limiter = new RateLimiter(options.rateLimitMaxPerMinute ?? 120);
  const proxyHops = options.proxyHops ?? 0;
  const basePath = normalizeBasePath(options.basePath);
  // __Host- cookies must use Path=/, so a mounted app uses __Secure- scoped to its own prefix.
  const cookiePath = basePath ? `${basePath}/` : "/";
  const securePrefix = basePath ? "__Secure-" : "__Host-";
  const sessionCookieName = secureCookies ? `${securePrefix}pazzle_session` : "pazzle_session";
  const csrfCookieName = secureCookies ? `${securePrefix}pazzle_csrf` : "pazzle_csrf";
  const deviceCookiePrefix = secureCookies ? `${securePrefix}pazzle_device_` : "pazzle_device_";
  const cookie = (
    name: string,
    value: string,
    opts: { httpOnly: boolean; secure: boolean; maxAgeSec: number },
  ): string => formatCookie(name, value, { ...opts, path: cookiePath });

  function deviceTokens(cookies: Record<string, string>): DeviceTokens {
    return Object.fromEntries(
      Object.entries(cookies)
        .filter(([name]) => name.startsWith(deviceCookiePrefix))
        .map(([name, token]) => [name.slice(deviceCookiePrefix.length), token]),
    );
  }

  const deviceCookie = (device: DeviceCookie): string =>
    cookie(`${deviceCookiePrefix}${device.id}`, device.token, { httpOnly: true, secure: secureCookies, maxAgeSec: DEVICE_TTL_MS / 1000 });

  function setSecurityHeaders(res: ServerResponse, isApi: boolean): void {
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
    if (isApi) {
      res.setHeader("Cache-Control", "no-store");
    }
  }

  function sendJson(res: ServerResponse, status: number, body: unknown, cookies?: string[]): void {
    setSecurityHeaders(res, true);
    if (cookies && cookies.length > 0) {
      res.setHeader("Set-Cookie", cookies);
    }
    const json = JSON.stringify(body);
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(json);
  }

  function verifyCsrf(req: IncomingMessage, cookies: Record<string, string>): void {
    const cookieToken = cookies[csrfCookieName];
    const headerVal = req.headers["x-csrf-token"];
    const headerToken = Array.isArray(headerVal) ? headerVal[0] : headerVal;
    if (
      !cookieToken ||
      !headerToken ||
      cookieToken.length < 32 ||
      !timingSafeStringEqual(cookieToken, headerToken)
    ) {
      throw new ServiceError(403, "CSRF_INVALID", "Missing or invalid CSRF protection token.");
    }
  }

  function serveStaticFile(
    res: ServerResponse,
    rootDir: string,
    relativePath: string,
    headOnly: boolean,
  ): boolean {
    const base = path.resolve(rootDir);
    let decoded = relativePath;
    try {
      decoded = decodeURIComponent(relativePath);
    } catch {
      return false;
    }
    const cleaned = decoded.replace(/^\/+/, "");
    const target = path.resolve(base, cleaned || "index.html");
    if (target !== base && !target.startsWith(base + path.sep)) {
      return false;
    }
    let finalPath = target;
    if (fs.existsSync(finalPath) && fs.statSync(finalPath).isDirectory()) {
      finalPath = path.join(finalPath, "index.html");
    }
    if (!fs.existsSync(finalPath) || !fs.statSync(finalPath).isFile()) {
      return false;
    }
    const ext = path.extname(finalPath).toLowerCase();
    const mime = MIME_TYPES[ext] ?? "application/octet-stream";
    setSecurityHeaders(res, false);
    res.statusCode = 200;
    res.setHeader("Content-Type", mime);
    if (headOnly) {
      res.end();
      return true;
    }
    res.end(fs.readFileSync(finalPath));
    return true;
  }

  return async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const method = (req.method ?? "GET").toUpperCase();
    if (!ALLOWED_METHODS.has(method)) {
      sendJson(res, 405, { error: "METHOD_NOT_ALLOWED", message: "HTTP method not permitted." });
      return;
    }

    const target = req.url ?? "/";
    // Some request paths, such as "//", are not valid URLs. An error thrown here would stop the server.
    if (!URL.canParse(target, "http://127.0.0.1")) {
      sendJson(res, 400, { error: "INVALID_URL", message: "Request path is not valid." });
      return;
    }
    const url = new URL(target, "http://127.0.0.1");
    let pathname = url.pathname;
    if (basePath) {
      if (pathname === basePath) {
        // Relative URLs in the app need the trailing slash.
        setSecurityHeaders(res, false);
        res.statusCode = 308;
        res.setHeader("Location", `${basePath}/${url.search}`);
        res.end();
        return;
      }
      if (!pathname.startsWith(`${basePath}/`)) {
        sendJson(res, 404, { error: "NOT_FOUND", message: "Resource not found." });
        return;
      }
      pathname = pathname.slice(basePath.length);
    }
    const isApi = pathname.startsWith("/api/");

    if (isApi) {
      const rate = limiter.allow(clientAddress(req, proxyHops), now());
      if (!rate.ok) {
        res.setHeader("Retry-After", String(rate.retryAfterSec));
        sendJson(res, 429, {
          error: "RATE_LIMITED",
          message: "Too many API requests. Wait briefly and retry.",
          retryAfterSec: rate.retryAfterSec,
        });
        return;
      }
    }

    try {
      if (pathname === "/api/health" && method === "GET") {
        sendJson(res, 200, {
          status: "ok",
          version: APP_VERSION,
          wasmCoreVersion: options.wasm.versionString(),
          statesPerMove: options.wasm.statesPerMove(),
          palaceStatesPerMove: options.wasm.statesPerMove(2),
          protocols: [1, 2],
          generator: Boolean(options.generator),
          accountsEnrolled: options.store.countAccounts(),
        });
        return;
      }

      if (pathname === "/api/csrf" && method === "GET") {
        const token = randomHex(32);
        sendJson(
          res,
          200,
          { csrfToken: token },
          [cookie(csrfCookieName, token, { httpOnly: false, secure: secureCookies, maxAgeSec: 3600 })],
        );
        return;
      }

      if (pathname === "/api/policies" && method === "GET") {
        sendJson(res, 200, {
          policies: Object.values(LOCKOUT_PROFILES),
        });
        return;
      }

      const cookies = parseCookies(req.headers.cookie);

      if (pathname === "/api/analyze" && method === "POST") {
        verifyCsrf(req, cookies);
        const body = await readJsonBody(req);
        const tenantId = normalizeTenant(body.tenantId ?? "default-org");
        const username = normalizeUsername(body.username ?? "preview-user");
        const profileId = validateProfileId(body.lockoutProfile);
        const sequence = validateSequencePayload(body.sequence);
        const result = options.auth.analyze({ tenantId, username, sequence, profileId });
        sendJson(res, 200, result);
        return;
      }

      if (pathname === "/api/enroll" && method === "POST") {
        verifyCsrf(req, cookies);
        const body = await readJsonBody(req);
        const tenantId = normalizeTenant(body.tenantId ?? "default-org");
        const username = normalizeUsername(body.username);
        const displayName = typeof body.displayName === "string" ? body.displayName : undefined;
        const profileId = validateProfileId(body.lockoutProfile);
        const sequence = validateSequencePayload(body.sequence);

        const enrolled = options.auth.enroll({
          tenantId,
          username,
          displayName,
          sequence,
          profileId,
        });
        sendJson(
          res,
          201,
          {
            account: enrolled.account,
            evaluation: enrolled.evaluation,
            csrfToken: enrolled.csrfToken,
          },
          [
            cookie(sessionCookieName, enrolled.sessionToken, {
              httpOnly: true,
              secure: secureCookies,
              maxAgeSec: 1800,
            }),
            cookie(csrfCookieName, enrolled.csrfToken, {
              httpOnly: false,
              secure: secureCookies,
              maxAgeSec: 1800,
            }),
            deviceCookie(enrolled.device),
          ],
        );
        return;
      }

      if (pathname === "/api/challenge" && method === "POST") {
        verifyCsrf(req, cookies);
        const body = await readJsonBody(req);
        const tenantId = normalizeTenant(body.tenantId ?? "default-org");
        const username = normalizeUsername(body.username);
        const challenge = options.auth.issueChallenge({ tenantId, username, deviceTokens: deviceTokens(cookies) });
        sendJson(res, 200, challenge);
        return;
      }

      if (pathname === "/api/verify" && method === "POST") {
        verifyCsrf(req, cookies);
        const body = await readJsonBody(req);
        const tenantId = normalizeTenant(body.tenantId ?? "default-org");
        const username = normalizeUsername(body.username);
        const challengeNonce = typeof body.challengeNonce === "string" ? body.challengeNonce : "";
        const sequence = validateSequencePayload(body.sequence);

        const verified = options.auth.verify({
          tenantId,
          username,
          challengeNonce,
          sequence,
          deviceTokens: deviceTokens(cookies),
        });
        sendJson(
          res,
          200,
          {
            authenticated: true,
            account: verified.account,
            csrfToken: verified.csrfToken,
          },
          [
            cookie(sessionCookieName, verified.sessionToken, {
              httpOnly: true,
              secure: secureCookies,
              maxAgeSec: 1800,
            }),
            cookie(csrfCookieName, verified.csrfToken, {
              httpOnly: false,
              secure: secureCookies,
              maxAgeSec: 1800,
            }),
            deviceCookie(verified.device),
          ],
        );
        return;
      }

      if (pathname === "/api/session" && method === "GET") {
        const rawToken = cookies[sessionCookieName];
        if (!rawToken) {
          sendJson(res, 200, { authenticated: false, account: null, auditEvents: [] });
          return;
        }
        const active = options.auth.getAuthenticatedSession(rawToken);
        if (!active) {
          sendJson(res, 200, { authenticated: false, account: null, auditEvents: [] });
          return;
        }
        sendJson(res, 200, {
          authenticated: true,
          account: active.account,
          auditEvents: active.auditEvents,
        });
        return;
      }

      if (pathname === "/api/account/rotate" && method === "POST") {
        verifyCsrf(req, cookies);
        const rawToken = cookies[sessionCookieName];
        const active = rawToken ? options.auth.getAuthenticatedSession(rawToken) : null;
        if (!active) {
          throw new ServiceError(401, "UNAUTHENTICATED", "Sign in before rotating your sequence.");
        }
        const body = await readJsonBody(req);
        const currentSequence = validateSequencePayload(body.currentSequence);
        const newSequence = validateSequencePayload(body.newSequence);
        const account = options.auth.rotateSequence({
          session: active.session,
          currentSequence,
          newSequence,
          deviceTokens: deviceTokens(cookies),
        });
        sendJson(res, 200, { account });
        return;
      }

      if (pathname === "/api/account/policy" && method === "POST") {
        verifyCsrf(req, cookies);
        const rawToken = cookies[sessionCookieName];
        const active = rawToken ? options.auth.getAuthenticatedSession(rawToken) : null;
        if (!active) {
          throw new ServiceError(401, "UNAUTHENTICATED", "Sign in before changing lockout policy.");
        }
        const body = await readJsonBody(req);
        const profileId = validateProfileId(body.lockoutProfile);
        const account = options.auth.updatePolicy(active.session, profileId);
        sendJson(res, 200, { account });
        return;
      }

      if (pathname === "/api/logout" && method === "POST") {
        verifyCsrf(req, cookies);
        const rawToken = cookies[sessionCookieName];
        const active = rawToken ? options.auth.getAuthenticatedSession(rawToken) : null;
        if (active) {
          options.auth.logout(active.session);
        }
        sendJson(
          res,
          200,
          { authenticated: false },
          [
            cookie(sessionCookieName, "", {
              httpOnly: true,
              secure: secureCookies,
              maxAgeSec: 0,
            }),
          ],
        );
        return;
      }

      if (pathname === "/api/account" && method === "DELETE") {
        verifyCsrf(req, cookies);
        const rawToken = cookies[sessionCookieName];
        const active = rawToken ? options.auth.getAuthenticatedSession(rawToken) : null;
        if (!active) {
          throw new ServiceError(401, "UNAUTHENTICATED", "Sign in before deleting an account.");
        }
        options.auth.deleteAccount(active.session);
        sendJson(
          res,
          200,
          { deleted: true },
          [
            cookie(sessionCookieName, "", {
              httpOnly: true,
              secure: secureCookies,
              maxAgeSec: 0,
            }),
          ],
        );
        return;
      }

      if (options.generator && pathname.startsWith("/api/generator/")) {
        const rawToken = cookies[sessionCookieName];
        const active = rawToken ? options.auth.getAuthenticatedSession(rawToken) : null;
        if (pathname === "/api/generator/status" && method === "GET") {
          if (!active) {
            throw new ServiceError(401, "UNAUTHENTICATED", "Sign in to view generator status.");
          }
          sendJson(res, 200, options.generator.getStatus(active.session, deviceTokens(cookies)));
          return;
        }
        if (pathname === "/api/generator/export" && method === "GET") {
          if (!active) {
            throw new ServiceError(401, "UNAUTHENTICATED", "Sign in to export generator settings.");
          }
          sendJson(res, 200, options.generator.exportSettings(active.session));
          return;
        }
        if (pathname === "/api/generator/setup" && method === "POST") {
          verifyCsrf(req, cookies);
          if (!active) {
            throw new ServiceError(401, "UNAUTHENTICATED", "Sign in before setting up the password generator.");
          }
          const body = await readJsonBody(req);
          sendJson(res, 200, options.generator.setup(active.session, body.enableTotp === true));
          return;
        }
        if (pathname === "/api/generator/evaluate" && method === "POST") {
          verifyCsrf(req, cookies);
          const body = await readJsonBody(req);
          const out = options.generator.evaluate({
            tenantId: String(body.tenantId ?? ""),
            username: String(body.username ?? ""),
            blindedElementHex: String(body.blindedElementHex ?? ""),
            totpCode: typeof body.totpCode === "string" ? body.totpCode : undefined,
            deviceTokens: deviceTokens(cookies),
            activeSessionAccountId: active?.session.accountId ?? null,
          });
          sendJson(res, 200, out);
          return;
        }
        if (pathname === "/api/generator/confirm" && method === "POST") {
          verifyCsrf(req, cookies);
          const body = await readJsonBody(req);
          const { device, ...out } = options.generator.confirmAttempt({
            tenantId: String(body.tenantId ?? ""),
            username: String(body.username ?? ""),
            attemptId: String(body.attemptId ?? ""),
            verifierHex: String(body.verifierHex ?? ""),
            activeSessionAccountId: active?.session.accountId ?? null,
            deviceTokens: deviceTokens(cookies),
          });
          sendJson(res, 200, out, [deviceCookie(device)]);
          return;
        }
        if (pathname === "/api/generator/disable" && method === "POST") {
          verifyCsrf(req, cookies);
          if (!active) {
            throw new ServiceError(401, "UNAUTHENTICATED", "Sign in before turning off the generator.");
          }
          sendJson(res, 200, options.generator.disable(active.session));
          return;
        }
      }

      if (isApi) {
        sendJson(res, 404, { error: "NOT_FOUND", message: "API route not found." });
        return;
      }

      if (method === "GET" || method === "HEAD") {
        if (options.docsDir && pathname === "/docs") {
          // The docs page uses relative asset URLs, so it needs the trailing slash.
          setSecurityHeaders(res, false);
          res.statusCode = 308;
          res.setHeader("Location", `${basePath}/docs/${url.search}`);
          res.end();
          return;
        }
        if (options.docsDir && pathname.startsWith("/docs/")) {
          const sub = pathname.slice("/docs/".length);
          if (serveStaticFile(res, options.docsDir, sub, method === "HEAD")) {
            return;
          }
        }
        if (options.staticDir) {
          if (serveStaticFile(res, options.staticDir, pathname, method === "HEAD")) {
            return;
          }
          // SPA fallback for client routes (only if no file extension)
          if (!path.extname(pathname)) {
            if (serveStaticFile(res, options.staticDir, "index.html", method === "HEAD")) {
              return;
            }
          }
        }
      }

      sendJson(res, 404, { error: "NOT_FOUND", message: "Resource not found." });
    } catch (err) {
      if (err instanceof ServiceError) {
        sendJson(res, err.status, {
          error: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        });
        return;
      }
      sendJson(res, 500, { error: "INTERNAL_ERROR", message: "Unexpected server error." });
    }
  };
}
