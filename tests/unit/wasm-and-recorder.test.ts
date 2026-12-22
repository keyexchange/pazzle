import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { MAX_SEQUENCE_DURATION_MS, PalaceRecorder, SequenceRecorder } from "../../src/core/sequenceRecorder.ts";
import { SCENE_CATALOG, getSceneById } from "../../src/scenes/catalog.ts";
import { formatDurationMs, formatScientificLog10 } from "../../src/ui/dom.ts";
import { PazzleWasmEngine, type MoveTuple, type PalaceMove } from "../../src/wasm/loader.ts";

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

function makeDiversePalaceMoves(count = 8): PalaceMove[] {
  return Array.from({ length: count }, (_, i) => ({
    locus: (i * 5 + 1) % 24,
    item: (i * 7 + 3) % 24,
    action: i % 6,
    view: (i * 3) % 8,
    tint: i % 4,
    cadence: i === 0 ? 0 : i % 3,
  }));
}

beforeAll(async () => {
  const bytes = fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm"));
  wasm = await PazzleWasmEngine.fromBytes(bytes);
});

describe("PazzleWasmEngine (Rust/WASM core)", () => {
  it("loads from ArrayBuffer and reports version and combinatorics for protocol 1 and 2", async () => {
    const raw = fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm"));
    // The compiled core must report the Cargo workspace version it was built from.
    const cargo = fs.readFileSync(path.resolve("Cargo.toml"), "utf8");
    const expectedVersion = /\[workspace\.package\][^[]*?version = "([^"]+)"/.exec(cargo)![1]!;
    const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    const engine = await PazzleWasmEngine.fromBytes(ab);
    expect(engine.versionString()).toBe(expectedVersion);
    expect(engine.supportsPalaces()).toBe(true);
    expect(engine.statesPerMove()).toBe(4608);
    expect(engine.statesPerMove(1)).toBe(4608);
    expect(engine.statesPerMove(2)).toBe(110592);
    expect(engine.combinatorialBits(8, false)).toBeCloseTo(99.9444, 3);
    expect(engine.combinatorialBits(10, true)).toBeCloseTo(138.5489, 3);
    expect(engine.combinatorialBits(6, false, 2)).toBeCloseTo(Math.log2(10) + 6 * Math.log2(110592), 3);
    expect(engine.combinatorialBits(8, true, 2)).toBeCloseTo(Math.log2(10) + 8 * Math.log2(110592) + 7 * Math.log2(3), 3);
    expect(engine.quantizeCameraSector(0.2, 0.2)).toBe(0);
    expect(engine.quantizeCameraSector(1.9, 0.6)).toBe(5);
    expect(engine.quantizeCadenceMs(200)).toBe(0);
    expect(engine.quantizeCadenceMs(900)).toBe(1);
    expect(engine.quantizeCadenceMs(1700)).toBe(2);
  });

  it("evaluates valid protocol 1 and protocol 2 sequences and rejects invalid bounds", () => {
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
      expect(okRes.protocol).toBe(1);
      expect(okRes.uniqueItems).toBe(0);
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

    const okPalace = wasm.evaluateSequence({
      protocol: 2,
      sceneId: 9,
      useCadence: true,
      durationMs: 5500,
      tenantId: "acme-corp",
      username: "alice",
      moves: makeDiversePalaceMoves(8),
    });
    expect(okPalace.ok).toBe(true);
    if (okPalace.ok) {
      expect(okPalace.protocol).toBe(2);
      expect(okPalace.statesPerMove).toBe(110592);
      expect(okPalace.uniqueItems).toBe(8);
      expect(okPalace.effectiveMinBits).toBeGreaterThan(100);
      expect(okPalace.canonicalHex.startsWith("02")).toBe(true);
      expect(okPalace.canonicalHex.length).toBe((4 + 8 * 6) * 2);
    }

    const badPalace = wasm.evaluateSequence({
      protocol: 2,
      sceneId: 10,
      useCadence: false,
      durationMs: 5000,
      tenantId: "acme-corp",
      username: "alice",
      moves: makeDiversePalaceMoves(6),
    });
    expect(badPalace.ok).toBe(false);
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

describe("SequenceRecorder (protocol 1)", () => {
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

describe("PalaceRecorder (protocol 2)", () => {
  it("keeps untimed study open past 10s, records cadence only when enabled and after move 0, and evaluates via live WASM", () => {
    let clock = 5_000;
    const rec = new PalaceRecorder(wasm, 2, false, false, () => clock);

    expect(rec.toPayload()).toEqual({
      protocol: 2,
      sceneId: 2,
      useCadence: false,
      durationMs: 0,
      moves: [],
    });
    expect(rec.evaluateCurrent("acme-corp", "alice")).toBeNull();
    expect(rec.undoLast().moves).toHaveLength(0);

    // First move starts clock; untimed study stays open well past 10s
    const m0 = rec.recordMove({ locus: 0, item: 1, action: 0, view: 0, tint: 0 });
    expect(m0.accepted).toBe(true);
    expect(m0.state.moves[0]!.cadence).toBe(0);
    expect(m0.evaluation).toBeNull();

    clock += 25_000;
    const m1 = rec.recordMove({ locus: 3, item: 4, action: 1, view: 2, tint: 1 });
    expect(m1.accepted).toBe(true);
    expect(m1.state.expired).toBe(false);
    // Cadence off -> cadence stays 0
    expect(m1.state.moves[1]!.cadence).toBe(0);

    // Add 4 more moves to reach 6 and get a real protocol 2 WASM evaluation
    for (let i = 2; i < 6; i += 1) {
      clock += 1000;
      const r = rec.recordMove({
        locus: (i * 4) % 24,
        item: (i * 5 + 2) % 24,
        action: i % 6,
        view: i % 8,
        tint: i % 4,
        tenantId: "acme-corp",
        username: "alice",
      });
      expect(r.accepted).toBe(true);
    }
    const evalRes = rec.evaluateCurrent("acme-corp", "alice");
    expect(evalRes).not.toBeNull();
    expect(evalRes!.protocol).toBe(2);
    expect(evalRes!.uniqueItems).toBe(6);

    const payload = rec.toPayload();
    expect(payload.protocol).toBe(2);
    expect(payload.durationMs).toBe(MAX_SEQUENCE_DURATION_MS);
    expect(payload.moves).toHaveLength(6);

    // Undo down to 0 clears start timestamps
    for (let i = 0; i < 6; i += 1) {
      rec.undoLast();
    }
    expect(rec.snapshot().startedAtMs).toBeNull();
    expect(rec.snapshot().lastMoveAtMs).toBeNull();

    // Rhythm on: move 0 is always 0, subsequent moves quantize delta
    rec.setUseCadence(true);
    expect(rec.snapshot().useCadence).toBe(true);
    rec.recordMove({ locus: 1, item: 2, action: 0, view: 0, tint: 0 });
    clock += 250; // brisk -> 0
    rec.recordMove({ locus: 5, item: 6, action: 1, view: 1, tint: 1 });
    clock += 900; // steady -> 1
    rec.recordMove({ locus: 10, item: 11, action: 2, view: 2, tint: 2 });
    clock += 1800; // measured -> 2
    rec.recordMove({ locus: 15, item: 16, action: 3, view: 3, tint: 3 });
    expect(rec.snapshot().moves.map((m) => m.cadence)).toEqual([0, 0, 1, 2]);
  });

  it("enforces 10s expiry on timed runs, 16-move cap, setPalace/setTimed resets, and invalid palace fallback", () => {
    let clock = 1_000;
    const rec = new PalaceRecorder(wasm, 0, false, true, () => clock);

    // Fill 16 moves within 10s
    for (let i = 0; i < 16; i += 1) {
      clock += 200;
      expect(rec.recordMove({ locus: i, item: i, action: i % 6, view: i % 8, tint: i % 4 }).accepted).toBe(true);
    }
    const overflow = rec.recordMove({ locus: 0, item: 0, action: 0, view: 0, tint: 0 });
    expect(overflow.accepted).toBe(false);
    expect(overflow.reason).toContain("at most 16 moves");
    expect(overflow.evaluation?.protocol).toBe(2);

    // setPalace resets
    const afterPalace = rec.setPalace(5);
    expect(afterPalace.sceneId).toBe(5);
    expect(afterPalace.moves).toHaveLength(0);

    // Timed expiry after 10s
    expect(rec.recordMove({ locus: 1, item: 1, action: 0, view: 0, tint: 0 }).accepted).toBe(true);
    clock += MAX_SEQUENCE_DURATION_MS + 50;
    const expired = rec.recordMove({ locus: 2, item: 2, action: 1, view: 1, tint: 1 });
    expect(expired.accepted).toBe(false);
    expect(expired.state.expired).toBe(true);
    expect(expired.reason).toContain("10 seconds ran out");
    expect(expired.evaluation).toBeNull();

    // setTimed resets
    const afterTimed = rec.setTimed(false);
    expect(afterTimed.timed).toBe(false);
    expect(afterTimed.expired).toBe(false);
    expect(afterTimed.moves).toHaveLength(0);

    // Invalid palace id -> evaluateCurrent returns null
    const bad = new PalaceRecorder(wasm, 99, false, false, () => 1000);
    for (let i = 0; i < 6; i += 1) {
      bad.recordMove({ locus: i, item: i, action: 0, view: 0, tint: 0 });
    }
    expect(bad.evaluateCurrent("acme-corp", "alice")).toBeNull();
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
