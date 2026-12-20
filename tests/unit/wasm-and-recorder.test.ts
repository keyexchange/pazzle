import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { MAX_SEQUENCE_DURATION_MS, SequenceRecorder } from "../../src/core/sequenceRecorder.ts";
import { SCENE_CATALOG, getSceneById } from "../../src/scenes/catalog.ts";
import { formatDurationMs, formatScientificLog10 } from "../../src/ui/dom.ts";
import { PazzleWasmEngine, type MoveTuple } from "../../src/wasm/loader.ts";

let wasm: PazzleWasmEngine;

function makeDiverseMoves(count = 8): MoveTuple[] {
  return Array.from({ length: count }, (_, i) => ({
    node: (i * 7 + 1) % 24,
    verb: i % 6,
    sector: (i * 3) % 8,
    harmonic: i % 4,
    cadence: i === 0 ? 0 : i % 3,
  }));
}

beforeAll(async () => {
  const bytes = fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm"));
  wasm = await PazzleWasmEngine.fromBytes(bytes);
});

describe("PazzleWasmEngine (Rust/WASM core)", () => {
  it("loads from ArrayBuffer and reports version and combinatorics", async () => {
    const raw = fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm"));
    const expectedVersion = fs.readFileSync(path.resolve("VERSION"), "utf8").trim();
    const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    const engine = await PazzleWasmEngine.fromBytes(ab);
    expect(engine.versionString()).toBe(expectedVersion);
    expect(engine.statesPerMove()).toBe(4608);
    expect(engine.combinatorialBits(8, false)).toBeCloseTo(99.9444, 3);
    expect(engine.combinatorialBits(10, true)).toBeCloseTo(138.5489, 3);
    expect(engine.quantizeCameraSector(0.2, 0.2)).toBe(0);
    expect(engine.quantizeCameraSector(1.9, 0.6)).toBe(5);
    expect(engine.quantizeCadenceMs(200)).toBe(0);
    expect(engine.quantizeCadenceMs(900)).toBe(1);
    expect(engine.quantizeCadenceMs(1700)).toBe(2);
  });

  it("evaluates valid sequences and rejects invalid bounds", () => {
    const okRes = wasm.evaluateSequence({
      sceneId: 2,
      useCadence: true,
      durationMs: 6500,
      tenantId: "acme-corp",
      username: "alice",
      moves: makeDiverseMoves(8),
    });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.effectiveMinBits).toBeGreaterThan(85);
      expect(okRes.commitmentHex).toMatch(/^[0-9a-f]{64}$/);
      expect(okRes.canonicalHex.length).toBe((4 + 8 * 5) * 2);
    }

    const badRes = wasm.evaluateSequence({
      sceneId: 9,
      useCadence: false,
      durationMs: 5000,
      tenantId: "acme-corp",
      username: "alice",
      moves: makeDiverseMoves(6),
    });
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.errorCode).toBe(5);
    }
  });

  it("computes exponential lockout delays and 100-year attempt bounds", () => {
    const policy = {
      graceAttempts: 3,
      baseDelayMs: 2000,
      multiplier: 2,
      maxDelayMs: 86_400_000,
      autoResetQuietMs: 86_400_000,
    };
    expect(wasm.lockoutDelayMs(policy, 3)).toBe(0);
    expect(wasm.lockoutDelayMs(policy, 4)).toBe(2000);
    expect(wasm.lockoutDelayMs(policy, 5)).toBe(4000);
    expect(wasm.maxAttemptsInSeconds(policy, 100 * 31_557_600)).toBe(533810);
  });
});

