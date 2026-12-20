// Protocol 2 (memory-palace journeys) through the TypeScript WASM loader, against the built core.
// Author: Prof Ash (ash@keyexchange.org)
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  LEGACY_SCENE_COUNT,
  PALACE_COUNT,
  PazzleWasmEngine,
  type PalaceMove,
  type WasmEntropyEvaluation,
} from "../../src/wasm/loader.ts";

const LOG2_24 = Math.log2(24);

function journey(k: number): PalaceMove[] {
  return Array.from({ length: k }, (_, i) => ({
    locus: (i * 7 + 3) % 24,
    item: (i * 5 + 1) % 24,
    action: i % 6,
    view: (i * 3) % 8,
    tint: i % 4,
    cadence: i % 3,
  }));
}

/** One action, one view, one tint: only stations and things earn per-step credit. */
function flat(steps: Array<[number, number]>): PalaceMove[] {
  return steps.map(([locus, item]) => ({ locus, item, action: 2, view: 5, tint: 1, cadence: 0 }));
}

const identity = { tenantId: "acme", username: "alice", durationMs: 6_000 };

function ok(result: ReturnType<PazzleWasmEngine["evaluateSequence"]>): WasmEntropyEvaluation {
  if (!result.ok) {
    throw new Error(`evaluation failed with code ${result.errorCode}`);
  }
  return result;
}

