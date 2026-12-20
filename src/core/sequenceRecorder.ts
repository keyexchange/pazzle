import type { PalaceSequencePayload, SequencePayload } from "../types.ts";
import type { MoveTuple, PalaceMove, PazzleWasmEngine, WasmEntropyEvaluation } from "../wasm/loader.ts";

export const MAX_SEQUENCE_DURATION_MS = 10_000;
export const MIN_SEQUENCE_MOVES = 6;
export const MAX_SEQUENCE_MOVES = 16;

export interface RecorderState {
  sceneId: number;
  useCadence: boolean;
  startedAtMs: number | null;
  lastMoveAtMs: number | null;
  elapsedMs: number;
  moves: MoveTuple[];
  expired: boolean;
}

export interface RecordMoveResult {
  accepted: boolean;
  reason?: string;
  state: RecorderState;
  evaluation: WasmEntropyEvaluation | null;
}

export class SequenceRecorder {
  private sceneId: number;
  private useCadence: boolean;
  private startedAtMs: number | null = null;
  private lastMoveAtMs: number | null = null;
  private moves: MoveTuple[] = [];
  private expired = false;
  private readonly wasm: PazzleWasmEngine;
  private readonly now: () => number;

  constructor(wasm: PazzleWasmEngine, initialSceneId = 0, useCadence = false, now = () => Date.now()) {
    this.wasm = wasm;
    this.sceneId = initialSceneId;
    this.useCadence = useCadence;
    this.now = now;
  }

  setScene(sceneId: number): RecorderState {
    this.sceneId = sceneId;
    return this.reset();
  }

  setUseCadence(useCadence: boolean): RecorderState {
    this.useCadence = useCadence;
    return this.snapshot();
  }

  reset(): RecorderState {
    this.startedAtMs = null;
    this.lastMoveAtMs = null;
    this.moves = [];
    this.expired = false;
    return this.snapshot();
  }

  undoLast(): RecorderState {
    if (this.moves.length === 0) {
      return this.snapshot();
    }
    this.moves.pop();
    if (this.moves.length === 0) {
      this.startedAtMs = null;
      this.lastMoveAtMs = null;
      this.expired = false;
    }
    return this.snapshot();
  }

  recordMove(input: {
    node: number;
    verb: number;
    sector: number;
    harmonic: number;
    tenantId?: string;
    username?: string;
  }): RecordMoveResult {
    const currentMs = this.now();
    if (this.moves.length >= MAX_SEQUENCE_MOVES) {
      return {
        accepted: false,
        reason: `Maximum of ${MAX_SEQUENCE_MOVES} moves reached.`,
        state: this.snapshot(currentMs),
        evaluation: this.evaluateCurrent(input.tenantId ?? "default-org", input.username ?? "preview-user", currentMs),
      };
    }

    if (this.startedAtMs === null) {
      this.startedAtMs = currentMs;
    }
    const elapsed = currentMs - this.startedAtMs;
    if (elapsed > MAX_SEQUENCE_DURATION_MS) {
      this.expired = true;
      return {
        accepted: false,
        reason: "10-second sequence window elapsed. Reset to record a fresh sequence.",
        state: this.snapshot(currentMs),
        evaluation: null,
      };
    }

    const delta = this.lastMoveAtMs === null ? 0 : Math.max(0, currentMs - this.lastMoveAtMs);
    const cadence = this.moves.length === 0 ? 0 : this.wasm.quantizeCadenceMs(delta);
    this.lastMoveAtMs = currentMs;

    this.moves.push({
      node: input.node,
      verb: input.verb,
      sector: input.sector,
      harmonic: input.harmonic,
      cadence,
    });

    const state = this.snapshot(currentMs);
    const evaluation = this.evaluateCurrent(
      input.tenantId ?? "default-org",
      input.username ?? "preview-user",
      currentMs,
    );
    return { accepted: true, state, evaluation };
  }

  evaluateCurrent(tenantId: string, username: string, atMs = this.now()): WasmEntropyEvaluation | null {
    if (this.moves.length < MIN_SEQUENCE_MOVES) {
      return null;
    }
    const durationMs = Math.min(
      MAX_SEQUENCE_DURATION_MS,
      Math.max(0, atMs - (this.startedAtMs as number)),
    );
    const res = this.wasm.evaluateSequence({
      sceneId: this.sceneId,
      useCadence: this.useCadence,
      durationMs,
      tenantId,
      username,
      moves: this.moves,
    });
    return res.ok ? res : null;
  }

  toPayload(atMs = this.now()): SequencePayload {
    const durationMs = this.startedAtMs === null ? 0 : Math.max(0, atMs - this.startedAtMs);
    return {
      sceneId: this.sceneId,
      useCadence: this.useCadence,
      durationMs: Math.min(MAX_SEQUENCE_DURATION_MS, durationMs),
      moves: this.moves.map((m) => ({ ...m })),
    };
  }

  snapshot(atMs = this.now()): RecorderState {
    const elapsedMs = this.startedAtMs === null ? 0 : Math.max(0, atMs - this.startedAtMs);
    const expired = this.expired || (this.startedAtMs !== null && elapsedMs > MAX_SEQUENCE_DURATION_MS);
    return {
      sceneId: this.sceneId,
      useCadence: this.useCadence,
      startedAtMs: this.startedAtMs,
      lastMoveAtMs: this.lastMoveAtMs,
      elapsedMs,
      moves: this.moves.map((m) => ({ ...m })),
      expired,
    };
  }
}

