export interface MoveTuple {
  node: number;
  verb: number;
  sector: number;
  harmonic: number;
  cadence: number;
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

  statesPerMove(): number {
    return this.exports.pazzle_states_per_move();
  }

  combinatorialBits(moveCount: number, useCadence: boolean): number {
    return this.exports.pazzle_combinatorial_bits(moveCount, useCadence ? 1 : 0);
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

  evaluateSequence(params: {
    sceneId: number;
    useCadence: boolean;
    durationMs: number;
    tenantId: string;
    username: string;
    moves: readonly MoveTuple[];
  }): WasmEvalResult {
    const tenantBytes = textEncoder.encode(params.tenantId);
    const userBytes = textEncoder.encode(params.username);
    const totalLen = 11 + tenantBytes.length + userBytes.length + params.moves.length * 5;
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

    for (const m of params.moves) {
      payload[offset++] = m.node & 0xff;
      payload[offset++] = m.verb & 0xff;
      payload[offset++] = m.sector & 0xff;
      payload[offset++] = m.harmonic & 0xff;
      payload[offset++] = m.cadence & 0xff;
    }

    this.exports.pazzle_input_clear();
    for (let i = 0; i < payload.length; i += 1) {
      this.exports.pazzle_input_push(payload[i]!);
    }

    this.exports.pazzle_eval_payload();
    const outLen = this.exports.pazzle_output_len();
    const outBytes = new Uint8Array(outLen);
    for (let i = 0; i < outLen; i += 1) {
      outBytes[i] = this.exports.pazzle_output_byte(i) & 0xff;
    }

    return JSON.parse(textDecoder.decode(outBytes)) as WasmEvalResult;
  }
}
