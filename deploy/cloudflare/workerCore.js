/**
 * Pazzle 2.2.0 Cloudflare Pages Worker core (D1 + WebCrypto + pazzle_core.wasm).
 * Author: Prof Ash (ash@keyexchange.org)
 *
 * Sign-in account verifiers use WebCrypto PBKDF2-SHA256 (100,000 iterations, the
 * Cloudflare Workers WebCrypto maximum) with a server HMAC-SHA256 pepper, keeping
 * requests within Workers CPU and memory limits. Password generator Argon2id
 * (64 MiB, 3 passes, p=1) runs strictly client-side in the browser's WASM module;
 * this Worker never calls Argon2id.
 */

const APP_VERSION = "2.2.0";
const MAX_BODY_BYTES = 64 * 1024;
const SESSION_TTL_MS = 30 * 60 * 1000;
const CHALLENGE_TTL_MS = 60 * 1000;
const REAUTH_WINDOW_MS = 2 * 60 * 1000;
const ATTEMPT_TTL_MS = 120 * 1000;
const RATE_LIMIT_PER_MIN = 120;
// Tables whose rows are useless once expires_at_ms has passed, and how many to clear from each per request.
const EXPIRING_TABLES = ["rate_limits", "challenges", "sessions", "generator_attempts"];
const PURGE_BATCH = 1000;
const DEVICE_TTL_MS = 180 * 86_400_000;
const MAX_DEVICES = 20;
// Tables that hold attempt counters, with the column that identifies a row.
const COUNTER_KEYS = { accounts: "id", generator_configs: "account_id", trusted_devices: "token_hash_hex" };
// A claim only loses to another claim, and those lock the account after a few, so this is rarely reached.
const MAX_CLAIM_TRIES = 8;
const PBKDF2_ITERATIONS = 100_000;
const TOTP_PERIOD_SEC = 30;
const OPRF_KEY_INFO = "pazzle.org 2026 oprf key v1";
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const ALLOWED_METHODS = new Set(["GET", "POST", "DELETE", "HEAD"]);
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const TENANT_RE = /^[a-z0-9][a-z0-9-]{1,31}$/;
const HEX_64_RE = /^[0-9a-f]{64}$/;
const HEX_32_RE = /^[0-9a-f]{32}$/;

const LOCKOUT_PROFILES = {
  // Without a prototype, names every object inherits, such as "constructor", are not policies.
  __proto__: null,
  enterprise: {
    id: "enterprise",
    label: "Enterprise Standard",
    description: "3 grace tries, 2s doubling up to 24h cap, 24h quiet auto-reset, 60-bit minimum.",
    graceAttempts: 3,
    baseDelayMs: 2_000,
    multiplier: 2,
    maxDelayMs: 86_400_000,
    autoResetQuietMs: 86_400_000,
    minEffectiveBits: 60,
  },
  strict: {
    id: "strict",
    label: "High Assurance",
    description: "2 grace tries, 5s tripling up to 24h cap, 48h quiet auto-reset, 78-bit minimum.",
    graceAttempts: 2,
    baseDelayMs: 5_000,
    multiplier: 3,
    maxDelayMs: 86_400_000,
    autoResetQuietMs: 172_800_000,
    minEffectiveBits: 78,
  },
  interactive: {
    id: "interactive",
    label: "Interactive Demo Window",
    description: "2 grace tries, 2s doubling up to 32s cap, 20s quiet auto-reset, 50-bit minimum.",
    graceAttempts: 2,
    baseDelayMs: 2_000,
    multiplier: 2,
    maxDelayMs: 32_000,
    autoResetQuietMs: 20_000,
    minEffectiveBits: 50,
  },
};

const te = new TextEncoder();
const td = new TextDecoder();

class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function bytesToHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function randomHex(n = 32) {
  const buf = new Uint8Array(n);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

function timingSafeEqualStr(a, b) {
  const ba = te.encode(String(a));
  const bb = te.encode(String(b));
  if (ba.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ba.length; i += 1) diff |= ba[i] ^ bb[i];
  return diff === 0;
}

async function sha256Hex(input) {
  const bytes = typeof input === "string" ? te.encode(input) : input;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return bytesToHex(new Uint8Array(digest));
}

async function hmacHex(algo, keyBytes, message) {
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: algo }, false, ["sign"]);
  const msg = typeof message === "string" ? te.encode(message) : message;
  const sig = await crypto.subtle.sign("HMAC", key, msg);
  return new Uint8Array(sig);
}

async function hmacSha256Hex(keyBytes, message) {
  return bytesToHex(await hmacHex("SHA-256", keyBytes, message));
}

async function hashCommitment(commitmentHex, saltHex, pepperBytes) {
  const peppered = await hmacHex("SHA-256", pepperBytes, hexToBytes(commitmentHex));
  const baseKey = await crypto.subtle.importKey("raw", peppered, "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: hexToBytes(saltHex), iterations: PBKDF2_ITERATIONS },
    baseKey,
    256,
  );
  return `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${bytesToHex(new Uint8Array(bits))}`;
}

async function encryptJson(obj, encBytes) {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const key = await crypto.subtle.importKey("raw", encBytes, "AES-GCM", false, ["encrypt"]);
  const plain = te.encode(JSON.stringify(obj));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain));
  const ct = sealed.subarray(0, sealed.length - 16);
  const tag = sealed.subarray(sealed.length - 16);
  return `${bytesToHex(iv)}.${bytesToHex(tag)}.${bytesToHex(ct)}`;
}