export interface PalaceRecorderState {
  sceneId: number;
  useCadence: boolean;
  /** Timed runs (practice, enroll, sign-in) stop after 10 seconds. Study is untimed. */
  timed: boolean;
  startedAtMs: number | null;
  lastMoveAtMs: number | null;
  elapsedMs: number;
  moves: PalaceMove[];
  expired: boolean;
}

export interface PalaceMoveInput {
  locus: number;
  item: number;
  action: number;
  view: number;
  tint: number;
  tenantId?: string;
  username?: string;
}

export interface RecordPalaceMoveResult {
  accepted: boolean;
  reason?: string;
  state: PalaceRecorderState;
  evaluation: WasmEntropyEvaluation | null;
}

/** Records a memory-palace journey (protocol 2). */
export class PalaceRecorder {
  private sceneId: number;
  private useCadence: boolean;
  private timed: boolean;
  private startedAtMs: number | null = null;
  private lastMoveAtMs: number | null = null;
  private moves: PalaceMove[] = [];
  private expired = false;
  private readonly wasm: PazzleWasmEngine;
  private readonly now: () => number;

  constructor(wasm: PazzleWasmEngine, palaceId = 0, useCadence = false, timed = false, now = () => Date.now()) {
    this.wasm = wasm;
    this.sceneId = palaceId;
    this.useCadence = useCadence;
    this.timed = timed;
    this.now = now;
  }

  setPalace(palaceId: number): PalaceRecorderState {
    this.sceneId = palaceId;
    return this.reset();
  }

  setUseCadence(useCadence: boolean): PalaceRecorderState {
    this.useCadence = useCadence;
    return this.snapshot();
  }

  setTimed(timed: boolean): PalaceRecorderState {
    this.timed = timed;
    return this.reset();
  }

  reset(): PalaceRecorderState {
    this.startedAtMs = null;
    this.lastMoveAtMs = null;
    this.moves = [];
    this.expired = false;
    return this.snapshot();
  }

  undoLast(): PalaceRecorderState {
    this.moves.pop();
    if (this.moves.length === 0) {
      this.startedAtMs = null;
      this.lastMoveAtMs = null;
      this.expired = false;
    }
    return this.snapshot();
  }

  recordMove(input: PalaceMoveInput): RecordPalaceMoveResult {
    const currentMs = this.now();
    const tenant = input.tenantId ?? "default-org";
    const user = input.username ?? "preview-user";
    if (this.moves.length >= MAX_SEQUENCE_MOVES) {
      return {
        accepted: false,
        reason: `A journey has at most ${MAX_SEQUENCE_MOVES} moves.`,
        state: this.snapshot(currentMs),
        evaluation: this.evaluateCurrent(tenant, user, currentMs),
      };
    }
    if (this.startedAtMs === null) {
      this.startedAtMs = currentMs;
    }
    if (this.timed && currentMs - this.startedAtMs > MAX_SEQUENCE_DURATION_MS) {
      this.expired = true;
      return {
        accepted: false,
        reason: "The 10 seconds ran out. Press Start over to try again.",
        state: this.snapshot(currentMs),
        evaluation: null,
      };
    }
    const delta = this.lastMoveAtMs === null ? 0 : Math.max(0, currentMs - this.lastMoveAtMs);
    const cadence = this.moves.length === 0 || !this.useCadence ? 0 : this.wasm.quantizeCadenceMs(delta);
    this.lastMoveAtMs = currentMs;
    this.moves.push({
      locus: input.locus,
      item: input.item,
      action: input.action,
      view: input.view,
      tint: input.tint,
      cadence,
    });
    return {
      accepted: true,
      state: this.snapshot(currentMs),
      evaluation: this.evaluateCurrent(tenant, user, currentMs),
    };
  }

  evaluateCurrent(tenantId: string, username: string, atMs = this.now()): WasmEntropyEvaluation | null {
    if (this.moves.length < MIN_SEQUENCE_MOVES) {
      return null;
    }
    const res = this.wasm.evaluateSequence({
      protocol: 2,
      sceneId: this.sceneId,
      useCadence: this.useCadence,
      durationMs: this.durationAt(atMs),
      tenantId,
      username,
      moves: this.moves,
    });
    return res.ok ? res : null;
  }

  toPayload(atMs = this.now()): PalaceSequencePayload {
    return {
      protocol: 2,
      sceneId: this.sceneId,
      useCadence: this.useCadence,
      durationMs: this.durationAt(atMs),
      moves: this.moves.map((m) => ({ ...m })),
    };
  }

  snapshot(atMs = this.now()): PalaceRecorderState {
    const elapsedMs = this.startedAtMs === null ? 0 : Math.max(0, atMs - this.startedAtMs);
    const expired = this.expired || (this.timed && this.startedAtMs !== null && elapsedMs > MAX_SEQUENCE_DURATION_MS);
    return {
      sceneId: this.sceneId,
      useCadence: this.useCadence,
      timed: this.timed,
      startedAtMs: this.startedAtMs,
      lastMoveAtMs: this.lastMoveAtMs,
      elapsedMs,
      moves: this.moves.map((m) => ({ ...m })),
      expired,
    };
  }

  private durationAt(atMs: number): number {
    const raw = this.startedAtMs === null ? 0 : Math.max(0, atMs - this.startedAtMs);
    return Math.min(MAX_SEQUENCE_DURATION_MS, raw);
  }
}
