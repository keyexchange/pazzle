import type { SequencePayload } from "../types.ts";
import type { MoveTuple, PazzleWasmEngine, WasmEntropyEvaluation } from "../wasm/loader.ts";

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
  private times: number[] = [];
  private study = false;
  private readonly wasm: PazzleWasmEngine;
  private readonly now: () => number;

  constructor(wasm: PazzleWasmEngine, initialSceneId = 0, useCadence = false, now = () => Date.now()) {
    this.wasm = wasm;
    this.sceneId = initialSceneId;
    this.useCadence = useCadence;
    this.now = now;
  }

  setStudy(enabled: boolean): void {
    this.study = enabled;
    this.reset();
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
    this.times = [];
    this.expired = false;
    return this.snapshot();
  }

  undoLast(): RecorderState {
    if (this.moves.length === 0) {
      return this.snapshot();
    }
    this.moves.pop();
    this.times.pop();
    this.lastMoveAtMs = this.times.at(-1) ?? null;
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
    if (!this.study && elapsed > MAX_SEQUENCE_DURATION_MS) {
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
    this.times.push(currentMs);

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

  toPayload(): SequencePayload {
    // Time the performance, not the time spent reading the review panel.
    const durationMs = this.startedAtMs === null ? 0 : Math.max(0, this.lastMoveAtMs! - this.startedAtMs);
    return {
      sceneId: this.sceneId,
      useCadence: this.useCadence,
      durationMs,
      moves: this.moves.map((m) => ({ ...m })),
    };
  }

  snapshot(atMs = this.now()): RecorderState {
    const elapsedMs = this.startedAtMs === null ? 0 : Math.max(0, atMs - this.startedAtMs);
    const expired = this.expired || !this.study && (this.startedAtMs !== null && elapsedMs > MAX_SEQUENCE_DURATION_MS);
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
