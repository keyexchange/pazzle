import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_TARGET_BITS,
  FIELD_SIZES,
  MAX_REJECTIONS,
  STRENGTH_TARGETS,
  type Uint32Source,
  bitsPerMove,
  cryptoUint32Source,
  describeRandomMove,
  journeyStrength,
  meterEstimateBits,
  movesForTarget,
  rollRandomJourney,
  storyForMove,
  studyCardText,
  uniformBelow,
} from "../../src/core/randomJourney.ts";
import { APP_VERSION } from "../../src/core/version.ts";
import { getPalaceById } from "../../src/scenes/palaces.ts";
import { PazzleWasmEngine } from "../../src/wasm/loader.ts";

let wasm: PazzleWasmEngine;

beforeAll(async () => {
  wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
});

/** Seeded 32-bit generator (mulberry32) so statistical checks are repeatable. Test-only. */
function seeded(seed: number): Uint32Source {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

/** Plays back a fixed list of raw draws. */
function scripted(draws: number[]): Uint32Source {
  let i = 0;
  return () => draws[i++]!;
}

describe("uniformBelow rejection sampling", () => {
  it("keeps draws below the largest multiple of n and redraws the rest", () => {
    // For n = 24 the cut-off is floor(2^32 / 24) * 24 = 4294967280.
    const limit = Math.floor(0x1_0000_0000 / 24) * 24;
    expect(limit).toBe(4294967280);
    // A draw at or above the limit is thrown away; the next one is used.
    expect(uniformBelow(24, scripted([limit, limit + 15, 0xffffffff, 49]))).toBe(1);
    expect(uniformBelow(24, scripted([limit - 1]))).toBe((limit - 1) % 24);
    expect(uniformBelow(1, scripted([0xffffffff]))).toBe(0);
    expect(uniformBelow(2 ** 32, scripted([0xfffffffe]))).toBe(0xfffffffe);
  });

  it("rejects bad ranges and gives up on a broken source", () => {
    expect(() => uniformBelow(0, seeded(1))).toThrow(RangeError);
    expect(() => uniformBelow(2.5, seeded(1))).toThrow(RangeError);
    expect(() => uniformBelow(2 ** 32 + 1, seeded(1))).toThrow(RangeError);
    let calls = 0;
    const stuck: Uint32Source = () => {
      calls += 1;
      return 0xffffffff;
    };
    expect(() => uniformBelow(24, stuck)).toThrow(/out-of-range/);
    expect(calls).toBe(MAX_REJECTIONS);
  });

  it("stays in bounds and shows no bias over many draws (chi-square)", () => {
    // Chi-square critical values at p = 0.001 for df = n - 1.
    const critical: Record<number, number> = { 4: 16.27, 6: 20.52, 8: 24.32, 10: 27.88, 24: 49.73 };
    for (const n of [4, 6, 8, 10, 24]) {
      const draws = 24_000 * Math.ceil(n / 4);
      const counts = new Array<number>(n).fill(0);
      const next = seeded(0x5eed + n);
      for (let i = 0; i < draws; i += 1) {
        const v = uniformBelow(n, next);
        expect(v >= 0 && v < n && Number.isInteger(v)).toBe(true);
        counts[v]! += 1;
      }
      const expected = draws / n;
      const chi = counts.reduce((acc, c) => acc + (c - expected) ** 2 / expected, 0);
      expect(chi).toBeLessThan(critical[n]!);
      expect(Math.min(...counts)).toBeGreaterThan(0);
    }
  });

  it("a plain modulo of a skewed source would be biased; rejection removes it", () => {
    // Source that returns every 32-bit value in the last partial block for n = 24 often.
    const limit = Math.floor(0x1_0000_0000 / 24) * 24;
    const tail = [limit, limit + 1, limit + 2, limit + 3];
    const next = scripted([...tail, 5, ...tail, 7]);
    expect(uniformBelow(24, next)).toBe(5);
    expect(uniformBelow(24, next)).toBe(7);
  });
});

describe("cryptoUint32Source", () => {
  it("reads one 32-bit word per call from getRandomValues", () => {
    const fake = {
      getRandomValues: vi.fn(<T extends ArrayBufferView | null>(buf: T): T => {
        (buf as unknown as Uint32Array)[0] = 0xdeadbeef;
        return buf;
      }),
    };
    const next = cryptoUint32Source(fake as unknown as Pick<Crypto, "getRandomValues">);
    expect(next()).toBe(0xdeadbeef);
    expect(fake.getRandomValues).toHaveBeenCalledTimes(1);
    const real = cryptoUint32Source();
    const seen = new Set<number>();
    for (let i = 0; i < 64; i += 1) {
      const v = real();
      expect(v >= 0 && v <= 0xffffffff).toBe(true);
      seen.add(v);
    }
    expect(seen.size).toBeGreaterThan(60);
  });

  it("never touches Math.random", () => {
    const spy = vi.spyOn(Math, "random");
    rollRandomJourney({ targetBits: 256, perMoveBits: bitsPerMove(wasm), placeMode: "random", currentPalaceId: 0, next: cryptoUint32Source() });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    const source = fs.readFileSync(path.resolve("src/core/randomJourney.ts"), "utf8");
    expect(source.includes("Math.random")).toBe(false);
    expect(source.includes("getRandomValues")).toBe(true);
  });
});

describe("move count and strength math", () => {
  it("derives bits per move from the core engine state count", () => {
    expect(wasm.statesPerMove(2)).toBe(24 * 24 * 6 * 8 * 4);
    expect(bitsPerMove(wasm)).toBeCloseTo(Math.log2(110_592), 12);
  });

  it("picks the smallest move count in 6..16 that reaches the target", () => {
    const per = bitsPerMove(wasm);
    const table = STRENGTH_TARGETS.map((t) => [t, movesForTarget(t, per)]);
    expect(table).toEqual([
      [64, 6],
      [80, 6],
      [100, 6],
      [128, 8],
      [160, 10],
      [192, 12],
      [256, 16],
    ]);
    expect(DEFAULT_TARGET_BITS).toBe(128);
    expect(movesForTarget(1000, per)).toBe(16);
    expect(movesForTarget(1, per)).toBe(6);
    for (const t of STRENGTH_TARGETS) {
      const k = movesForTarget(t, per);
      expect(k * per).toBeGreaterThanOrEqual(t);
      if (k > 6) {
        expect((k - 1) * per).toBeLessThan(t);
      }
    }
  });

  it("reports the true entropy honestly for random and kept places", () => {
    const per = bitsPerMove(wasm);
    const random = rollRandomJourney({ targetBits: 128, perMoveBits: per, placeMode: "random", currentPalaceId: 3, next: seeded(7) });
    const s1 = journeyStrength(wasm, random);
    expect(s1.moveCount).toBe(8);
    expect(s1.combinatorialBits).toBe(wasm.combinatorialBits(8, false, 2));
    expect(s1.movesBits).toBeCloseTo(8 * Math.log2(110_592), 9);
    // The core's combinatorial figure includes the choice of one of 10 palaces.
    expect(s1.palaceBits).toBeCloseTo(Math.log2(10), 9);
    expect(s1.trueBits).toBe(s1.combinatorialBits);
    expect(s1.targetMet).toBe(true);

    const kept = rollRandomJourney({ targetBits: 256, perMoveBits: per, placeMode: "keep", currentPalaceId: 3, next: seeded(8) });
    expect(kept.palaceId).toBe(3);
    expect(kept.palaceRandom).toBe(false);
    const s2 = journeyStrength(wasm, kept);
    expect(s2.moveCount).toBe(16);
    expect(s2.trueBits).toBe(s2.movesBits);
    expect(s2.trueBits).toBeCloseTo(16 * Math.log2(110_592), 9);
    expect(s2.targetMet).toBe(true);

    const short = { ...kept, targetBits: 300 };
    expect(journeyStrength(wasm, short).targetMet).toBe(false);
  });
});

describe("rollRandomJourney", () => {
  it("draws every field inside its range with rhythm off", () => {
    const per = bitsPerMove(wasm);
    const next = seeded(42);
    const palaces = new Set<number>();
    for (let r = 0; r < 200; r += 1) {
      const j = rollRandomJourney({ targetBits: 160, perMoveBits: per, placeMode: "random", currentPalaceId: 0, next });
      expect(j.palaceRandom).toBe(true);
      expect(j.targetBits).toBe(160);
      expect(j.moves).toHaveLength(10);
      palaces.add(j.palaceId);
      expect(j.palaceId >= 0 && j.palaceId < FIELD_SIZES.palace).toBe(true);
      for (const m of j.moves) {
        expect(m.locus >= 0 && m.locus < 24).toBe(true);
        expect(m.item >= 0 && m.item < 24).toBe(true);
        expect(m.action >= 0 && m.action < 6).toBe(true);
        expect(m.view >= 0 && m.view < 8).toBe(true);
        expect(m.tint >= 0 && m.tint < 4).toBe(true);
        expect(m.cadence).toBe(0);
      }
    }
    expect(palaces.size).toBe(10);
  });

  it("takes fields from the source in a fixed order (palace, then station, thing, action, view, tint)", () => {
    const draws = [3, ...Array.from({ length: 6 }, (_, i) => [i + 1, i + 2, i % 6, i % 8, i % 4]).flat()];
    const j = rollRandomJourney({ targetBits: 64, perMoveBits: bitsPerMove(wasm), placeMode: "random", currentPalaceId: 0, next: scripted(draws) });
    expect(j.palaceId).toBe(3);
    expect(j.moves[0]).toEqual({ locus: 1, item: 2, action: 0, view: 0, tint: 0, cadence: 0 });
    expect(j.moves[5]).toEqual({ locus: 6, item: 7, action: 5, view: 5, tint: 1, cadence: 0 });
  });

  it("produces canonical bytes the core accepts, with the palace in byte 1", () => {
    const j = rollRandomJourney({ targetBits: 128, perMoveBits: bitsPerMove(wasm), placeMode: "random", currentPalaceId: 0, next: seeded(99) });
    const res = wasm.evaluateSequence({ protocol: 2, sceneId: j.palaceId, useCadence: false, durationMs: 0, tenantId: "t", username: "u", moves: j.moves });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.canonicalHex.slice(0, 2)).toBe("02");
      expect(Number.parseInt(res.canonicalHex.slice(2, 4), 16)).toBe(j.palaceId);
      expect(res.canonicalHex.length).toBe((4 + j.moves.length * 6) * 2);
      expect(meterEstimateBits(wasm, j, "t", "u")).toBe(res.effectiveMinBits);
      expect(res.effectiveMinBits).toBeLessThanOrEqual(journeyStrength(wasm, j).combinatorialBits);
    }
  });

  it("meterEstimateBits reports a core error plainly", () => {
    const broken = { evaluateSequence: () => ({ ok: false as const, errorCode: 6 }) } as unknown as PazzleWasmEngine;
    const j = rollRandomJourney({ targetBits: 64, perMoveBits: 16, placeMode: "keep", currentPalaceId: 1, next: seeded(1) });
    expect(() => meterEstimateBits(broken, j, "t", "u")).toThrow("code 6");
  });
});

