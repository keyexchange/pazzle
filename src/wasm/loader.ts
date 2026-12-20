export interface MoveTuple {
  node: number;
  verb: number;
  sector: number;
  harmonic: number;
  cadence: number;
}

/** Wire protocol. 1 = legacy shape worlds (scenes 0..5), 2 = memory palaces (scenes 0..9). */
export type ProtocolVersion = 1 | 2;

/** Number of memory palaces (protocol 2 scenes). */
export const PALACE_COUNT = 10;
/** Number of legacy shape worlds (protocol 1 scenes). */
export const LEGACY_SCENE_COUNT = 6;

/** One memory-palace move: leave a thing at a station and make it do something. */
export interface PalaceMove {
  locus: number; // 0..23 station on the walk
  item: number; // 0..23 character or object from the palace
  action: number; // 0..5 Stand, Spin, Hop, Topple, Grow, Float
  view: number; // 0..7 camera vantage (4 quadrants x 2 heights)
  tint: number; // 0..3 Gold, Rose, Sea, Leaf
  cadence: number; // 0..2 brisk, steady, measured (0 for move 0 or rhythm off)
}

export interface WasmEntropyEvaluation {
  ok: true;
  commitmentHex: string;
  canonicalHex: string;
  moveCount: number;
  statesPerMove: number;
  combinatorialBits: number;
  effectiveMinBits: number;
  spaceLog10: number;
  effectiveSpaceLog10: number;
  equivAscii95Len: number;
  equivAlnum62Len: number;
  equivLower36Len: number;
  equivPin10Len: number;
  uniqueNodes: number;
  uniqueVerbs: number;
  uniqueSectors: number;
  uniqueHarmonics: number;
  /** Unique things placed (protocol 2). Always 0 for protocol 1. */
  uniqueItems: number;
  protocol: ProtocolVersion;
  onlineBreachProb100y: number;
  offlineCrackYearsLog10: number;
  strengthTier: "empty" | "weak" | "fair" | "good" | "strong" | "maximum";
}

export interface WasmEvalError {
  ok: false;
  errorCode: number;
}

export type WasmEvalResult = WasmEntropyEvaluation | WasmEvalError;

export interface WasmLockoutPolicy {
  graceAttempts: number;
  baseDelayMs: number;
  multiplier: number;
  maxDelayMs: number;
  autoResetQuietMs: number;
}

export interface WasmOprfBlind {
  stateHex: string;
  blindedHex: string;
}

export interface WasmDerivedOutput {
  profile: "hex64" | "b64url43" | "strong32" | "alnum20";
  output: string;
  fullBlake3Hex: string;
  profileBits: number;
  truncatedWarning: boolean;
  keyCheckWords: [string, string];
  keyCheckHex: string;
  verifierHex: string;
}

export interface WasmSeedMarker {
  palaceId: number;
  itemId: number;
  tintId: number;
  startStation: number;
  endStation: number;
  tagHex: string;
}

export interface WasmQrMatrix {
  width: number;
  modules: string;
}

export const OPRF_KEY_INFO_STR = "pazzle.org 2026 oprf key v1";

export function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
    throw new Error("Invalid hex string.");
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i]!.toString(16).padStart(2, "0");
  }
  return out;
}

interface PazzleWasmExports {
  pazzle_version_packed(): number;
  pazzle_states_per_move(): number;
  pazzle_combinatorial_bits(moveCount: number, useCadence: number): number;
  pazzle_quantize_sector(azimuthRad: number, elevationRad: number): number;
  pazzle_quantize_cadence(deltaMs: number): number;
  pazzle_lockout_delay_ms(
    graceAttempts: number,
    baseDelayMs: bigint,
    multiplier: number,
    maxDelayMs: bigint,
    failureNumber: number,
  ): bigint;
  pazzle_max_attempts(
    graceAttempts: number,
    baseDelayMs: bigint,
    multiplier: number,
    maxDelayMs: bigint,
    autoResetQuietMs: bigint,
    horizonSeconds: bigint,
  ): bigint;
  pazzle_input_clear(): void;
  pazzle_input_push(byte: number): void;
  pazzle_output_len(): number;
  pazzle_output_byte(index: number): number;
  pazzle_output_clear?(): void;
  pazzle_eval_payload(): number;
  pazzle_palace_states_per_move?(): number;
  pazzle_palace_combinatorial_bits?(moveCount: number, useCadence: number): number;
  pazzle_eval_palace_payload?(): number;
  pazzle_gen_oprf_blind?(): number;
  pazzle_gen_oprf_evaluate?(): number;
  pazzle_gen_oprf_finalize?(): number;
  pazzle_gen_argon2id?(): number;
  pazzle_gen_derive?(): number;
  pazzle_gen_seed_marker?(): number;
  pazzle_gen_qr?(): number;
  pazzle_gen_birthday_log10?(nLog10: number, bits: number): number;
}

