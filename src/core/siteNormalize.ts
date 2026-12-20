export type OutputProfileId = "hex64" | "b64url43" | "strong32" | "alnum20";
export type SiteInputMode = "host" | "label";

export interface OutputProfileSpec {
  id: OutputProfileId;
  code: number;
  label: string;
  description: string;
  bits: number;
  truncated: boolean;
}

export const OUTPUT_PROFILES: readonly OutputProfileSpec[] = [
  {
    id: "hex64",
    code: 0,
    label: "Full BLAKE3 hash (64 hex)",
    description: "256 bits, default for passwords and API tokens.",
    bits: 256,
    truncated: false,
  },
  {
    id: "b64url43",
    code: 1,
    label: "Compact base64url (43 chars)",
    description: "Full 256-bit value without padding.",
    bits: 256,
    truncated: false,
  },
  {
    id: "strong32",
    code: 2,
    label: "Strong mixed (32 chars)",
    description: "About 209 bits; includes lower, upper, digit and symbol.",
    bits: 209.75,
    truncated: false,
  },
  {
    id: "alnum20",
    code: 3,
    label: "Letters and digits (20 chars)",
    description: "About 119 bits (below 128 bits).",
    bits: 119.08,
    truncated: true,
  },
];

const HOSTNAME_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;

function hasControlChar(s: string): boolean {
  for (let i = 0; i < s.length; i += 1) {
    const code = s.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export interface SiteNormalizationResult {
  ok: true;
  normalized: string;
  mode: SiteInputMode;
}

export interface SiteNormalizationError {
  ok: false;
  message: string;
}

/**
 * Normalize a site identifier before BLAKE3 derivation (ADR-0006).
 * - Host mode: lowercase ASCII, strip scheme, credentials, port, path, query, fragment, and leading `www.`.
 *   Does not perform public-suffix reduction.
 * - Label mode: trim, Unicode NFC, 1..128 characters, no control characters.
 */
export function normalizeSiteInput(
  raw: string,
  mode: SiteInputMode,
): SiteNormalizationResult | SiteNormalizationError {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, message: "Enter a site address or token label." };
  }
  if (mode === "label") {
    const nfc = trimmed.normalize("NFC");
    if (new TextEncoder().encode(nfc).length > 256) {
      return { ok: false, message: "Label must be 256 UTF-8 bytes or fewer." };
    }
    if (hasControlChar(nfc)) {
      return { ok: false, message: "Label cannot contain control characters." };
    }
    return { ok: true, normalized: nfc, mode };
  }
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
  let host: string;
  try {
    host = new URL(withScheme).hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return { ok: false, message: "Enter a valid website address or switch to Label mode." };
  }
  if (host.startsWith("www.") && host.length > 4) {
    host = host.slice(4);
  }
  if (host.length > 253 || !HOSTNAME_RE.test(host)) {
    return { ok: false, message: "Enter a valid website hostname (for example github.com)." };
  }
  return { ok: true, normalized: host, mode };
}

export function getProfileSpec(id: OutputProfileId): OutputProfileSpec {
  return OUTPUT_PROFILES.find((p) => p.id === id) ?? OUTPUT_PROFILES[0]!;
}
