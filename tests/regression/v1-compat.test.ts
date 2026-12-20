// Protocol 1 compatibility: the 2.0.0 WASM core must produce exactly the same canonical bytes,
// commitments and entropy numbers as the 1.0.0 build for every protocol 1 route.
// Author: Prof Ash (ash@keyexchange.org)
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { PazzleWasmEngine, type MoveTuple, type WasmEvalResult } from "../../src/wasm/loader.ts";

const V1_WASM = path.resolve("tests/fixtures/pazzle_core_v1.0.0.wasm");
const V1_WASM_SHA256 = "7947a791b9efc67c1f9def82d919c7cfe6e260430b970fb0eac0980f17f5bca5";
const CURRENT_WASM = path.resolve("public/wasm/pazzle_core.wasm");

/** Small deterministic generator (32-bit LCG) so every run checks the same routes. */
function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state;
  };
}

interface Route {
  sceneId: number;
  useCadence: boolean;
  durationMs: number;
  tenantId: string;
  username: string;
  moves: MoveTuple[];
}

function buildRoutes(): Route[] {
  const routes: Route[] = [];
  const styles = ["random", "lazy", "walk"] as const;
  for (let sceneId = 0; sceneId < 6; sceneId += 1) {
    for (const useCadence of [false, true]) {
      for (let k = 6; k <= 16; k += 1) {
        for (const style of styles) {
          const rng = makeRng(sceneId * 10_007 + k * 101 + (useCadence ? 7 : 0) + style.length);
          const moves: MoveTuple[] = Array.from({ length: k }, (_, i) => {
            if (style === "lazy") {
              return { node: i % 3, verb: 0, sector: 0, harmonic: 0, cadence: 0 };
            }
            if (style === "walk") {
              return { node: i % 24, verb: i % 2, sector: i % 8, harmonic: 1, cadence: i % 3 };
            }
            return {
              node: rng() % 24,
              verb: rng() % 6,
              sector: rng() % 8,
              harmonic: rng() % 4,
              cadence: rng() % 3,
            };
          });
          // Repeat a move now and then to exercise the duplicate-move rule.
          if (style === "random" && k > 8) {
            moves[5] = { ...moves[4]! };
          }
          routes.push({
            sceneId,
            useCadence,
            durationMs: 3_000 + (rng() % 7_000),
            tenantId: `tenant-${sceneId}`,
            username: `user.${k}.${style}`,
            moves,
          });
        }
      }
    }
  }
  return routes;
}

describe("Protocol 1 byte and number parity with the 1.0.0 WASM build", () => {
  let legacy: PazzleWasmEngine;
  let current: PazzleWasmEngine;

  beforeAll(async () => {
    const legacyBytes = fs.readFileSync(V1_WASM);
    expect(crypto.createHash("sha256").update(legacyBytes).digest("hex")).toBe(V1_WASM_SHA256);
    legacy = await PazzleWasmEngine.fromBytes(legacyBytes);
    current = await PazzleWasmEngine.fromBytes(fs.readFileSync(CURRENT_WASM));
  });

  it("loads two different builds", () => {
    expect(legacy.versionString()).toBe("1.0.0");
    expect(current.versionString()).toBe("2.1.0");
    expect(legacy.supportsPalaces()).toBe(false);
    expect(current.supportsPalaces()).toBe(true);
  });

  it("matches canonical bytes, commitments and entropy for 396 routes", () => {
    const routes = buildRoutes();
    expect(routes.length).toBe(396);
    const scenes = new Set<number>();
    let compared = 0;
    for (const route of routes) {
      const before = legacy.evaluateSequence(route);
      const after = current.evaluateSequence(route);
      const beforeWithProtocol = legacy.evaluateSequence({ ...route, protocol: 1 });
      expect(before.ok).toBe(true);
      expect(after).toEqual(before);
      expect(beforeWithProtocol).toEqual(before);
      if (after.ok && before.ok) {
        expect(after.canonicalHex).toBe(before.canonicalHex);
        expect(after.commitmentHex).toBe(before.commitmentHex);
        expect(after.effectiveMinBits).toBe(before.effectiveMinBits);
        expect(after.combinatorialBits).toBe(before.combinatorialBits);
        expect(after.onlineBreachProb100y).toBe(before.onlineBreachProb100y);
        expect(after.offlineCrackYearsLog10).toBe(before.offlineCrackYearsLog10);
        expect(after.canonicalHex.startsWith("01")).toBe(true);
        expect(after.protocol).toBe(1);
        expect(after.uniqueItems).toBe(0);
      }
      scenes.add(route.sceneId);
      compared += 1;
    }
    expect(compared).toBe(396);
    expect([...scenes].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("matches error codes for rejected protocol 1 input", () => {
    const base: Route = {
      sceneId: 0,
      useCadence: true,
      durationMs: 5_000,
      tenantId: "acme",
      username: "alice",
      moves: Array.from({ length: 8 }, (_, i) => ({ node: i, verb: i % 6, sector: i % 8, harmonic: i % 4, cadence: i % 3 })),
    };
    const bad: Route[] = [
      { ...base, sceneId: 6 },
      { ...base, durationMs: 10_001 },
      { ...base, moves: base.moves.slice(0, 5) },
      { ...base, moves: [...base.moves, ...base.moves, ...base.moves].slice(0, 17) },
      { ...base, moves: base.moves.map((m, i) => (i === 3 ? { ...m, node: 24 } : m)) },
      { ...base, moves: base.moves.map((m, i) => (i === 2 ? { ...m, cadence: 3 } : m)) },
    ];
    for (const route of bad) {
      const before: WasmEvalResult = legacy.evaluateSequence(route);
      const after: WasmEvalResult = current.evaluateSequence(route);
      expect(before.ok).toBe(false);
      expect(after).toEqual(before);
    }
    // Lockout and search-space helpers are unchanged too.
    expect(current.statesPerMove()).toBe(legacy.statesPerMove());
    for (let k = 0; k <= 16; k += 1) {
      expect(current.combinatorialBits(k, true)).toBe(legacy.combinatorialBits(k, true));
      expect(current.combinatorialBits(k, false)).toBe(legacy.combinatorialBits(k, false));
    }
    const policy = { graceAttempts: 3, baseDelayMs: 2_000, multiplier: 2, maxDelayMs: 86_400_000, autoResetQuietMs: 86_400_000 };
    expect(current.maxAttemptsInSeconds(policy, 100 * 31_557_600)).toBe(legacy.maxAttemptsInSeconds(policy, 100 * 31_557_600));
    for (let n = 1; n <= 12; n += 1) {
      expect(current.lockoutDelayMs(policy, n)).toBe(legacy.lockoutDelayMs(policy, n));
    }
  });
});