describe("WASM loader: memory-palace journeys (protocol 2)", () => {
  let wasm: PazzleWasmEngine;
  let legacy: PazzleWasmEngine;

  beforeAll(async () => {
    wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
    legacy = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("tests/fixtures/pazzle_core_v1.0.0.wasm")));
  });

  it("exports scene counts and reports version 2.0.0", () => {
    expect(PALACE_COUNT).toBe(10);
    expect(LEGACY_SCENE_COUNT).toBe(6);
    expect(wasm.versionString()).toBe("2.0.0");
    expect(wasm.supportsPalaces()).toBe(true);
  });

  it("returns states per move and combinatorial bits per protocol", () => {
    expect(wasm.statesPerMove()).toBe(4_608);
    expect(wasm.statesPerMove(1)).toBe(4_608);
    expect(wasm.statesPerMove(2)).toBe(110_592);
    for (let k = 6; k <= 16; k += 1) {
      const v2 = Math.log2(10) + k * Math.log2(110_592);
      expect(wasm.combinatorialBits(k, false, 2)).toBeCloseTo(v2, 9);
      expect(wasm.combinatorialBits(k, true, 2)).toBeCloseTo(v2 + (k - 1) * Math.log2(3), 9);
      expect(wasm.combinatorialBits(k, false)).toBe(wasm.combinatorialBits(k, false, 1));
      expect(wasm.combinatorialBits(k, false, 2) - wasm.combinatorialBits(k, false, 1)).toBeCloseTo(
        Math.log2(10 / 6) + k * LOG2_24,
        9,
      );
    }
    expect(wasm.combinatorialBits(0, true, 2)).toBe(0);
  });

  it("evaluates a varied journey with the protocol 2 canonical layout", () => {
    const moves = journey(8);
    const res = ok(wasm.evaluateSequence({ protocol: 2, sceneId: 9, useCadence: true, ...identity, moves }));
    expect(res.protocol).toBe(2);
    expect(res.moveCount).toBe(8);
    expect(res.statesPerMove).toBe(110_592);
    expect(res.uniqueNodes).toBe(8);
    expect(res.uniqueItems).toBe(8);
    expect(res.uniqueVerbs).toBe(6);
    expect(res.uniqueSectors).toBe(8);
    expect(res.uniqueHarmonics).toBe(4);
    expect(res.strengthTier).toBe("maximum");
    expect(res.effectiveMinBits).toBeLessThanOrEqual(res.combinatorialBits);
    expect(res.combinatorialBits).toBeCloseTo(wasm.combinatorialBits(8, true, 2), 3);

    const hex = res.canonicalHex;
    expect(hex.length).toBe((4 + 8 * 6) * 2);
    expect(hex.slice(0, 8)).toBe("02090108");
    // Move 0: locus 3, item 1, action 0, view 0, tint 0, cadence forced to 0.
    expect(hex.slice(8, 20)).toBe("030100000000");
    // Move 1: locus 10, item 6, action 1, view 3, tint 1, cadence 1.
    expect(hex.slice(20, 32)).toBe("0a0601030101");
    expect(res.commitmentHex).toMatch(/^[0-9a-f]{64}$/);

    // Deterministic, bound to tenant and user, and rhythm-off writes cadence as 0.
    const again = ok(wasm.evaluateSequence({ protocol: 2, sceneId: 9, useCadence: true, ...identity, moves }));
    expect(again.commitmentHex).toBe(res.commitmentHex);
    const otherUser = ok(wasm.evaluateSequence({ protocol: 2, sceneId: 9, useCadence: true, ...identity, username: "bob", moves }));
    expect(otherUser.commitmentHex).not.toBe(res.commitmentHex);
    expect(otherUser.canonicalHex).toBe(res.canonicalHex);
    const noRhythm = ok(wasm.evaluateSequence({ protocol: 2, sceneId: 9, useCadence: false, ...identity, moves }));
    expect(noRhythm.canonicalHex.slice(4, 6)).toBe("00");
    for (let i = 0; i < 8; i += 1) {
      expect(noRhythm.canonicalHex.slice(8 + i * 12 + 10, 8 + i * 12 + 12)).toBe("00");
    }
  });

  it("never collides with the protocol 1 encoding of the same numbers", () => {
    const moves = journey(6);
    const v2 = ok(wasm.evaluateSequence({ protocol: 2, sceneId: 3, useCadence: false, ...identity, moves }));
    const v1 = ok(
      wasm.evaluateSequence({
        sceneId: 3,
        useCadence: false,
        ...identity,
        moves: moves.map((m) => ({ node: m.locus, verb: m.action, sector: m.view, harmonic: m.tint, cadence: m.cadence })),
      }),
    );
    expect(v1.protocol).toBe(1);
    expect(v1.uniqueItems).toBe(0);
    expect(v1.canonicalHex.slice(0, 2)).toBe("01");
    expect(v2.canonicalHex.slice(0, 2)).toBe("02");
    expect(v2.commitmentHex).not.toBe(v1.commitmentHex);
  });

  it("applies the station and thing discounts", () => {
    const bits = (steps: Array<[number, number]>) =>
      ok(wasm.evaluateSequence({ protocol: 2, sceneId: 0, useCadence: false, ...identity, moves: flat(steps) })).effectiveMinBits;
    const head: Array<[number, number]> = [[0, 0], [8, 1], [16, 2], [2, 3], [10, 4]];
    const full = bits([...head, [18, 5]]);
    // Each value is printed to 4 decimals by the core, so compare at 3.
    expect(full - bits([...head, [10, 5]])).toBeCloseTo(LOG2_24 * 0.65, 3);
    expect(full - bits([...head, [11, 5]])).toBeCloseTo(LOG2_24 * 0.45, 3);
    expect(full - bits([...head, [9, 5]])).toBeCloseTo(LOG2_24 * 0.45, 3);
    expect(full - bits([...head, [7, 5]])).toBeCloseTo(LOG2_24 * 0.15, 3);
    expect(full - bits([...head, [18, 4]])).toBeCloseTo(LOG2_24 * 0.65, 3);
    expect(full - bits([...head, [18, 1]])).toBeCloseTo(LOG2_24 * 0.4, 3);
    expect(full - bits([...head, [10, 4]])).toBeCloseTo(2 * LOG2_24 - 0.5, 3);
    // A careless walk (next station, same thing every time) is weak.
    const careless = ok(
      wasm.evaluateSequence({
        protocol: 2,
        sceneId: 0,
        useCadence: false,
        ...identity,
        moves: flat([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]]),
      }),
    );
    expect(careless.strengthTier).toBe("weak");
    expect(careless.uniqueItems).toBe(1);
  });

  it("rejects out-of-range journeys with the protocol 1 error codes", () => {
    const moves = journey(8);
    const base = { protocol: 2 as const, sceneId: 0, useCadence: true, ...identity, moves };
    expect(wasm.evaluateSequence({ ...base, sceneId: 9 }).ok).toBe(true);
    expect(wasm.evaluateSequence({ ...base, sceneId: 10 })).toEqual({ ok: false, errorCode: 5 });
    expect(wasm.evaluateSequence({ ...base, durationMs: 10_001 })).toEqual({ ok: false, errorCode: 5 });
    expect(wasm.evaluateSequence({ ...base, moves: moves.slice(0, 5) })).toEqual({ ok: false, errorCode: 5 });
    expect(wasm.evaluateSequence({ ...base, moves: [...moves, ...moves, ...moves].slice(0, 17) })).toEqual({ ok: false, errorCode: 5 });
    for (const field of ["locus", "item", "action", "view", "tint", "cadence"] as const) {
      const limit = { locus: 24, item: 24, action: 6, view: 8, tint: 4, cadence: 3 }[field];
      const bad = moves.map((m, i) => (i === 2 ? { ...m, [field]: limit } : m));
      expect(wasm.evaluateSequence({ ...base, moves: bad })).toEqual({ ok: false, errorCode: 5 });
    }
    // Rhythm off ignores the cadence byte.
    const loose = moves.map((m) => ({ ...m, cadence: 3 }));
    expect(wasm.evaluateSequence({ ...base, useCadence: false, moves: loose }).ok).toBe(true);
    // Empty tenant and user still bind into the commitment.
    expect(wasm.evaluateSequence({ ...base, tenantId: "", username: "" }).ok).toBe(true);
  });

  it("fills protocol fields for pre-2.0.0 builds and refuses protocol 2 on them", () => {
    expect(legacy.versionString()).toBe("1.0.0");
    expect(legacy.supportsPalaces()).toBe(false);
    const v1Moves = Array.from({ length: 8 }, (_, i) => ({ node: (i * 3) % 24, verb: i % 6, sector: i % 8, harmonic: i % 4, cadence: 0 }));
    const res = ok(legacy.evaluateSequence({ sceneId: 1, useCadence: false, durationMs: 6_400, tenantId: "acme-enterprise", username: "alice.chen", moves: v1Moves }));
    expect(res.protocol).toBe(1);
    expect(res.uniqueItems).toBe(0);
    expect(res.commitmentHex).toBe("a434cbb97f83f27f2998334b3e7679c87726cf34c145da7cee6f92d6e94ce58f");
    const failed = legacy.evaluateSequence({ sceneId: 6, useCadence: false, durationMs: 1, tenantId: "a", username: "b", moves: v1Moves });
    expect(failed).toEqual({ ok: false, errorCode: 5 });

    expect(() => legacy.statesPerMove(2)).toThrow("cannot check memory-palace journeys");
    expect(() => legacy.combinatorialBits(8, true, 2)).toThrow("cannot check memory-palace journeys");
    expect(() =>
      legacy.evaluateSequence({ protocol: 2, sceneId: 0, useCadence: false, ...identity, moves: journey(8) }),
    ).toThrow("cannot check memory-palace journeys");
    // The failed call did not disturb the next protocol 1 evaluation.
    const after = ok(legacy.evaluateSequence({ sceneId: 1, useCadence: false, durationMs: 6_400, tenantId: "acme-enterprise", username: "alice.chen", moves: v1Moves }));
    expect(after.commitmentHex).toBe(res.commitmentHex);
  });
});
