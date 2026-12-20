import { describe, expect, it } from "vitest";
import { checkPalacePractice, samePalaceRoute, sameRoute } from "../../src/core/rehearsal.ts";
import { SCENE_CATALOG } from "../../src/scenes/catalog.ts";
import type { PalaceSequencePayload } from "../../src/types.ts";

describe("v1 catalog and route recall", () => {
  it("keeps 6 scenes with 24 unique node names and cluster = floor(i / 6)", () => {
    expect(SCENE_CATALOG).toHaveLength(6);
    for (const scene of SCENE_CATALOG) {
      expect(scene.nodes).toHaveLength(24);
      expect(new Set(scene.nodes.map((n) => n.name)).size).toBe(24);
      scene.nodes.forEach((node, i) => {
        expect(node.index).toBe(i);
        expect(node.cluster).toBe(Math.floor(i / 6));
      });
    }
  });

  it("matches v1 play order and optional rhythm but not dwell time", () => {
    const move = { node: 1, verb: 1, sector: 2, harmonic: 3, cadence: 1 };
    const study = { sceneId: 3, useCadence: true, durationMs: 21000, moves: [move, { ...move, node: 3 }] };
    expect(sameRoute(study, { ...study, durationMs: 3200 })).toBe(true);
    expect(sameRoute(study, { ...study, sceneId: 2 })).toBe(false);
    expect(sameRoute(study, { ...study, useCadence: false })).toBe(false);
    expect(sameRoute(study, { ...study, moves: [...study.moves].reverse() })).toBe(false);
    for (const k of ["verb", "sector", "harmonic", "cadence"] as const) {
      expect(sameRoute(study, { ...study, moves: [move, { ...study.moves[1]!, [k]: 0 }] })).toBe(false);
    }
  });
});

describe("protocol v2 palace practice recall", () => {
  const baseMove = { locus: 2, item: 5, action: 1, view: 3, tint: 2, cadence: 1 };
  const secondMove = { locus: 9, item: 11, action: 4, view: 6, tint: 1, cadence: 2 };
  const studyWithRhythm: PalaceSequencePayload = {
    protocol: 2,
    sceneId: 4,
    useCadence: true,
    durationMs: 18_500,
    moves: [baseMove, secondMove],
  };

  it("matches identical palace journeys regardless of duration", () => {
    const res = checkPalacePractice(studyWithRhythm, { ...studyWithRhythm, durationMs: 4200 });
    expect(res).toEqual({
      ok: true,
      matched: 2,
      firstWrong: null,
      fields: [],
      message: "All 2 moves match.",
    });
    expect(samePalaceRoute(studyWithRhythm, { ...studyWithRhythm, durationMs: 4200 })).toBe(true);
  });

  it("reports a different palace immediately", () => {
    const res = checkPalacePractice(studyWithRhythm, { ...studyWithRhythm, sceneId: 1 });
    expect(res.ok).toBe(false);
    expect(res.matched).toBe(0);
    expect(res.firstWrong).toBe(0);
    expect(res.fields).toEqual([]);
    expect(res.message).toContain("different palace");
    expect(samePalaceRoute(studyWithRhythm, { ...studyWithRhythm, sceneId: 1 })).toBe(false);
  });

  it("reports each individual field mismatch including rhythm when useCadence is on", () => {
    const cases: Array<[keyof typeof secondMove, string]> = [
      ["locus", "station"],
      ["item", "thing"],
      ["action", "action"],
      ["view", "view"],
      ["tint", "tint"],
      ["cadence", "rhythm"],
    ];
    for (const [key, fieldName] of cases) {
      const replay: PalaceSequencePayload = {
        ...studyWithRhythm,
        moves: [baseMove, { ...secondMove, [key]: 0 }],
      };
      const res = checkPalacePractice(studyWithRhythm, replay);
      expect(res.ok).toBe(false);
      expect(res.matched).toBe(1);
      expect(res.firstWrong).toBe(1);
      expect(res.fields).toEqual([fieldName]);
      expect(res.message).toContain(`Move 2 differs: check the ${fieldName}.`);
    }
  });

  it("ignores cadence on move 0 and whenever useCadence is off", () => {
    const diffMove0Cadence: PalaceSequencePayload = {
      ...studyWithRhythm,
      moves: [{ ...baseMove, cadence: 0 }, secondMove],
    };
    expect(samePalaceRoute(studyWithRhythm, diffMove0Cadence)).toBe(true);

    const studyNoRhythm: PalaceSequencePayload = { ...studyWithRhythm, useCadence: false };
    const diffMove1Cadence: PalaceSequencePayload = {
      ...studyNoRhythm,
      moves: [baseMove, { ...secondMove, cadence: 0 }],
    };
    expect(samePalaceRoute(studyNoRhythm, diffMove1Cadence)).toBe(true);
  });

  it("reports missing moves and extra moves accurately", () => {
    const shorter = checkPalacePractice(studyWithRhythm, { ...studyWithRhythm, moves: [baseMove] });
    expect(shorter.ok).toBe(false);
    expect(shorter.matched).toBe(1);
    expect(shorter.firstWrong).toBe(1);
    expect(shorter.fields).toEqual([]);
    expect(shorter.message).toContain("journey has 2 moves");

    const longer = checkPalacePractice(studyWithRhythm, {
      ...studyWithRhythm,
      moves: [baseMove, secondMove, { ...baseMove, locus: 15 }],
    });
    expect(longer.ok).toBe(false);
    expect(longer.matched).toBe(2);
    expect(longer.firstWrong).toBe(2);
    expect(longer.fields).toEqual([]);
    expect(longer.message).toContain("extra moves");
  });
});