describe("study card text", () => {
  it("names stations, things, actions, glows and views in plain words", () => {
    const move = { locus: 4, item: 2, action: 1, view: 4, tint: 0, cadence: 0 };
    const palace = getPalaceById(2);
    const line = describeRandomMove(2, move, 0);
    expect(line).toBe(`1. Station 5, ${palace.stations[4]!.name}: ${palace.things[2]!.name}, Spin, Gold glow, view North high`);
    const story = storyForMove(2, move);
    expect(story).toContain("spins round and round");
    expect(story).toContain("glowing gold");
    expect(story).toContain("from the north, high up");
    const low = storyForMove(2, { ...move, view: 3, action: 5, tint: 3 });
    expect(low).toContain("from the west, low down");
    expect(low).toContain("floats up");
    expect(low).toContain("leaf green");
  });

  it("builds a card with a warning, every move and a story line", () => {
    const j = rollRandomJourney({ targetBits: 128, perMoveBits: bitsPerMove(wasm), placeMode: "random", currentPalaceId: 0, next: seeded(5) });
    const s = journeyStrength(wasm, j);
    const text = studyCardText(j, s, APP_VERSION);
    expect(text.startsWith(`Pazzle ${APP_VERSION} random journey study card`)).toBe(true);
    expect(text).toContain("anyone who reads this card can rebuild your password");
    expect(text).toContain("(chosen at random)");
    expect(text).toContain(`Strength: ${s.trueBits.toFixed(2)} bits (target 128 bits)`);
    for (let i = 0; i < j.moves.length; i += 1) {
      expect(text).toContain(describeRandomMove(j.palaceId, j.moves[i]!, i));
    }
    const kept = studyCardText({ ...j, palaceRandom: false }, s, APP_VERSION);
    expect(kept).toContain("(kept)");
  });
});

describe("version lockstep", () => {
  it("matches VERSION and package.json", () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve("package.json"), "utf8")) as { version: string };
    expect(APP_VERSION).toBe(pkg.version);
    expect(APP_VERSION).toBe(fs.readFileSync(path.resolve("VERSION"), "utf8").trim());
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
