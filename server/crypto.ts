import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export interface Argon2Params {
  memory: number; // KiB
  passes: number;
  parallelism: number;
  tagLength: number;
}

export const DEFAULT_ARGON2_PARAMS: Argon2Params = {
  memory: 65_536, // 64 MiB
  passes: 3,
  parallelism: 1,
  tagLength: 32,
};

export interface SecretConfig {
  pepperKey: Buffer;
  encryptionKey: Buffer;
  argon2: Argon2Params;
}

/**
 * Resolve a 32-byte key from environment variable (hex), or a mode-0600 file,
 * or generate a cryptographically random ephemeral key with a loud warning.
 * Never falls back to a hardcoded string.
 */
export function resolveKeyMaterial(
  envVarName: string,
  keyFilePath: string | null,
  logger: (msg: string) => void = console.warn,
): Buffer {
  const fromEnv = process.env[envVarName];
  if (fromEnv && /^[0-9a-fA-F]{64}$/.test(fromEnv.trim())) {
    return Buffer.from(fromEnv.trim(), "hex");
  }
  if (keyFilePath) {
    const resolved = path.resolve(keyFilePath);
    if (fs.existsSync(resolved)) {
      const content = fs.readFileSync(resolved, "utf8").trim();
      if (/^[0-9a-fA-F]{64}$/.test(content)) {
        return Buffer.from(content, "hex");
      }
    }
    const generated = crypto.randomBytes(32);
    fs.mkdirSync(path.dirname(resolved), { recursive: true, mode: 0o700 });
    fs.writeFileSync(resolved, generated.toString("hex") + "\n", { mode: 0o600 });
    return generated;
  }
  logger(`Generating ephemeral ${envVarName}; set ${envVarName} in production.`);
  return crypto.randomBytes(32);
}

export function randomHex(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function sha256Hex(input: string | Buffer): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

interface NodeArgon2Options {
  message: Buffer;
  nonce: Buffer;
  passes: number;
  memory: number;
  parallelism: number;
  tagLength: number;
}

const argon2SyncFn = (
  crypto as unknown as {
    argon2Sync(algorithm: "argon2id", options: NodeArgon2Options): Buffer;
  }
).argon2Sync;

/**
 * Derive a server-peppered Argon2id credential verifier from a WASM commitment hex digest.
 */
export function hashCommitment(
  commitmentHex: string,
  saltHex: string,
  pepperKey: Buffer,
  params: Argon2Params = DEFAULT_ARGON2_PARAMS,
): string {
  const peppered = crypto
    .createHmac("sha256", pepperKey)
    .update(Buffer.from(commitmentHex, "hex"))
    .digest();
  const derived = argon2SyncFn("argon2id", {
    message: peppered,
    nonce: Buffer.from(saltHex, "hex"),
    passes: params.passes,
    memory: params.memory,
    parallelism: params.parallelism,
    tagLength: params.tagLength,
  });
  return derived.toString("hex");
}

/**
 * Constant-time verification of a candidate commitment against stored salt and Argon2id hash.
 */
export function verifyCommitment(
  commitmentHex: string,
  saltHex: string,
  storedHashHex: string,
  pepperKey: Buffer,
  params: Argon2Params = DEFAULT_ARGON2_PARAMS,
): boolean {
  const candidateHex = hashCommitment(commitmentHex, saltHex, pepperKey, params);
  const a = Buffer.from(candidateHex, "hex");
  const b = Buffer.from(storedHashHex, "hex");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Constant-time UTF-8 string comparison for CSRF tokens and secrets.
 */
export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/** Compute HMAC-SHA256 hex digest with a key (used for generator verifiers, recovery codes, and decoys). */
export function hmacSha256Hex(key: Buffer, message: string | Buffer): string {
  return crypto.createHmac("sha256", key).update(message).digest("hex");
}

/**
 * Authenticated AES-256-GCM encryption for stored account metadata.
 */
export function encryptMetadata(payload: Record<string, unknown>, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}.${tag.toString("hex")}.${ciphertext.toString("hex")}`;
}

export function decryptMetadata(envelope: string, key: Buffer): Record<string, unknown> {
  const parts = envelope.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted metadata envelope");
  }
  const [ivHex, tagHex, ctHex] = parts as [string, string, string];
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(ctHex, "hex")),
    decipher.final(),
  ]);
  return JSON.parse(plaintext.toString("utf8")) as Record<string, unknown>;
}