async function decryptJson(envelope, encBytes) {
  const parts = String(envelope).split(".");
  if (parts.length !== 3) throw new Error("Invalid envelope");
  const iv = hexToBytes(parts[0]);
  const tag = hexToBytes(parts[1]);
  const ct = hexToBytes(parts[2]);
  const combined = new Uint8Array(ct.length + tag.length);
  combined.set(ct, 0);
  combined.set(tag, ct.length);
  const key = await crypto.subtle.importKey("raw", encBytes, "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, combined);
  return JSON.parse(td.decode(plain));
}

function base32Encode(bytes) {
  let out = "";
  let bits = 0;
  let val = 0;
  for (const b of bytes) {
    val = (val << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(val >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(val << (5 - bits)) & 31];
  return out;
}

async function verifyTotp(secretBytes, rawCode, nowMs, lastStep) {
  const clean = String(rawCode || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(clean)) return { valid: false };
  const cur = Math.floor(nowMs / 1000 / TOTP_PERIOD_SEC);
  for (let d = -1; d <= 1; d += 1) {
    const step = cur + d;
    if (step < 0 || step <= lastStep) continue;
    const ctr = new Uint8Array(8);
    const dv = new DataView(ctr.buffer);
    dv.setUint32(0, Math.floor(step / 0x1_0000_0000), false);
    dv.setUint32(4, step >>> 0, false);
    const digest = await hmacHex("SHA-1", secretBytes, ctr);
    const off = digest[digest.length - 1] & 0x0f;
    const bin =
      ((digest[off] & 0x7f) << 24) |
      ((digest[off + 1] & 0xff) << 16) |
      ((digest[off + 2] & 0xff) << 8) |
      (digest[off + 3] & 0xff);
    const expected = String(bin % 1_000_000).padStart(6, "0");
    if (timingSafeEqualStr(clean, expected)) return { valid: true, matchedStep: step };
  }
  return { valid: false };
}

function generateRecoveryCodes(numCodes = 8) {
  const out = [];
  for (let i = 0; i < numCodes; i += 1) {
    const b = new Uint8Array(12);
    crypto.getRandomValues(b);
    let s = "";
    for (let j = 0; j < 12; j += 1) s += RECOVERY_ALPHABET[b[j] & 31];
    out.push(`${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`);
  }
  return out;
}

function normalizeRecovery(raw) {
  return String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function buildOtpAuthUri(issuer, label, secretB32) {
  const encLabel = `${encodeURIComponent(issuer)}:${encodeURIComponent(label)}`;
  const p = new URLSearchParams({ secret: secretB32, issuer, algorithm: "SHA1", digits: "6", period: "30" });
  return `otpauth://totp/${encLabel}?${p.toString()}`;
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i <= 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function formatCookie(name, value, { httpOnly, secure, maxAgeSec }) {
  const parts = [`${name}=${value}`, "Path=/", "SameSite=Strict", `Max-Age=${maxAgeSec}`];
  if (httpOnly) parts.push("HttpOnly");
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

function applySecurityHeaders(headers, isApi, isHttps) {
  headers.set(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
  );
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  if (isHttps) {
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  if (isApi) {
    headers.set("Cache-Control", "no-store");
  }
}

function jsonResp(status, body, isHttps, cookies = [], extraHeaders = {}) {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", ...extraHeaders });
  applySecurityHeaders(headers, true, isHttps);
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(JSON.stringify(body), { status, headers });
}

function normalizeTenant(raw) {
  if (typeof raw !== "string") throw new HttpError(400, "INVALID_TENANT", "Organization ID must be a string.");
  const clean = raw.trim().toLowerCase();
  if (!TENANT_RE.test(clean)) throw new HttpError(400, "INVALID_TENANT", "Organization ID must be 2 to 32 lowercase letters, digits, or hyphens.");
  return clean;
}

function normalizeUsername(raw) {
  if (typeof raw !== "string") throw new HttpError(400, "INVALID_USERNAME", "Username must be a string.");
  const clean = raw.trim().toLowerCase();
  if (!USERNAME_RE.test(clean)) throw new HttpError(400, "INVALID_USERNAME", "Username must be 3 to 32 lowercase letters, digits, dots, underscores, or hyphens.");
  return clean;
}

function normalizeDisplayName(raw, fallback) {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  const clean = raw.trim().replace(/\s+/g, " ");
  if (clean.length > 48) throw new HttpError(400, "INVALID_DISPLAY_NAME", "Display name must be 48 characters or fewer.");
  return clean;
}

function validateProfileId(raw) {
  if (raw === undefined || raw === null) return "enterprise";
  if (typeof raw === "string" && raw in LOCKOUT_PROFILES) return raw;
  throw new HttpError(400, "INVALID_POLICY", "Unsupported lockout policy profile.");
}

function isIntRange(v, max) {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;
}

function validateSequence(raw) {
  if (!raw || typeof raw !== "object") throw new HttpError(400, "INVALID_SEQUENCE", "Sequence payload must be an object.");
  const protocol = raw.protocol === undefined || raw.protocol === null ? 1 : raw.protocol;
  if (protocol !== 1 && protocol !== 2) throw new HttpError(400, "INVALID_PROTOCOL", "Protocol must be 1 or 2.");
  const maxScene = protocol === 2 ? 9 : 5;
  if (!isIntRange(raw.sceneId, maxScene)) throw new HttpError(400, "INVALID_SCENE", `Scene selection must be between 0 and ${maxScene}.`);
  if (typeof raw.useCadence !== "boolean") throw new HttpError(400, "INVALID_CADENCE_FLAG", "Cadence toggle must be boolean.");
  if (typeof raw.durationMs !== "number" || !Number.isFinite(raw.durationMs) || raw.durationMs < 0 || raw.durationMs > 10_000) {
    throw new HttpError(400, "DURATION_EXCEEDED", "Sequence duration must stay within the 10-second window.");
  }
  if (!Array.isArray(raw.moves) || raw.moves.length < 6 || raw.moves.length > 16) {
    throw new HttpError(400, "INVALID_MOVE_COUNT", "Sequence must contain between 6 and 16 moves.");
  }
  const moves = raw.moves.map((m, i) => {
    if (!m || typeof m !== "object") throw new HttpError(400, "INVALID_MOVE", `Move ${i + 1} is malformed.`);
    const cadence = m.cadence ?? 0;
    if (protocol === 2) {
      if (!isIntRange(m.locus, 23) || !isIntRange(m.item, 23) || !isIntRange(m.action, 5) || !isIntRange(m.view, 7) || !isIntRange(m.tint, 3) || !isIntRange(cadence, 2)) {
        throw new HttpError(400, "INVALID_MOVE_BOUNDS", `Move ${i + 1} has out-of-range fields.`);
      }
      return { locus: m.locus, item: m.item, action: m.action, view: m.view, tint: m.tint, cadence };
    }
    if (!isIntRange(m.node, 23) || !isIntRange(m.verb, 5) || !isIntRange(m.sector, 7) || !isIntRange(m.harmonic, 3) || !isIntRange(cadence, 2)) {
      throw new HttpError(400, "INVALID_MOVE_BOUNDS", `Move ${i + 1} has out-of-range fields.`);
    }
    return { node: m.node, verb: m.verb, sector: m.sector, harmonic: m.harmonic, cadence };
  });
  return { protocol, sceneId: raw.sceneId, useCadence: raw.useCadence, durationMs: Math.round(raw.durationMs), moves };
}

function maskUsername(u) {
  if (u.length <= 3) return `${u[0]}**`;
  return `${u.slice(0, 2)}${"*".repeat(Math.min(6, u.length - 3))}${u.slice(-1)}`;
}

function wrapWasm(exp) {
  function runBuf(fn, payload, wipe) {
    exp.pazzle_input_clear();
    for (let i = 0; i < payload.length; i += 1) exp.pazzle_input_push(payload[i]);
    const code = fn();
    const len = exp.pazzle_output_len();
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) out[i] = exp.pazzle_output_byte(i) & 0xff;
    if (wipe && exp.pazzle_output_clear) exp.pazzle_output_clear();
    const parsed = JSON.parse(td.decode(out));
    if (wipe) out.fill(0);
    return { code, parsed };
  }

  return {
    versionString() {
      const p = exp.pazzle_version_packed();
      return `${(p >>> 16) & 0xff}.${(p >>> 8) & 0xff}.${p & 0xff}`;
    },
    statesPerMove(proto = 1) {
      return proto === 2 ? exp.pazzle_palace_states_per_move() : exp.pazzle_states_per_move();
    },
    lockoutDelayMs(policy, failureNum) {
      return Number(exp.pazzle_lockout_delay_ms(policy.graceAttempts, BigInt(policy.baseDelayMs), policy.multiplier, BigInt(policy.maxDelayMs), failureNum));
    },
    maxAttemptsInSeconds(policy, horizonSec) {
      return Number(exp.pazzle_max_attempts(policy.graceAttempts, BigInt(policy.baseDelayMs), policy.multiplier, BigInt(policy.maxDelayMs), BigInt(policy.autoResetQuietMs), BigInt(horizonSec)));
    },
    evaluateSequence(seq, tenantId, username) {
      const tb = te.encode(tenantId);
      const ub = te.encode(username);
      const w = seq.protocol === 2 ? 6 : 5;
      const buf = new Uint8Array(11 + tb.length + ub.length + seq.moves.length * w);
      const dv = new DataView(buf.buffer);
      let o = 0;
      buf[o++] = seq.sceneId;
      buf[o++] = seq.useCadence ? 1 : 0;
      dv.setUint32(o, seq.durationMs >>> 0, false); o += 4;
      dv.setUint16(o, tb.length, false); o += 2;
      buf.set(tb, o); o += tb.length;
      dv.setUint16(o, ub.length, false); o += 2;
      buf.set(ub, o); o += ub.length;
      buf[o++] = seq.moves.length;
      for (const m of seq.moves) {
        if (seq.protocol === 2) {
          buf[o++] = m.locus; buf[o++] = m.item; buf[o++] = m.action; buf[o++] = m.view; buf[o++] = m.tint; buf[o++] = m.cadence;
        } else {
          buf[o++] = m.node; buf[o++] = m.verb; buf[o++] = m.sector; buf[o++] = m.harmonic; buf[o++] = m.cadence;
        }
      }
      const fn = seq.protocol === 2 ? exp.pazzle_eval_palace_payload : exp.pazzle_eval_payload;
      return runBuf(fn, buf, false).parsed;
    },
    oprfEvaluate(seedHex, blindedHex) {
      const s = hexToBytes(seedHex);
      const b = hexToBytes(blindedHex);
      const info = te.encode(OPRF_KEY_INFO);
      const buf = new Uint8Array(s.length + b.length + info.length);
      buf.set(s, 0); buf.set(b, s.length); buf.set(info, s.length + b.length);
      try {
        const { code, parsed } = runBuf(exp.pazzle_gen_oprf_evaluate, buf, true);
        if (code !== 0 || !parsed.ok) throw new HttpError(400, "INVALID_BLINDED_ELEMENT", "Blinded OPRF element is invalid.");
        return parsed.evaluatedHex;
      } finally {
        s.fill(0); buf.fill(0);
      }
    },
    seedMarker(userSeedHex) {
      const { parsed } = runBuf(exp.pazzle_gen_seed_marker, hexToBytes(userSeedHex), false);
      const { ok: _ok, ...rest } = parsed;
      return rest;
    },
  };
}

function evalLockout(wasm, row, policy, nowMs) {
  let state = {
    failedAttempts: Number(row.failed_attempts || 0),
    lockedUntilMs: Number(row.locked_until_ms || 0),
    lastFailureMs: Number(row.last_failure_ms || 0),
  };
  let autoResetApplied = false;
  if (state.failedAttempts > 0 && state.lastFailureMs > 0 && nowMs - state.lastFailureMs >= policy.autoResetQuietMs) {
    state = { failedAttempts: 0, lockedUntilMs: 0, lastFailureMs: 0 };
    autoResetApplied = true;
  }
  const remainingMs = Math.max(0, state.lockedUntilMs - nowMs);
  return {
    state,
    isLocked: remainingMs > 0,
    remainingMs,
    nextFailureDelayMs: wasm.lockoutDelayMs(policy, state.failedAttempts + 1),
    autoResetAtMs: state.lastFailureMs > 0 ? state.lastFailureMs + policy.autoResetQuietMs : null,
    autoResetApplied,
  };
}

function applyFailure(wasm, state, policy, nowMs) {
  const failedAttempts = state.failedAttempts + 1;
  const delayMs = wasm.lockoutDelayMs(policy, failedAttempts);
  const lockedUntilMs = delayMs > 0 ? nowMs + delayMs : 0;
  return {
    state: { failedAttempts, lockedUntilMs, lastFailureMs: nowMs },
    isLocked: delayMs > 0,
    remainingMs: delayMs,
    nextFailureDelayMs: wasm.lockoutDelayMs(policy, failedAttempts + 1),
    autoResetAtMs: nowMs + policy.autoResetQuietMs,
  };
}

async function readJsonBody(request) {
  const contentLength = Number.parseInt(request.headers.get("content-length") || "", 10);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 64 KB limit.");
  }
  let text = "";
  if (request.body && typeof request.body.getReader === "function") {
    const reader = request.body.getReader();
    const chunks = [];
    let received = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > MAX_BODY_BYTES) {
          throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 64 KB limit.");
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const merged = new Uint8Array(received);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    text = td.decode(merged);
  } else {
    text = await request.text();
    if (te.encode(text).length > MAX_BODY_BYTES) {
      throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 64 KB limit.");
    }
  }
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new HttpError(400, "INVALID_JSON", "Request body must be a JSON object.");
    }
    return parsed;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, "INVALID_JSON", "Malformed JSON request body.");
  }
}

export function createWorkerHandler(wasmExports, options = {}) {
  const wasm = wrapWasm(wasmExports);
  const nowFn = options.now ?? (() => Date.now());

  return async function handle(request, env, ctx) {
    const url = new URL(request.url);
    const isHttps = url.protocol === "https:";
    const method = request.method.toUpperCase();

    if (env.CANONICAL_HOST && url.hostname.toLowerCase() === `www.${env.CANONICAL_HOST.toLowerCase()}`) {
      const target = new URL(request.url);
      target.hostname = env.CANONICAL_HOST;
      target.protocol = "https:";
      const headers = new Headers({ Location: target.toString() });
      applySecurityHeaders(headers, false, isHttps);
      return new Response(null, { status: 308, headers });
    }

    if (!ALLOWED_METHODS.has(method)) {
      return jsonResp(405, { error: "METHOD_NOT_ALLOWED", message: "HTTP method not permitted." }, isHttps);
    }

    const pathname = url.pathname;
    const isApi = pathname.startsWith("/api/");

    if (!isApi) {
      if (pathname === "/docs") {
        const headers = new Headers({ Location: `/docs/${url.search}` });
        applySecurityHeaders(headers, false, isHttps);
        return new Response(null, { status: 308, headers });
      }
      if (!env.ASSETS) {
        return jsonResp(404, { error: "NOT_FOUND", message: "Static asset binding unavailable." }, isHttps);
      }
      let resp = await env.ASSETS.fetch(request);
      if (resp.status === 404 && !pathname.includes(".") && (method === "GET" || method === "HEAD")) {
        resp = await env.ASSETS.fetch(new Request(new URL("/index.html", url.origin), { method }));
      }
      const headers = new Headers(resp.headers);
      applySecurityHeaders(headers, false, isHttps);
      return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers });
    }

    if (!env.DB || !HEX_64_RE.test(String(env.PAZZLE_PEPPER_KEY || "").trim().toLowerCase()) || !HEX_64_RE.test(String(env.PAZZLE_ENC_KEY || "").trim().toLowerCase())) {
      return jsonResp(503, { error: "SERVICE_UNCONFIGURED", message: "Database or encryption secrets are not configured." }, isHttps);
    }

    const pepperBytes = hexToBytes(String(env.PAZZLE_PEPPER_KEY).trim().toLowerCase());
    const encBytes = hexToBytes(String(env.PAZZLE_ENC_KEY).trim().toLowerCase());
    const issuer = String(env.PAZZLE_ISSUER || "Pazzle");
    const db = env.DB;
    const nowMs = nowFn();

    const sessName = isHttps ? "__Host-pazzle_session" : "pazzle_session";
    const csrfName = isHttps ? "__Host-pazzle_csrf" : "pazzle_csrf";
    const cookies = parseCookies(request.headers.get("cookie"));

    // Per-IP D1 rate limit (120/min)
    const ip = (request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "127.0.0.1").split(",")[0].trim().slice(0, 64);
    const minuteBucket = Math.floor(nowMs / 60_000);
    const bucketKey = `${ip}:${minuteBucket}`;
    try {
      const rl = await db
        .prepare("INSERT INTO rate_limits (bucket_key, req_count, expires_at_ms) VALUES (?, 1, ?) ON CONFLICT(bucket_key) DO UPDATE SET req_count = req_count + 1 RETURNING req_count")
        .bind(bucketKey, (minuteBucket + 2) * 60_000)
        .first();
      if (rl && Number(rl.req_count) > RATE_LIMIT_PER_MIN) {
        const retryAfter = Math.max(1, Math.ceil(((minuteBucket + 1) * 60_000 - nowMs) / 1000));
        return jsonResp(429, { error: "RATE_LIMITED", message: "Too many API requests. Wait briefly and retry.", retryAfterSec: retryAfter }, isHttps, [], { "Retry-After": String(retryAfter) });
      }
      if (ctx && ctx.waitUntil && minuteBucket % 10 === 0) {
        for (const table of EXPIRING_TABLES) {
          ctx.waitUntil(db.prepare(`DELETE FROM ${table} WHERE rowid IN (SELECT rowid FROM ${table} WHERE expires_at_ms < ? LIMIT ?)`).bind(nowMs, PURGE_BATCH).run().catch(() => {}));
        }
      }
    } catch {
      // Fail open only if rate_limits table not yet initialized; callers still hit per-account lockout.
    }

    function verifyCsrf() {
      const origin = request.headers.get("origin");
      if (origin && origin !== url.origin) {
        throw new HttpError(403, "CSRF_INVALID", "Cross-origin request rejected.");
      }
      const cTok = cookies[csrfName];
      const hTok = request.headers.get("x-csrf-token");
      if (!cTok || !hTok || cTok.length < 32 || !timingSafeEqualStr(cTok, hTok)) {
        throw new HttpError(403, "CSRF_INVALID", "Missing or invalid CSRF protection token.");
      }
    }

    async function appendAudit(accountId, tenantId, username, eventType, detail) {
      await db
        .prepare("INSERT INTO audit_events (account_id, tenant_id, username, event_type, detail_json, created_at_ms) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(accountId, tenantId, username, eventType, JSON.stringify(detail), nowMs)
        .run();
    }

    /** Write lockout counters only if they still hold the values in `seen`. Returns false if another request got there first. */
    async function swapLockout(table, seen, next) {
      const key = COUNTER_KEYS[table];
      const row = await db
        .prepare(`UPDATE ${table} SET failed_attempts = ?, locked_until_ms = ?, last_failure_ms = ?, updated_at_ms = ? WHERE ${key} = ? AND failed_attempts = ? AND locked_until_ms = ? AND last_failure_ms = ? RETURNING ${key}`)
        .bind(next.failedAttempts, next.lockedUntilMs, next.lastFailureMs, nowMs, seen[key], Number(seen.failed_attempts), Number(seen.locked_until_ms), Number(seen.last_failure_ms))
        .first();
      return Boolean(row);
    }

    /**
     * Count one failed attempt before a secret is checked; success clears or releases it afterwards.
     * Checking first and counting later would let parallel requests all pass on the same old counter.
     */
    async function claimAttempt(table, firstRow, policy, lockedError) {
      const key = COUNTER_KEYS[table];
      let row = firstRow;
      for (let tries = 0; row && tries < MAX_CLAIM_TRIES; tries += 1) {
        const lock = evalLockout(wasm, row, policy, nowMs);
        if (lock.isLocked) throw lockedError(lock);
        const claimed = applyFailure(wasm, lock.state, policy, nowMs);
        if (await swapLockout(table, row, claimed.state)) {
          return { before: lock.state, claimed, autoResetApplied: lock.autoResetApplied };
        }
        row = await db.prepare(`SELECT * FROM ${table} WHERE ${key} = ? LIMIT 1`).bind(firstRow[key]).first();
      }
      throw new HttpError(429, "TOO_MANY_ATTEMPTS", "Too many attempts at once. Wait briefly and retry.");
    }

    /**
     * Browsers that have proven a secret keep their own attempt counter, so failures from strangers
     * cannot lock the owner out. Trust is separate for "signin" and "generator", and is only given
     * for proving that same journey: whoever can earn a new counter already knows what it protects.
     */
    async function deviceCookieName(scope, accountId) {
      const id = (await sha256Hex(`device:${scope}:${accountId}`)).slice(0, 16);
      return `${isHttps ? "__Host-" : ""}pazzle_device_${id}`;
    }

    async function findDevice(scope, accountId) {
      const token = cookies[await deviceCookieName(scope, accountId)];
      if (!token) return null;
      return db.prepare("SELECT * FROM trusted_devices WHERE token_hash_hex = ? AND account_id = ? AND scope = ? AND expires_at_ms > ? LIMIT 1").bind(await sha256Hex(token), accountId, scope, nowMs).first();
    }

    /** Call only after the secret for `scope` was proven. Renews `device` and clears its failures, or trusts a new browser. Returns the cookie. */
    async function trustDevice(scope, accountId, device) {
      const name = await deviceCookieName(scope, accountId);
      const token = device ? cookies[name] : randomHex(32);
      await db.batch([
        db.prepare("INSERT INTO trusted_devices (token_hash_hex, account_id, scope, expires_at_ms, updated_at_ms) VALUES (?, ?, ?, ?, ?) ON CONFLICT(token_hash_hex) DO UPDATE SET failed_attempts = 0, locked_until_ms = 0, last_failure_ms = 0, expires_at_ms = excluded.expires_at_ms, updated_at_ms = excluded.updated_at_ms")
          .bind(await sha256Hex(token), accountId, scope, nowMs + DEVICE_TTL_MS, nowMs),
        db.prepare("DELETE FROM trusted_devices WHERE account_id = ? AND scope = ? AND (expires_at_ms <= ? OR token_hash_hex NOT IN (SELECT token_hash_hex FROM trusted_devices WHERE account_id = ? AND scope = ? ORDER BY updated_at_ms DESC, rowid DESC LIMIT ?))")
          .bind(accountId, scope, nowMs, accountId, scope, MAX_DEVICES),
      ]);
      return formatCookie(name, token, { httpOnly: true, secure: isHttps, maxAgeSec: DEVICE_TTL_MS / 1000 });
    }

    async function getActiveSession() {
      const raw = cookies[sessName];
      if (!raw) return null;
      const hash = await sha256Hex(raw);
      const sess = await db.prepare("SELECT * FROM sessions WHERE token_hash_hex = ? AND revoked = 0 AND expires_at_ms > ? LIMIT 1").bind(hash, nowMs).first();
      if (!sess) return null;
      const acct = await db.prepare("SELECT * FROM accounts WHERE id = ? LIMIT 1").bind(sess.account_id).first();
      if (!acct) return null;
      return { sess, acct };
    }

    /**
     * Sessions are only created by replaying (or enrolling) a journey, and signing in again issues
     * a new one, so a stolen older session never becomes recent.
     */
    function hasRecentJourney(sess) {
      return nowMs - Number(sess.created_at_ms) <= REAUTH_WINDOW_MS;
    }

    function reauthRequired() {
      return new HttpError(403, "REAUTH_REQUIRED", "Replay your sign-in journey to confirm this change.");
    }

    async function issueSession(acct) {
      const sessionToken = randomHex(32);
      const csrfToken = randomHex(32);
      await db
        .prepare("INSERT INTO sessions (token_hash_hex, account_id, tenant_id, username, role, csrf_token_hex, expires_at_ms, created_at_ms, revoked) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)")
        .bind(await sha256Hex(sessionToken), acct.id, acct.tenant_id, acct.username, acct.role, csrfToken, nowMs + SESSION_TTL_MS, nowMs)
        .run();
      return { sessionToken, csrfToken };
    }

    async function toPublicAccount(acct) {
      const policy = LOCKOUT_PROFILES[acct.lockout_profile] || LOCKOUT_PROFILES.enterprise;
      const lock = evalLockout(wasm, acct, policy, nowMs);
      const metadata = await decryptJson(acct.metadata_enc, encBytes);
      return {
        id: acct.id,
        tenantId: acct.tenant_id,
        usernameMasked: maskUsername(acct.username),
        displayName: acct.display_name,
        role: acct.role,
        protocol: Number(acct.protocol) === 2 ? 2 : 1,
        sceneId: Number(acct.scene_id),
        useCadence: Number(acct.use_cadence) === 1,
        moveCount: Number(acct.move_count),
        effectiveBits: Number(acct.effective_bits),
        strengthTier: acct.strength_tier,
        lockoutProfile: policy.id,
        policy,
        lockout: {
          isLocked: lock.isLocked,
          remainingMs: lock.remainingMs,
          failedAttempts: lock.state.failedAttempts,
          nextFailureDelayMs: lock.nextFailureDelayMs,
          autoResetAtMs: lock.autoResetAtMs,
        },
        metadata,
        createdAtMs: Number(acct.created_at_ms),
        updatedAtMs: Number(acct.updated_at_ms),
      };
    }

    async function getGeneratorStatus(acct) {
      const cfg = await db.prepare("SELECT * FROM generator_configs WHERE account_id = ? LIMIT 1").bind(acct.id).first();
      if (!cfg) {
        return { configured: false, status: "none", totpEnabled: false, userSeedHex: null, seedMarker: null, kdf: null, recoveryCodesRemaining: 0, lockout: null, updatedAtMs: null };
      }
      const policy = LOCKOUT_PROFILES[acct.lockout_profile] || LOCKOUT_PROFILES.enterprise;
      const lock = evalLockout(wasm, (await findDevice("generator", acct.id)) ?? cfg, policy, nowMs);
      let rem = 0;
      if (Number(cfg.totp_enabled) === 1) {
        const cnt = await db.prepare("SELECT COUNT(*) AS cnt FROM generator_recovery_codes WHERE account_id = ? AND consumed = 0").bind(acct.id).first();
        rem = Number(cnt?.cnt || 0);
      }
      return {
        configured: cfg.status === "active",
        status: cfg.status,
        totpEnabled: Number(cfg.totp_enabled) === 1,
        userSeedHex: cfg.user_seed_hex,
        seedMarker: wasm.seedMarker(cfg.user_seed_hex),
        kdf: { memoryKiB: Number(cfg.kdf_memory), passes: Number(cfg.kdf_passes), parallelism: Number(cfg.kdf_parallelism) },
        recoveryCodesRemaining: rem,
        lockout: { isLocked: lock.isLocked, remainingMs: lock.remainingMs, failedAttempts: lock.state.failedAttempts, nextFailureDelayMs: lock.nextFailureDelayMs, autoResetAtMs: lock.autoResetAtMs, autoResetApplied: lock.autoResetApplied, policyLabel: policy.label },
        updatedAtMs: Number(cfg.updated_at_ms),
      };
    }

    try {
      if (pathname === "/api/health" && method === "GET") {
        const cnt = await db.prepare("SELECT COUNT(*) AS cnt FROM accounts").first();
        return jsonResp(200, {
          status: "ok",
          version: APP_VERSION,
          wasmCoreVersion: wasm.versionString(),
          statesPerMove: wasm.statesPerMove(1),
          palaceStatesPerMove: wasm.statesPerMove(2),
          protocols: [1, 2],
          generator: true,
          runtime: "cloudflare-pages-d1",
          signInKdf: `pbkdf2-sha256-${PBKDF2_ITERATIONS}`,
          generatorKdf: "client-argon2id-65536-3-1",
          accountsEnrolled: Number(cnt?.cnt || 0),
        }, isHttps);
      }

      if (pathname === "/api/csrf" && method === "GET") {
        const token = randomHex(32);
        return jsonResp(200, { csrfToken: token }, isHttps, [
          formatCookie(csrfName, token, { httpOnly: false, secure: isHttps, maxAgeSec: 3600 }),
        ]);
      }

      if (pathname === "/api/policies" && method === "GET") {
        return jsonResp(200, { policies: Object.values(LOCKOUT_PROFILES) }, isHttps);
      }

      if (pathname === "/api/session" && method === "GET") {
        const active = await getActiveSession();
        if (!active) return jsonResp(200, { authenticated: false, account: null, auditEvents: [] }, isHttps);
        const rows = await db.prepare("SELECT * FROM audit_events WHERE account_id = ? ORDER BY created_at_ms DESC, id DESC LIMIT 20").bind(active.acct.id).all();
        const auditEvents = (rows.results || []).map((r) => ({
          id: Number(r.id), accountId: r.account_id, tenantId: r.tenant_id, username: r.username, eventType: r.event_type, detailJson: r.detail_json, createdAtMs: Number(r.created_at_ms),
        }));
        return jsonResp(200, { authenticated: true, account: await toPublicAccount(active.acct), auditEvents }, isHttps);
      }

      if (pathname === "/api/analyze" && method === "POST") {
        verifyCsrf();
        const body = await readJsonBody(request);
        const tenantId = normalizeTenant(body.tenantId ?? "default-org");
        const username = normalizeUsername(body.username ?? "preview-user");
        const profile = LOCKOUT_PROFILES[validateProfileId(body.lockoutProfile)];
        const seq = validateSequence(body.sequence);
        const ev = wasm.evaluateSequence(seq, tenantId, username);
        if (!ev.ok) throw new HttpError(400, "INVALID_SEQUENCE", "Sequence failed validation.");
        const { commitmentHex: _c, canonicalHex: _k, ...pub } = ev;
        return jsonResp(200, { evaluation: pub, meetsPolicy: pub.effectiveMinBits >= profile.minEffectiveBits, minRequiredBits: profile.minEffectiveBits, maxAttempts100y: wasm.maxAttemptsInSeconds(profile, 100 * 31_557_600) }, isHttps);
      }

      if (pathname === "/api/enroll" && method === "POST") {
        verifyCsrf();
        const body = await readJsonBody(request);
        const tenantId = normalizeTenant(body.tenantId ?? "default-org");
        const username = normalizeUsername(body.username);
        const displayName = normalizeDisplayName(body.displayName, username);
        const profile = LOCKOUT_PROFILES[validateProfileId(body.lockoutProfile)];
        const seq = validateSequence(body.sequence);
        const existing = await db.prepare("SELECT id FROM accounts WHERE tenant_id = ? AND username = ? LIMIT 1").bind(tenantId, username).first();
        if (existing) throw new HttpError(409, "ACCOUNT_EXISTS", "An account with this username already exists.");
        const ev = wasm.evaluateSequence(seq, tenantId, username);
        if (!ev.ok) throw new HttpError(400, "INVALID_SEQUENCE", "Sequence failed canonical validation.");
        if (ev.effectiveMinBits < profile.minEffectiveBits) {
          throw new HttpError(422, "WEAK_SEQUENCE", `Sequence effective entropy (${ev.effectiveMinBits.toFixed(1)} bits) is below the ${profile.label} minimum of ${profile.minEffectiveBits} bits.`, { effectiveMinBits: ev.effectiveMinBits, minRequiredBits: profile.minEffectiveBits });
        }
        const id = crypto.randomUUID();
        const saltHex = randomHex(32);
        const verifier = await hashCommitment(ev.commitmentHex, saltHex, pepperBytes);
        const metaEnc = await encryptJson({ enrolledDurationMs: seq.durationMs, uniqueNodes: ev.uniqueNodes, uniqueVerbs: ev.uniqueVerbs, uniqueSectors: ev.uniqueSectors, uniqueHarmonics: ev.uniqueHarmonics, uniqueItems: ev.uniqueItems }, encBytes);
        await db.prepare(`INSERT INTO accounts (id, tenant_id, username, display_name, role, protocol, scene_id, use_cadence, move_count, effective_bits, strength_tier, kdf_salt_hex, verifier_hash_hex, metadata_enc, lockout_profile, failed_attempts, locked_until_ms, last_failure_ms, created_at_ms, updated_at_ms) VALUES (?, ?, ?, ?, 'user', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?)`)
          .bind(id, tenantId, username, displayName, seq.protocol, seq.sceneId, seq.useCadence ? 1 : 0, ev.moveCount, ev.effectiveMinBits, ev.strengthTier, saltHex, verifier, metaEnc, profile.id, nowMs, nowMs).run();
        await appendAudit(id, tenantId, username, "ENROLL", { protocol: seq.protocol, moveCount: ev.moveCount, effectiveBits: Number(ev.effectiveMinBits.toFixed(2)), profile: profile.id });
        const acct = await db.prepare("SELECT * FROM accounts WHERE id = ?").bind(id).first();
        const { sessionToken, csrfToken } = await issueSession(acct);
        const { commitmentHex: _c, canonicalHex: _k, ...pub } = ev;
        return jsonResp(201, { account: await toPublicAccount(acct), evaluation: pub, csrfToken }, isHttps, [
          formatCookie(sessName, sessionToken, { httpOnly: true, secure: isHttps, maxAgeSec: 1800 }),
          formatCookie(csrfName, csrfToken, { httpOnly: false, secure: isHttps, maxAgeSec: 1800 }),
          await trustDevice("signin", acct.id, null),
        ]);
      }

      if (pathname === "/api/challenge" && method === "POST") {
        verifyCsrf();
        const body = await readJsonBody(request);
        const tenantId = normalizeTenant(body.tenantId ?? "default-org");
        const username = normalizeUsername(body.username);
        const nonce = randomHex(32);
        const expMs = nowMs + CHALLENGE_TTL_MS;
        await db.prepare("INSERT INTO challenges (nonce_hex, tenant_id, username, expires_at_ms, consumed, created_at_ms) VALUES (?, ?, ?, ?, 0, ?)").bind(nonce, tenantId, username, expMs, nowMs).run();
        const acct = await db.prepare("SELECT * FROM accounts WHERE tenant_id = ? AND username = ? LIMIT 1").bind(tenantId, username).first();
        if (!acct) {
          const dp = LOCKOUT_PROFILES.enterprise;
          return jsonResp(200, { challengeNonce: nonce, expiresAtMs: expMs, lockout: { isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: wasm.lockoutDelayMs(dp, 1), autoResetAtMs: null, autoResetApplied: false, policyLabel: dp.label } }, isHttps);
        }
        const policy = LOCKOUT_PROFILES[acct.lockout_profile] || LOCKOUT_PROFILES.enterprise;
        const device = await findDevice("signin", acct.id);
        const lock = evalLockout(wasm, device ?? acct, policy, nowMs);
        if (lock.autoResetApplied && (await swapLockout(device ? "trusted_devices" : "accounts", device ?? acct, lock.state))) {
          await appendAudit(acct.id, tenantId, username, "AUTO_RESET", { reason: "quiet_window_elapsed" });
        }
        return jsonResp(200, { challengeNonce: nonce, expiresAtMs: expMs, lockout: { isLocked: lock.isLocked, remainingMs: lock.remainingMs, failedAttempts: lock.state.failedAttempts, nextFailureDelayMs: lock.nextFailureDelayMs, autoResetAtMs: lock.autoResetAtMs, autoResetApplied: lock.autoResetApplied, policyLabel: policy.label } }, isHttps);
      }

      if (pathname === "/api/verify" && method === "POST") {
        verifyCsrf();
        const body = await readJsonBody(request);
        const tenantId = normalizeTenant(body.tenantId ?? "default-org");
        const username = normalizeUsername(body.username);
        const nonce = typeof body.challengeNonce === "string" ? body.challengeNonce : "";
        if (!HEX_64_RE.test(nonce)) throw new HttpError(400, "INVALID_CHALLENGE", "Challenge nonce is missing or invalid.");
        const seq = validateSequence(body.sequence);
        // Atomic single-statement challenge consume prevents concurrent replay races across async D1 calls.
        const ch = await db.prepare("UPDATE challenges SET consumed = 1 WHERE nonce_hex = ? AND tenant_id = ? AND username = ? AND consumed = 0 AND expires_at_ms >= ? RETURNING nonce_hex").bind(nonce, tenantId, username, nowMs).first();
        if (!ch) throw new HttpError(401, "CHALLENGE_EXPIRED", "Challenge expired or was already used. Request a fresh challenge and try again.");
        const ev = wasm.evaluateSequence(seq, tenantId, username);
        if (!ev.ok) throw new HttpError(400, "INVALID_SEQUENCE", "Sequence failed validation.");
        const acct = await db.prepare("SELECT * FROM accounts WHERE tenant_id = ? AND username = ? LIMIT 1").bind(tenantId, username).first();
        if (!acct) {
          await hashCommitment(ev.commitmentHex, await sha256Hex(`dummy-salt:${tenantId}:${username}`), pepperBytes);
          throw new HttpError(401, "AUTH_FAILED", "Sequence verification failed.");
        }
        const policy = LOCKOUT_PROFILES[acct.lockout_profile] || LOCKOUT_PROFILES.enterprise;
        const device = await findDevice("signin", acct.id);
        const { claimed: upd } = await claimAttempt(device ? "trusted_devices" : "accounts", device ?? acct, policy, (lock) =>
          new HttpError(429, "ACCOUNT_LOCKED", "Account is temporarily locked due to repeated failed attempts. Wait for the countdown to clear.", { remainingMs: lock.remainingMs, lockedUntilMs: lock.state.lockedUntilMs, failedAttempts: lock.state.failedAttempts, autoResetAtMs: lock.autoResetAtMs }));
        const candidate = await hashCommitment(ev.commitmentHex, acct.kdf_salt_hex, pepperBytes);
        if (!timingSafeEqualStr(candidate, acct.verifier_hash_hex)) {
          await appendAudit(acct.id, tenantId, username, upd.isLocked ? "LOCKOUT_TRIGGERED" : "AUTH_FAIL", { failedAttempts: upd.state.failedAttempts, lockoutMs: upd.remainingMs });
          throw new HttpError(upd.isLocked ? 429 : 401, upd.isLocked ? "ACCOUNT_LOCKED" : "AUTH_FAILED", upd.isLocked ? `Sequence did not match. Exponential backoff locked sign-in for ${Math.ceil(upd.remainingMs / 1000)}s.` : "Sequence did not match. Check the place, order, gesture, and view.", { failedAttempts: upd.state.failedAttempts, remainingMs: upd.remainingMs, lockedUntilMs: upd.state.lockedUntilMs, nextFailureDelayMs: upd.nextFailureDelayMs, autoResetAtMs: upd.autoResetAtMs });
        }
        // Clear only the counter this browser was held to; trustDevice clears a trusted one.
        if (!device) {
          await db.prepare("UPDATE accounts SET failed_attempts = 0, locked_until_ms = 0, last_failure_ms = 0, updated_at_ms = ? WHERE id = ?").bind(nowMs, acct.id).run();
        }
        const trustCookie = await trustDevice("signin", acct.id, device);
        await appendAudit(acct.id, tenantId, username, "AUTH_SUCCESS", { durationMs: seq.durationMs });
        const refreshed = device ? acct : { ...acct, failed_attempts: 0, locked_until_ms: 0, last_failure_ms: 0, updated_at_ms: nowMs };
        const { sessionToken, csrfToken } = await issueSession(refreshed);
        return jsonResp(200, { authenticated: true, account: await toPublicAccount(refreshed), csrfToken }, isHttps, [
          formatCookie(sessName, sessionToken, { httpOnly: true, secure: isHttps, maxAgeSec: 1800 }),
          formatCookie(csrfName, csrfToken, { httpOnly: false, secure: isHttps, maxAgeSec: 1800 }),
          trustCookie,
        ]);
      }

      if (pathname === "/api/account/policy" && method === "POST") {
        verifyCsrf();
        const active = await getActiveSession();
        if (!active) throw new HttpError(401, "UNAUTHENTICATED", "Sign in before changing lockout policy.");
        const body = await readJsonBody(request);
        const profileId = validateProfileId(body.lockoutProfile);
        await db.prepare("UPDATE accounts SET lockout_profile = ?, updated_at_ms = ? WHERE id = ?").bind(profileId, nowMs, active.acct.id).run();
        await appendAudit(active.acct.id, active.acct.tenant_id, active.acct.username, "POLICY_UPDATE", { profile: profileId });
        return jsonResp(200, { account: await toPublicAccount({ ...active.acct, lockout_profile: profileId, updated_at_ms: nowMs }) }, isHttps);
      }

      if (pathname === "/api/account/rotate" && method === "POST") {
        verifyCsrf();
        const active = await getActiveSession();
        if (!active) throw new HttpError(401, "UNAUTHENTICATED", "Sign in before rotating your sequence.");
        const body = await readJsonBody(request);
        const curSeq = validateSequence(body.currentSequence);
        const newSeq = validateSequence(body.newSequence);
        const curEv = wasm.evaluateSequence(curSeq, active.acct.tenant_id, active.acct.username);
        if (!curEv.ok || !timingSafeEqualStr(await hashCommitment(curEv.commitmentHex, active.acct.kdf_salt_hex, pepperBytes), active.acct.verifier_hash_hex)) {
          throw new HttpError(401, "CURRENT_SEQUENCE_INVALID", "Current sequence did not match.");
        }
        const newEv = wasm.evaluateSequence(newSeq, active.acct.tenant_id, active.acct.username);
        const policy = LOCKOUT_PROFILES[active.acct.lockout_profile] || LOCKOUT_PROFILES.enterprise;
        if (!newEv.ok || newEv.effectiveMinBits < policy.minEffectiveBits) {
          throw new HttpError(422, "WEAK_SEQUENCE", `New sequence must reach at least ${policy.minEffectiveBits} effective bits.`);
        }
        const saltHex = randomHex(32);
        const verifier = await hashCommitment(newEv.commitmentHex, saltHex, pepperBytes);
        const metaEnc = await encryptJson({ enrolledDurationMs: newSeq.durationMs, uniqueNodes: newEv.uniqueNodes, uniqueVerbs: newEv.uniqueVerbs, uniqueSectors: newEv.uniqueSectors, uniqueHarmonics: newEv.uniqueHarmonics, uniqueItems: newEv.uniqueItems }, encBytes);
        await db.prepare("UPDATE accounts SET protocol = ?, scene_id = ?, use_cadence = ?, move_count = ?, effective_bits = ?, strength_tier = ?, kdf_salt_hex = ?, verifier_hash_hex = ?, metadata_enc = ?, failed_attempts = 0, locked_until_ms = 0, last_failure_ms = 0, updated_at_ms = ? WHERE id = ?")
          .bind(newSeq.protocol, newSeq.sceneId, newSeq.useCadence ? 1 : 0, newEv.moveCount, newEv.effectiveMinBits, newEv.strengthTier, saltHex, verifier, metaEnc, nowMs, active.acct.id).run();
        // Other browsers were trusted for the old journey, which may be why it is being changed.
        const device = await findDevice("signin", active.acct.id);
        await db.prepare("DELETE FROM trusted_devices WHERE account_id = ? AND scope = 'signin' AND token_hash_hex <> ?").bind(active.acct.id, device?.token_hash_hex ?? "").run();
        await appendAudit(active.acct.id, active.acct.tenant_id, active.acct.username, "ROTATE_SEQUENCE", { protocol: newSeq.protocol, moveCount: newEv.moveCount });
        const upd = await db.prepare("SELECT * FROM accounts WHERE id = ?").bind(active.acct.id).first();
        return jsonResp(200, { account: await toPublicAccount(upd) }, isHttps);
      }

      if (pathname === "/api/logout" && method === "POST") {
        verifyCsrf();
        const active = await getActiveSession();
        if (active) {
          await db.prepare("UPDATE sessions SET revoked = 1 WHERE account_id = ?").bind(active.acct.id).run();
          await appendAudit(active.acct.id, active.acct.tenant_id, active.acct.username, "LOGOUT", {});
        }
        return jsonResp(200, { authenticated: false }, isHttps, [
          formatCookie(sessName, "", { httpOnly: true, secure: isHttps, maxAgeSec: 0 }),
        ]);
      }

      if (pathname === "/api/account" && method === "DELETE") {
        verifyCsrf();
        const active = await getActiveSession();
        if (!active) throw new HttpError(401, "UNAUTHENTICATED", "Sign in before deleting an account.");
        if (!hasRecentJourney(active.sess)) throw reauthRequired();
        await db.batch([
          db.prepare("DELETE FROM generator_attempts WHERE account_id = ?").bind(active.acct.id),
          db.prepare("DELETE FROM generator_recovery_codes WHERE account_id = ?").bind(active.acct.id),
          db.prepare("DELETE FROM generator_configs WHERE account_id = ?").bind(active.acct.id),
          db.prepare("DELETE FROM sessions WHERE account_id = ?").bind(active.acct.id),
          db.prepare("DELETE FROM accounts WHERE id = ?").bind(active.acct.id),
        ]);
        await appendAudit(null, active.acct.tenant_id, active.acct.username, "ACCOUNT_DELETED", {});
        return jsonResp(200, { deleted: true }, isHttps, [
          formatCookie(sessName, "", { httpOnly: true, secure: isHttps, maxAgeSec: 0 }),
        ]);
      }

      if (pathname === "/api/generator/status" && method === "GET") {
        const active = await getActiveSession();
        if (!active) throw new HttpError(401, "UNAUTHENTICATED", "Sign in to view generator status.");
        return jsonResp(200, await getGeneratorStatus(active.acct), isHttps);
      }

      if (pathname === "/api/generator/export" && method === "GET") {
        const active = await getActiveSession();
        if (!active) throw new HttpError(401, "UNAUTHENTICATED", "Sign in to export generator settings.");
        const cfg = await db.prepare("SELECT * FROM generator_configs WHERE account_id = ? LIMIT 1").bind(active.acct.id).first();
        if (!cfg) throw new HttpError(404, "GENERATOR_NOT_CONFIGURED", "Password generator is not set up on this account.");
        return jsonResp(200, {
          schema: "pazzle-generator-export-v1",
          exportedAt: new Date(nowMs).toISOString(),
          tenantId: active.acct.tenant_id,
          username: active.acct.username,
          status: cfg.status,
          userSeedHex: cfg.user_seed_hex,
          seedMarker: wasm.seedMarker(cfg.user_seed_hex),
          kdf: { memoryKiB: Number(cfg.kdf_memory), passes: Number(cfg.kdf_passes), parallelism: Number(cfg.kdf_parallelism) },
          totpEnabled: Number(cfg.totp_enabled) === 1,
          recoveryNote: "Contains your public salt, visual marker, and derivation settings only. Does NOT contain your journey, TOTP secret, or the server's encrypted OPRF key.",
        }, isHttps);
      }

      if (pathname === "/api/generator/setup" && method === "POST") {
        verifyCsrf();
        const active = await getActiveSession();
        if (!active) throw new HttpError(401, "UNAUTHENTICATED", "Sign in before setting up the password generator.");
        const body = await readJsonBody(request);
        const enableTotp = body.enableTotp === true;
        const userSeedHex = randomHex(32);
        const oprfSeedEnc = await encryptJson({ oprfSeedHex: randomHex(32) }, encBytes);
        let totpSecretEnc = null;
        let totpSecretBase32 = null;
        let otpauthUri = null;
        let recoveryCodes = [];
        // Replacing an active generator's keys would silently lose every password made with them.
        // Each statement checks this itself, so a confirm running at the same time cannot slip in.
        const notActive = "NOT EXISTS (SELECT 1 FROM generator_configs WHERE account_id = ? AND status = 'active')";
        const stmts = [
          db.prepare(`DELETE FROM generator_attempts WHERE account_id = ? AND ${notActive}`).bind(active.acct.id, active.acct.id),
          db.prepare(`DELETE FROM generator_recovery_codes WHERE account_id = ? AND ${notActive}`).bind(active.acct.id, active.acct.id),
        ];
        if (enableTotp) {
          const sec = new Uint8Array(20);
          crypto.getRandomValues(sec);
          totpSecretBase32 = base32Encode(sec);
          totpSecretEnc = await encryptJson({ secretHex: bytesToHex(sec) }, encBytes);
          otpauthUri = buildOtpAuthUri(issuer, `${active.acct.username}@${active.acct.tenant_id}`, totpSecretBase32);
          recoveryCodes = generateRecoveryCodes(8);
        }
        stmts.push(
          db.prepare(`INSERT INTO generator_configs (account_id, tenant_id, username, status, user_seed_hex, oprf_seed_enc, verifier_hmac_hex, kdf_memory, kdf_passes, kdf_parallelism, totp_enabled, totp_secret_enc, totp_last_step, failed_attempts, locked_until_ms, last_failure_ms, created_at_ms, updated_at_ms) VALUES (?, ?, ?, 'pending', ?, ?, NULL, 65536, 3, 1, ?, ?, -1, 0, 0, 0, ?, ?) ON CONFLICT(account_id) DO UPDATE SET status='pending', user_seed_hex=excluded.user_seed_hex, oprf_seed_enc=excluded.oprf_seed_enc, verifier_hmac_hex=NULL, totp_enabled=excluded.totp_enabled, totp_secret_enc=excluded.totp_secret_enc, totp_last_step=-1, failed_attempts=0, locked_until_ms=0, last_failure_ms=0, updated_at_ms=excluded.updated_at_ms WHERE generator_configs.status <> 'active'`)
            .bind(active.acct.id, active.acct.tenant_id, active.acct.username, userSeedHex, oprfSeedEnc, enableTotp ? 1 : 0, totpSecretEnc, nowMs, nowMs),
        );
        for (const c of recoveryCodes) {
          const h = await hmacSha256Hex(pepperBytes, `recovery:${active.acct.id}:${normalizeRecovery(c)}`);
          stmts.push(db.prepare(`INSERT INTO generator_recovery_codes (account_id, code_hmac_hex, consumed, created_at_ms) SELECT ?, ?, 0, ? WHERE ${notActive}`).bind(active.acct.id, h, nowMs, active.acct.id));
        }
        await db.batch(stmts);
        const saved = await db.prepare("SELECT status FROM generator_configs WHERE account_id = ? LIMIT 1").bind(active.acct.id).first();
        if (saved?.status === "active") throw new HttpError(409, "GENERATOR_ACTIVE", "Your generator is already active. Turn it off before setting up a new one.");
        await appendAudit(active.acct.id, active.acct.tenant_id, active.acct.username, "GENERATOR_SETUP", { totpEnabled: enableTotp });
        return jsonResp(200, { status: "pending", userSeedHex, seedMarker: wasm.seedMarker(userSeedHex), kdf: { memoryKiB: 65536, passes: 3, parallelism: 1 }, totpEnabled: enableTotp, otpauthUri, totpSecretBase32, recoveryCodes }, isHttps);
      }

      if (pathname === "/api/generator/evaluate" && method === "POST") {
        verifyCsrf();
        const active = await getActiveSession();
        const body = await readJsonBody(request);
        const tenantId = normalizeTenant(body.tenantId ?? "");
        const username = normalizeUsername(body.username ?? "");
        const blinded = String(body.blindedElementHex || "").toLowerCase();
        if (!HEX_64_RE.test(blinded)) throw new HttpError(400, "INVALID_BLINDED_ELEMENT", "Blinded OPRF element must be 32 hex-encoded bytes.");
        const acct = await db.prepare("SELECT * FROM accounts WHERE tenant_id = ? AND username = ? LIMIT 1").bind(tenantId, username).first();
        const cfg = acct ? await db.prepare("SELECT * FROM generator_configs WHERE account_id = ? LIMIT 1").bind(acct.id).first() : null;
        if (!acct || !cfg || (cfg.status === "pending" && active?.acct.id !== acct.id)) {
          const decoySeed = await hmacSha256Hex(pepperBytes, `decoy-seed:${tenantId}:${username}`);
          const decoyOprf = await hmacSha256Hex(pepperBytes, `decoy-oprf:${tenantId}:${username}`);
          return jsonResp(200, { attemptId: randomHex(16), evaluatedElementHex: wasm.oprfEvaluate(decoyOprf, blinded), userSeedHex: decoySeed, seedMarker: wasm.seedMarker(decoySeed), kdf: { memoryKiB: 65536, passes: 3, parallelism: 1 } }, isHttps);
        }
        const policy = LOCKOUT_PROFILES[acct.lockout_profile] || LOCKOUT_PROFILES.enterprise;
        const lockedError = (lock) =>
          new HttpError(429, "GENERATOR_LOCKED", "Password generator is temporarily locked after repeated failed attempts.", { remainingMs: lock.remainingMs, lockedUntilMs: lock.state.lockedUntilMs, failedAttempts: lock.state.failedAttempts, autoResetAtMs: lock.autoResetAtMs });
        const device = await findDevice("generator", acct.id);
        const counterTable = device ? "trusted_devices" : "generator_configs";
        const counter = device ?? cfg;
        const lock = evalLockout(wasm, counter, policy, nowMs);
        if (lock.isLocked) throw lockedError(lock);

        const isSetup = cfg.status === "pending";
        const needsTotp = Number(cfg.totp_enabled) === 1 && Boolean(cfg.totp_secret_enc);
        const rawCode = typeof body.totpCode === "string" ? body.totpCode.trim() : "";
        if (needsTotp && !rawCode) throw new HttpError(401, "TOTP_REQUIRED", "Enter the 6-digit code from your authenticator app (or a recovery code) before generating.");

        // An active generator keeps this failure until /confirm proves the journey matched.
        const claim = needsTotp || !isSetup ? await claimAttempt(counterTable, counter, policy, lockedError) : null;
        if (claim?.autoResetApplied) {
          await appendAudit(acct.id, tenantId, username, "AUTO_RESET", { scope: "generator", reason: "quiet_window_elapsed" });
        }
        if (needsTotp) {
          const { secretHex } = await decryptJson(cfg.totp_secret_enc, encBytes);
          const tr = await verifyTotp(hexToBytes(secretHex), rawCode, nowMs, Number(cfg.totp_last_step));
          let mfaOk = false;
          if (tr.valid) {
            // Atomic step advance rejects concurrent identical TOTP codes in the same 30s window.
            const stepRow = await db.prepare("UPDATE generator_configs SET totp_last_step = ?, updated_at_ms = ? WHERE account_id = ? AND totp_last_step < ? RETURNING account_id").bind(tr.matchedStep, nowMs, acct.id, tr.matchedStep).first();
            mfaOk = Boolean(stepRow);
          } else {
            const norm = normalizeRecovery(rawCode);
            if (norm.length >= 12) {
              const rh = await hmacSha256Hex(pepperBytes, `recovery:${acct.id}:${norm}`);
              // Atomic single-use recovery code consumption prevents concurrent double-spend.
              const recRow = await db.prepare("UPDATE generator_recovery_codes SET consumed = 1, consumed_at_ms = ? WHERE id = (SELECT id FROM generator_recovery_codes WHERE account_id = ? AND code_hmac_hex = ? AND consumed = 0 LIMIT 1) AND consumed = 0 RETURNING id").bind(nowMs, acct.id, rh).first();
              if (recRow) {
                await appendAudit(acct.id, tenantId, username, "GENERATOR_RECOVERY_USED", {});
                mfaOk = true;
              }
            }
          }
          if (!mfaOk) {
            const upd = claim.claimed;
            await appendAudit(acct.id, tenantId, username, upd.isLocked ? "GENERATOR_LOCKOUT" : "GENERATOR_FAIL", { reason: "totp_invalid", failedAttempts: upd.state.failedAttempts });
            throw new HttpError(upd.isLocked ? 429 : 401, upd.isLocked ? "GENERATOR_LOCKED" : "TOTP_INVALID", upd.isLocked ? `Authenticator code rejected. Generator locked for ${Math.ceil(upd.remainingMs / 1000)}s.` : "Authenticator code is invalid or was already used.", { failedAttempts: upd.state.failedAttempts, remainingMs: upd.remainingMs, lockedUntilMs: upd.state.lockedUntilMs, nextFailureDelayMs: upd.nextFailureDelayMs, autoResetAtMs: upd.autoResetAtMs });
          }
          if (isSetup) {
            // Setup has no saved journey to guess, so a correct code gives the attempt back.
            const { failedAttempts, lockedUntilMs, lastFailureMs } = claim.claimed.state;
            await swapLockout(counterTable, { ...counter, failed_attempts: failedAttempts, locked_until_ms: lockedUntilMs, last_failure_ms: lastFailureMs }, claim.before);
          }
        }
        const { oprfSeedHex } = await decryptJson(cfg.oprf_seed_enc, encBytes);
        const evaluatedElementHex = wasm.oprfEvaluate(oprfSeedHex, blinded);
        const attemptId = randomHex(16);
        await db.prepare("INSERT INTO generator_attempts (attempt_id, account_id, tenant_id, username, is_setup, expires_at_ms, consumed, created_at_ms) VALUES (?, ?, ?, ?, ?, ?, 0, ?)").bind(attemptId, acct.id, tenantId, username, isSetup ? 1 : 0, nowMs + ATTEMPT_TTL_MS, nowMs).run();
        return jsonResp(200, { attemptId, evaluatedElementHex, userSeedHex: cfg.user_seed_hex, seedMarker: wasm.seedMarker(cfg.user_seed_hex), kdf: { memoryKiB: Number(cfg.kdf_memory), passes: Number(cfg.kdf_passes), parallelism: Number(cfg.kdf_parallelism) } }, isHttps);
      }

      if (pathname === "/api/generator/confirm" && method === "POST") {
        verifyCsrf();
        const active = await getActiveSession();
        const body = await readJsonBody(request);
        const tenantId = normalizeTenant(body.tenantId ?? "");
        const username = normalizeUsername(body.username ?? "");
        const attemptId = String(body.attemptId || "").toLowerCase();
        const verifierHex = String(body.verifierHex || "").toLowerCase();
        if (!HEX_32_RE.test(attemptId) || !HEX_64_RE.test(verifierHex)) throw new HttpError(400, "INVALID_CONFIRM", "Attempt ID or verifier format is invalid.");
        // Atomic single-statement attempt consume prevents concurrent confirm races.
        const att = await db.prepare("UPDATE generator_attempts SET consumed = 1 WHERE attempt_id = ? AND tenant_id = ? AND username = ? AND consumed = 0 AND expires_at_ms >= ? RETURNING *").bind(attemptId, tenantId, username, nowMs).first();
        if (!att) throw new HttpError(401, "VERIFIER_MISMATCH", "Journey did not match, or this generation attempt expired.");
        const acct = await db.prepare("SELECT * FROM accounts WHERE id = ? LIMIT 1").bind(att.account_id).first();
        const cfg = acct ? await db.prepare("SELECT * FROM generator_configs WHERE account_id = ? LIMIT 1").bind(acct.id).first() : null;
        if (!acct || !cfg) throw new HttpError(401, "VERIFIER_MISMATCH", "Generator configuration is no longer active.");
        const cand = await hmacSha256Hex(pepperBytes, `verifier:${acct.id}:${verifierHex}`);
        if (Number(att.is_setup) === 1) {
          if (active?.acct.id !== acct.id) throw new HttpError(401, "UNAUTHENTICATED", "Sign in to confirm generator setup.");
          // A new setup deletes earlier attempts, so requiring this attempt to still exist means the
          // keys being activated are the ones this journey was evaluated with.
          const activated = await db.prepare("UPDATE generator_configs SET status = 'active', verifier_hmac_hex = ?, failed_attempts = 0, locked_until_ms = 0, last_failure_ms = 0, updated_at_ms = ? WHERE account_id = ? AND status = 'pending' AND EXISTS (SELECT 1 FROM generator_attempts WHERE attempt_id = ?) RETURNING account_id").bind(cand, nowMs, acct.id, attemptId).first();
          if (!activated) throw new HttpError(409, "GENERATOR_ACTIVE", "This generator was already confirmed or set up again. Check it in Vault.");
          await appendAudit(acct.id, tenantId, username, "GENERATOR_ACTIVATED", { totpEnabled: Number(cfg.totp_enabled) === 1 });
          // Browsers trusted for an earlier generator have not proven this journey.
          await db.prepare("DELETE FROM trusted_devices WHERE account_id = ? AND scope = 'generator'").bind(acct.id).run();
          return jsonResp(200, { confirmed: true, activated: true }, isHttps, [await trustDevice("generator", acct.id, null)]);
        }
        const device = await findDevice("generator", acct.id);
        if (cfg.verifier_hmac_hex && timingSafeEqualStr(cand, cfg.verifier_hmac_hex)) {
          if (!device) {
            await db.prepare("UPDATE generator_configs SET failed_attempts = 0, locked_until_ms = 0, last_failure_ms = 0, updated_at_ms = ? WHERE account_id = ?").bind(nowMs, acct.id).run();
          }
          return jsonResp(200, { confirmed: true, activated: false }, isHttps, [await trustDevice("generator", acct.id, device)]);
        }
        const counter = device ?? cfg;
        const rem = Math.max(0, Number(counter.locked_until_ms) - nowMs);
        const locked = rem > 0;
        const policy = LOCKOUT_PROFILES[acct.lockout_profile] || LOCKOUT_PROFILES.enterprise;
        await appendAudit(acct.id, tenantId, username, locked ? "GENERATOR_LOCKOUT" : "GENERATOR_FAIL", { reason: "verifier_mismatch", failedAttempts: Number(counter.failed_attempts) });
        throw new HttpError(locked ? 429 : 401, locked ? "GENERATOR_LOCKED" : "VERIFIER_MISMATCH", locked ? `Journey did not match. Generator locked for ${Math.ceil(rem / 1000)}s.` : "Journey did not match your saved generator setup. Do not paste this password.", { failedAttempts: Number(counter.failed_attempts), remainingMs: rem, lockedUntilMs: Number(counter.locked_until_ms), nextFailureDelayMs: wasm.lockoutDelayMs(policy, Number(counter.failed_attempts) + 1), autoResetAtMs: Number(counter.last_failure_ms) > 0 ? Number(counter.last_failure_ms) + policy.autoResetQuietMs : null });
      }

      if (pathname === "/api/generator/disable" && method === "POST") {
        verifyCsrf();
        const active = await getActiveSession();
        if (!active) throw new HttpError(401, "UNAUTHENTICATED", "Sign in before turning off the generator.");
        // Canceling a pending setup loses nothing. An active generator needs a recent journey.
        const allowed = "(? = 1 OR NOT EXISTS (SELECT 1 FROM generator_configs WHERE account_id = ? AND status = 'active'))";
        const recent = hasRecentJourney(active.sess) ? 1 : 0;
        await db.batch([
          db.prepare(`DELETE FROM generator_attempts WHERE account_id = ? AND ${allowed}`).bind(active.acct.id, recent, active.acct.id),
          db.prepare(`DELETE FROM generator_recovery_codes WHERE account_id = ? AND ${allowed}`).bind(active.acct.id, recent, active.acct.id),
          db.prepare(`DELETE FROM generator_configs WHERE account_id = ? AND ${allowed}`).bind(active.acct.id, recent, active.acct.id),
        ]);
        if (!recent && (await db.prepare("SELECT status FROM generator_configs WHERE account_id = ? LIMIT 1").bind(active.acct.id).first())?.status === "active") {
          throw reauthRequired();
        }
        await appendAudit(active.acct.id, active.acct.tenant_id, active.acct.username, "GENERATOR_DISABLED", {});
        return jsonResp(200, { disabled: true }, isHttps);
      }

      return jsonResp(404, { error: "NOT_FOUND", message: "API route not found." }, isHttps);
    } catch (err) {
      if (err instanceof HttpError) {
        return jsonResp(err.status, { error: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) }, isHttps);
      }
      return jsonResp(500, { error: "INTERNAL_ERROR", message: "Unexpected server error." }, isHttps);
    }
  };
}