describe("SequenceRecorder", () => {
  it("records moves within 10s, supports undo, cadence toggle, and enforces max moves and expiry", () => {
    let clock = 10_000;
    const rec = new SequenceRecorder(wasm, 0, false, () => clock);

    expect(rec.undoLast().moves).toHaveLength(0);
    expect(rec.evaluateCurrent("org", "user")).toBeNull();
    expect(rec.toPayload().durationMs).toBe(0);

    for (let i = 0; i < 6; i += 1) {
      clock += i === 0 ? 0 : 750;
      const r = rec.recordMove({
        node: (i * 4) % 24,
        verb: i % 6,
        sector: i % 8,
        harmonic: i % 4,
      });
      expect(r.accepted).toBe(true);
    }
    expect(rec.snapshot().moves).toHaveLength(6);
    expect(rec.evaluateCurrent("org", "user")?.ok).toBe(true);

    rec.setUseCadence(true);
    expect(rec.snapshot().useCadence).toBe(true);

    // Undo down to 0 clears timer
    for (let i = 0; i < 6; i += 1) {
      rec.undoLast();
    }
    expect(rec.snapshot().startedAtMs).toBeNull();

    // Fill to 16 moves and test cap rejection
    for (let i = 0; i < 16; i += 1) {
      clock += 300;
      expect(rec.recordMove({ node: i, verb: 0, sector: 0, harmonic: 0 }).accepted).toBe(true);
    }
    const overflow = rec.recordMove({ node: 1, verb: 0, sector: 0, harmonic: 0 });
    expect(overflow.accepted).toBe(false);
    expect(overflow.reason).toContain("Maximum");

    // Scene switch resets state, and exceeding 10s rejects move
    rec.setScene(3);
    expect(rec.snapshot().sceneId).toBe(3);
    rec.recordMove({ node: 1, verb: 0, sector: 0, harmonic: 0 });
    clock += MAX_SEQUENCE_DURATION_MS + 100;
    const expired = rec.recordMove({ node: 2, verb: 1, sector: 1, harmonic: 1 });
    expect(expired.accepted).toBe(false);
    expect(expired.state.expired).toBe(true);
    expect(rec.evaluateCurrent("org", "user")).toBeNull();
  });

  it("handles invalid wasm evaluation returning null gracefully", () => {
    const rec = new SequenceRecorder(wasm, 99, false, () => 1000);
    for (let i = 0; i < 6; i += 1) {
      rec.recordMove({ node: i, verb: 0, sector: 0, harmonic: 0 });
    }
    expect(rec.evaluateCurrent("org", "user")).toBeNull();
  });
});

describe("Scene catalog and formatting utilities", () => {
  it("exposes 6 unique 3D scenes with 24 nodes each and fallback lookup", () => {
    expect(SCENE_CATALOG).toHaveLength(6);
    for (const sc of SCENE_CATALOG) {
      expect(sc.nodes).toHaveLength(24);
    }
    expect(getSceneById(2).slug).toBe("obsidian-vault");
    expect(getSceneById(99).slug).toBe("astral-orrery");
  });

  it("formats durations and scientific log10 values cleanly", () => {
    expect(formatDurationMs(2500)).toBe("2.5s");
    expect(formatDurationMs(125_000)).toBe("2m 5s");
    expect(formatDurationMs(7_500_000)).toBe("2h 5m");
    expect(formatScientificLog10(30.09)).toMatch(/1\.23 x 10\^30/);
    expect(formatScientificLog10(Number.NaN)).toBe("0");
  });
});

it('times first to last action and restores the previous cadence origin on undo', () => {
  let ms = 0;
  const rec = new SequenceRecorder(wasm, 0, true, () => ms);
  const move = {node: 0, verb: 1, harmonic: 1, sector: 0};
  rec.recordMove(move);
  ms = 900;
  rec.recordMove(move);
  rec.undoLast();
  ms = 1450;
  expect(rec.recordMove(move).state.moves[1]?.cadence).toBe(2);
  ms = 10_000;
  expect(rec.recordMove(move).accepted).toBe(true);
  ms = 10_001;
  expect(rec.recordMove(move).accepted).toBe(false);
  ms = 90_000;
  expect(rec.toPayload().durationMs).toBe(10_000);
});