interface SequenceIdentity {
  sceneId: number;
  useCadence: boolean;
  durationMs: number;
  tenantId: string;
  username: string;
}

/** Protocol 1 input: a shape-world sequence. `protocol` may be omitted. */
export interface LegacyEvaluateParams extends SequenceIdentity {
  protocol?: 1;
  moves: readonly MoveTuple[];
}

/** Protocol 2 input: a memory-palace journey. */
export interface PalaceEvaluateParams extends SequenceIdentity {
  protocol: 2;
  moves: readonly PalaceMove[];
}

export type EvaluateSequenceParams = LegacyEvaluateParams | PalaceEvaluateParams;

function isPalaceParams(params: EvaluateSequenceParams): params is PalaceEvaluateParams {
  return params.protocol === 2;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export class PazzleWasmEngine {
  private readonly exports: PazzleWasmExports;

  private constructor(exports: PazzleWasmExports) {
    this.exports = exports;
  }

  static async fromBytes(bytes: Uint8Array | ArrayBuffer): Promise<PazzleWasmEngine> {
    const buffer = bytes instanceof ArrayBuffer ? bytes : bytes.slice().buffer;
    const { instance } = await WebAssembly.instantiate(buffer, {});
    return new PazzleWasmEngine(instance.exports as unknown as PazzleWasmExports);
  }

  /** Instantiate synchronously from a pre-compiled module (used by Cloudflare Workers). */
  static fromModule(module: WebAssembly.Module): PazzleWasmEngine {
    const instance = new WebAssembly.Instance(module, {});
    return new PazzleWasmEngine(instance.exports as unknown as PazzleWasmExports);
  }

  versionString(): string {
    const packed = this.exports.pazzle_version_packed();
    const major = (packed >>> 16) & 0xff;
    const minor = (packed >>> 8) & 0xff;
    const patch = packed & 0xff;
    return `${major}.${minor}.${patch}`;
  }

  statesPerMove(protocol: ProtocolVersion = 1): number {
    if (protocol === 2) {
      return this.palaceExport("pazzle_palace_states_per_move")();
    }
    return this.exports.pazzle_states_per_move();
  }

  combinatorialBits(moveCount: number, useCadence: boolean, protocol: ProtocolVersion = 1): number {
    if (protocol === 2) {
      return this.palaceExport("pazzle_palace_combinatorial_bits")(moveCount, useCadence ? 1 : 0);
    }
    return this.exports.pazzle_combinatorial_bits(moveCount, useCadence ? 1 : 0);
  }

  /** True when the loaded WASM build understands protocol 2 journeys. */
  supportsPalaces(): boolean {
    return typeof this.exports.pazzle_eval_palace_payload === "function";
  }

  /** True when the loaded WASM build includes the 2.1.0 password generator primitives. */
  supportsGenerator(): boolean {
    return typeof this.exports.pazzle_gen_derive === "function";
  }

  private runJsonOp<T extends { ok: true }>(
    name:
      | "pazzle_gen_oprf_blind"
      | "pazzle_gen_oprf_evaluate"
      | "pazzle_gen_oprf_finalize"
      | "pazzle_gen_argon2id"
      | "pazzle_gen_derive"
      | "pazzle_gen_seed_marker"
      | "pazzle_gen_qr",
    payload: Uint8Array,
    wipeAfter: boolean,
  ): T {
    const fn = this.exports[name];
    if (typeof fn !== "function") {
      throw new Error("The core engine is out of date. Reload the page to use the password generator.");
    }
    this.exports.pazzle_input_clear();
    for (let i = 0; i < payload.length; i += 1) {
      this.exports.pazzle_input_push(payload[i]!);
    }
    fn.call(this.exports);
    const outLen = this.exports.pazzle_output_len();
    const outBytes = new Uint8Array(outLen);
    for (let i = 0; i < outLen; i += 1) {
      outBytes[i] = this.exports.pazzle_output_byte(i) & 0xff;
    }
    if (wipeAfter) {
      this.exports.pazzle_output_clear?.();
    }
    const text = textDecoder.decode(outBytes);
    if (wipeAfter) {
      outBytes.fill(0);
    }
    const parsed = JSON.parse(text) as T | WasmEvalError;
    if (!parsed.ok) {
      throw new Error(`Generator operation failed (code ${parsed.errorCode}).`);
    }
    return parsed;
  }

  oprfBlind(inputBytes: Uint8Array, blindSeed64: Uint8Array): WasmOprfBlind {
    const buf = new Uint8Array(64 + inputBytes.length);
    buf.set(blindSeed64.subarray(0, 64), 0);
    buf.set(inputBytes, 64);
    try {
      const res = this.runJsonOp<{ ok: true } & WasmOprfBlind>("pazzle_gen_oprf_blind", buf, true);
      return { stateHex: res.stateHex, blindedHex: res.blindedHex };
    } finally {
      buf.fill(0);
    }
  }

  oprfEvaluate(seedHex: string, blindedHex: string, info = OPRF_KEY_INFO_STR): string {
    const seed = hexToBytes(seedHex);
    const blinded = hexToBytes(blindedHex);
    if (seed.length !== 32 || blinded.length !== 32) {
      throw new Error("Generator operation failed (code 20).");
    }
    const infoBytes = textEncoder.encode(info);
    const buf = new Uint8Array(seed.length + blinded.length + infoBytes.length);
    buf.set(seed, 0);
    buf.set(blinded, seed.length);
    buf.set(infoBytes, seed.length + blinded.length);
    try {
      const res = this.runJsonOp<{ ok: true; evaluatedHex: string }>("pazzle_gen_oprf_evaluate", buf, true);
      return res.evaluatedHex;
    } finally {
      seed.fill(0);
      buf.fill(0);
    }
  }

  oprfFinalize(inputBytes: Uint8Array, stateHex: string, evaluatedHex: string): string {
    const state = hexToBytes(stateHex);
    const evaluated = hexToBytes(evaluatedHex);
    const buf = new Uint8Array(2 + state.length + evaluated.length + inputBytes.length);
    new DataView(buf.buffer).setUint16(0, state.length, false);
    buf.set(state, 2);
    buf.set(evaluated, 2 + state.length);
    buf.set(inputBytes, 2 + state.length + evaluated.length);
    try {
      const res = this.runJsonOp<{ ok: true; oprfOutHex: string }>("pazzle_gen_oprf_finalize", buf, true);
      return res.oprfOutHex;
    } finally {
      state.fill(0);
      buf.fill(0);
    }
  }

  argon2idRoot(
    oprfOutHex: string,
    saltHex: string,
    params: { memoryKiB: number; passes: number; parallelism: number },
  ): string {
    const pwd = hexToBytes(oprfOutHex);
    const salt = hexToBytes(saltHex);
    const buf = new Uint8Array(13 + salt.length + pwd.length);
    const view = new DataView(buf.buffer);
    view.setUint32(0, params.memoryKiB >>> 0, false);
    view.setUint32(4, params.passes >>> 0, false);
    view.setUint32(8, params.parallelism >>> 0, false);
    buf[12] = salt.length & 0xff;
    buf.set(salt, 13);
    buf.set(pwd, 13 + salt.length);
    try {
      const res = this.runJsonOp<{ ok: true; rootHex: string }>("pazzle_gen_argon2id", buf, true);
      return res.rootHex;
    } finally {
      pwd.fill(0);
      buf.fill(0);
    }
  }

  deriveSiteOutput(
    rootHex: string,
    site: string,
    counter: number,
    profileCode: number,
  ): WasmDerivedOutput {
    const root = hexToBytes(rootHex);
    if (root.length !== 32) {
      throw new Error("Generator operation failed (code 51).");
    }
    const siteBytes = textEncoder.encode(site);
    const buf = new Uint8Array(37 + siteBytes.length);
    buf.set(root.subarray(0, 32), 0);
    new DataView(buf.buffer).setUint32(32, counter >>> 0, false);
    buf[36] = profileCode & 0xff;
    buf.set(siteBytes, 37);
    try {
      const res = this.runJsonOp<{ ok: true } & WasmDerivedOutput>("pazzle_gen_derive", buf, true);
      return {
        profile: res.profile,
        output: res.output,
        fullBlake3Hex: res.fullBlake3Hex,
        profileBits: res.profileBits,
        truncatedWarning: res.truncatedWarning,
        keyCheckWords: res.keyCheckWords,
        keyCheckHex: res.keyCheckHex,
        verifierHex: res.verifierHex,
      };
    } finally {
      root.fill(0);
      buf.fill(0);
    }
  }

  deriveSeedMarker(userSeedHex: string): WasmSeedMarker {
    const seed = hexToBytes(userSeedHex);
    const res = this.runJsonOp<{ ok: true } & WasmSeedMarker>("pazzle_gen_seed_marker", seed, false);
    return {
      palaceId: res.palaceId,
      itemId: res.itemId,
      tintId: res.tintId,
      startStation: res.startStation,
      endStation: res.endStation,
      tagHex: res.tagHex,
    };
  }

  encodeQrMatrix(text: string): WasmQrMatrix {
    const data = textEncoder.encode(text);
    const res = this.runJsonOp<{ ok: true } & WasmQrMatrix>("pazzle_gen_qr", data, true);
    return { width: res.width, modules: res.modules };
  }

  birthdayBoundLog10(nLog10: number, bits: number): number {
    const fn = this.exports.pazzle_gen_birthday_log10;
    if (typeof fn !== "function") {
      throw new Error("The core engine is out of date. Reload the page to see collision bounds.");
    }
    return fn.call(this.exports, nLog10, bits);
  }

  private palaceExport<K extends "pazzle_palace_states_per_move" | "pazzle_palace_combinatorial_bits" | "pazzle_eval_palace_payload">(
    name: K,
  ): NonNullable<PazzleWasmExports[K]> {
    const fn = this.exports[name];
    if (typeof fn !== "function") {
      throw new Error("This version of the strength engine cannot check memory-palace journeys. Reload the page to get the current version.");
    }
    return fn.bind(this.exports) as NonNullable<PazzleWasmExports[K]>;
  }

  quantizeCameraSector(azimuthRad: number, elevationRad: number): number {
    return this.exports.pazzle_quantize_sector(azimuthRad, elevationRad);
  }

  quantizeCadenceMs(deltaMs: number): number {
    return this.exports.pazzle_quantize_cadence(Math.max(0, Math.floor(deltaMs)));
  }

  lockoutDelayMs(policy: WasmLockoutPolicy, failureNumber: number): number {
    const result = this.exports.pazzle_lockout_delay_ms(
      policy.graceAttempts,
      BigInt(policy.baseDelayMs),
      policy.multiplier,
      BigInt(policy.maxDelayMs),
      failureNumber,
    );
    return Number(result);
  }

  maxAttemptsInSeconds(policy: WasmLockoutPolicy, horizonSeconds: number): number {
    const result = this.exports.pazzle_max_attempts(
      policy.graceAttempts,
      BigInt(policy.baseDelayMs),
      policy.multiplier,
      BigInt(policy.maxDelayMs),
      BigInt(policy.autoResetQuietMs),
      BigInt(horizonSeconds),
    );
    return Number(result);
  }

  evaluateSequence(params: EvaluateSequenceParams): WasmEvalResult {
    const palace = isPalaceParams(params);
    const moveWidth = palace ? 6 : 5;
    const tenantBytes = textEncoder.encode(params.tenantId);
    const userBytes = textEncoder.encode(params.username);
    const totalLen = 11 + tenantBytes.length + userBytes.length + params.moves.length * moveWidth;
    const payload = new Uint8Array(totalLen);
    const view = new DataView(payload.buffer);

    let offset = 0;
    payload[offset++] = params.sceneId & 0xff;
    payload[offset++] = params.useCadence ? 1 : 0;
    view.setUint32(offset, Math.max(0, Math.floor(params.durationMs)) >>> 0, false);
    offset += 4;
    view.setUint16(offset, tenantBytes.length, false);
    offset += 2;
    payload.set(tenantBytes, offset);
    offset += tenantBytes.length;
    view.setUint16(offset, userBytes.length, false);
    offset += 2;
    payload.set(userBytes, offset);
    offset += userBytes.length;
    payload[offset++] = params.moves.length & 0xff;

    if (isPalaceParams(params)) {
      for (const m of params.moves) {
        payload[offset++] = m.locus & 0xff;
        payload[offset++] = m.item & 0xff;
        payload[offset++] = m.action & 0xff;
        payload[offset++] = m.view & 0xff;
        payload[offset++] = m.tint & 0xff;
        payload[offset++] = m.cadence & 0xff;
      }
    } else {
      for (const m of params.moves) {
        payload[offset++] = m.node & 0xff;
        payload[offset++] = m.verb & 0xff;
        payload[offset++] = m.sector & 0xff;
        payload[offset++] = m.harmonic & 0xff;
        payload[offset++] = m.cadence & 0xff;
      }
    }

    // Resolve the entry point before touching the input buffer so an old build fails cleanly.
    const evaluate = palace
      ? this.palaceExport("pazzle_eval_palace_payload")
      : this.exports.pazzle_eval_payload.bind(this.exports);

    this.exports.pazzle_input_clear();
    for (let i = 0; i < payload.length; i += 1) {
      this.exports.pazzle_input_push(payload[i]!);
    }

    evaluate();
    const outLen = this.exports.pazzle_output_len();
    const outBytes = new Uint8Array(outLen);
    for (let i = 0; i < outLen; i += 1) {
      outBytes[i] = this.exports.pazzle_output_byte(i) & 0xff;
    }

    const parsed = JSON.parse(textDecoder.decode(outBytes)) as WasmEvalResult;
    if (parsed.ok) {
      // Builds before 2.0.0 do not report these two fields; they only speak protocol 1.
      parsed.protocol ??= 1;
      parsed.uniqueItems ??= 0;
    }
    return parsed;
  }
}
