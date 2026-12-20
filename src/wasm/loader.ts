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
  pazzle_eval_payload(): number;
  pazzle_palace_states_per_move?(): number;
  pazzle_palace_combinatorial_bits?(moveCount: number, useCadence: number): number;
  pazzle_eval_palace_payload?(): number;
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
