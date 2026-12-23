import { MAX_SEQUENCE_MOVES, MIN_SEQUENCE_MOVES } from "./sequenceRecorder.ts";
import { ACTION_LABELS, TINT_LABELS, VIEW_LABELS, getPalaceById } from "../scenes/palaces.ts";
import { PALACE_COUNT, type PalaceMove, type PazzleWasmEngine } from "../wasm/loader.ts";

/**
 * Random journey generator (v2.2.0).
 *
 * Every field of every move is drawn uniformly at random from a cryptographic source using
 * rejection sampling, so the true entropy of the result equals the combinatorial size of the
 * draw. The random source is injected so tests can use a seeded generator; the browser uses
 * `crypto.getRandomValues`.
 */

/** Returns one uniformly distributed unsigned 32-bit integer per call. */
export type Uint32Source = () => number;

/** Strength targets offered in the UI, in bits. */
export const STRENGTH_TARGETS = [64, 80, 100, 128, 160, 192, 256] as const;
export const DEFAULT_TARGET_BITS = 128;

/** Number of values each field can take. Matches the canonical protocol 2 limits. */
export const FIELD_SIZES = { palace: PALACE_COUNT, station: 24, thing: 24, action: 6, view: 8, tint: 4 } as const;

/** Give up after this many rejected draws in a row; only a broken source gets here. */
export const MAX_REJECTIONS = 64;

const TWO_POW_32 = 0x1_0000_0000;

/** The browser (or Node) CSPRNG as a `Uint32Source`. */
export function cryptoUint32Source(source: Pick<Crypto, "getRandomValues"> = globalThis.crypto): Uint32Source {
  const buf = new Uint32Array(1);
  return () => {
    source.getRandomValues(buf);
    return buf[0]!;
  };
}

/**
 * Unbiased integer in [0, n). Draws below the largest multiple of n that fits in 32 bits are
 * kept; draws above it are thrown away and redrawn, so every result is equally likely.
 */
export function uniformBelow(n: number, next: Uint32Source): number {
  if (!Number.isInteger(n) || n < 1 || n > TWO_POW_32) {
    throw new RangeError("Range must be a whole number from 1 to 2^32.");
  }
  const limit = Math.floor(TWO_POW_32 / n) * n;
  for (let tries = 0; tries < MAX_REJECTIONS; tries += 1) {
    const draw = next() >>> 0;
    if (draw < limit) {
      return draw % n;
    }
  }
  throw new Error("The random number source keeps returning out-of-range values.");
}

/** Bits added by one uniformly random move, from the core engine's state count. */
export function bitsPerMove(wasm: PazzleWasmEngine): number {
  return Math.log2(wasm.statesPerMove(2));
}

/** Smallest move count (6..16) whose per-move bits reach the target; 16 when the target is out of reach. */
export function movesForTarget(targetBits: number, perMoveBits: number): number {
  return Math.min(MAX_SEQUENCE_MOVES, Math.max(MIN_SEQUENCE_MOVES, Math.ceil(targetBits / perMoveBits)));
}

export type PlaceMode = "random" | "keep";

export interface RandomJourney {
  palaceId: number;
  /** True when the palace itself was drawn at random (adds its bits to the true entropy). */
  palaceRandom: boolean;
  targetBits: number;
  moves: PalaceMove[];
}

export function rollRandomJourney(opts: {
  targetBits: number;
  perMoveBits: number;
  placeMode: PlaceMode;
  currentPalaceId: number;
  next: Uint32Source;
}): RandomJourney {
  const palaceRandom = opts.placeMode === "random";
  const palaceId = palaceRandom ? uniformBelow(FIELD_SIZES.palace, opts.next) : opts.currentPalaceId;
  const count = movesForTarget(opts.targetBits, opts.perMoveBits);
  const moves: PalaceMove[] = [];
  for (let i = 0; i < count; i += 1) {
    moves.push({
      locus: uniformBelow(FIELD_SIZES.station, opts.next),
      item: uniformBelow(FIELD_SIZES.thing, opts.next),
      action: uniformBelow(FIELD_SIZES.action, opts.next),
      view: uniformBelow(FIELD_SIZES.view, opts.next),
      tint: uniformBelow(FIELD_SIZES.tint, opts.next),
      cadence: 0,
    });
  }
  return { palaceId, palaceRandom, targetBits: opts.targetBits, moves };
}

/** True when these moves in this palace are exactly the ones that were drawn. */
export function isSameJourney(journey: RandomJourney, palaceId: number, moves: readonly PalaceMove[]): boolean {
  return (
    journey.palaceId === palaceId &&
    journey.moves.length === moves.length &&
    journey.moves.every((m, i) => {
      const other = moves[i]!;
      return m.locus === other.locus && m.item === other.item && m.action === other.action && m.view === other.view && m.tint === other.tint;
    })
  );
}

export interface JourneyStrength {
  moveCount: number;
  /** Bits from the moves alone: moveCount x log2(states per move). */
  movesBits: number;
  /** Bits from choosing one of the palaces; part of the core's combinatorial figure. */
  palaceBits: number;
  /** True entropy of this draw: moves, plus the palace when it was drawn at random. */
  trueBits: number;
  /** The core engine's combinatorial ceiling (always counts the palace). */
  combinatorialBits: number;
  targetMet: boolean;
}

/** Honest strength of a uniformly drawn journey, from the core engine's own numbers. */
export function journeyStrength(wasm: PazzleWasmEngine, journey: RandomJourney): JourneyStrength {
  const moveCount = journey.moves.length;
  const combinatorialBits = wasm.combinatorialBits(moveCount, false, 2);
  const movesBits = moveCount * bitsPerMove(wasm);
  const palaceBits = combinatorialBits - movesBits;
  const trueBits = journey.palaceRandom ? combinatorialBits : movesBits;
  return { moveCount, movesBits, palaceBits, trueBits, combinatorialBits, targetMet: trueBits >= journey.targetBits };
}

/**
 * The live strength meter's bias-adjusted estimate for this journey. The meter assumes a person
 * chose the moves, so it discounts patterns people tend to use; it is shown next to the true
 * figure for comparison only.
 */
export function meterEstimateBits(wasm: PazzleWasmEngine, journey: RandomJourney, tenantId: string, username: string): number {
  const res = wasm.evaluateSequence({
    protocol: 2,
    sceneId: journey.palaceId,
    useCadence: false,
    durationMs: 0,
    tenantId,
    username,
    moves: journey.moves,
  });
  if (!res.ok) {
    throw new Error(`The strength meter could not read this journey (code ${res.errorCode}).`);
  }
  return res.effectiveMinBits;
}

const ACTION_STORY = ["stands very still", "spins round and round", "hops up and down", "topples over", "grows huge", "floats up"] as const;
const TINT_STORY = ["gold", "rose pink", "sea blue", "leaf green"] as const;
const DIRECTIONS = ["north", "east", "south", "west"] as const;

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** "1. Station 5, Bakery counter: Busker, Spin, Gold glow, view North high" */
export function describeRandomMove(palaceId: number, move: PalaceMove, index: number): string {
  const palace = getPalaceById(palaceId);
  const station = palace.stations[move.locus]!;
  const thing = palace.things[move.item]!;
  const view = VIEW_LABELS[move.view]!.replace(", ", " ");
  return `${index + 1}. Station ${station.index + 1}, ${station.name}: ${thing.name}, ${ACTION_LABELS[move.action]!.name}, ${TINT_LABELS[move.tint]!.name} glow, view ${view}`;
}

/** A one-line picture to remember the move by. */
export function storyForMove(palaceId: number, move: PalaceMove): string {
  const palace = getPalaceById(palaceId);
  const station = palace.stations[move.locus]!;
  const thing = palace.things[move.item]!;
  const height = move.view >= 4 ? "high up" : "low down";
  return `At the ${lowerFirst(station.name)}, the ${lowerFirst(thing.name)} ${ACTION_STORY[move.action]!}, glowing ${TINT_STORY[move.tint]!}. You watch from the ${DIRECTIONS[move.view % 4]!}, ${height}.`;
}

/** Plain-text study card for Copy and Save. As sensitive as the password it produces. */
export function studyCardText(journey: RandomJourney, strength: JourneyStrength, appVersion: string): string {
  const palace = getPalaceById(journey.palaceId);
  const lines = [
    `Pazzle ${appVersion} random journey study card`,
    "Warning: anyone who reads this card can rebuild your password. Store it like a password and delete it once memorized.",
    "",
    `Place: ${palace.title}${journey.palaceRandom ? " (chosen at random)" : " (kept)"}`,
    `Moves: ${strength.moveCount}`,
    `Strength: ${strength.trueBits.toFixed(2)} bits (target ${journey.targetBits} bits)`,
    "Rhythm: off",
    "",
  ];
  journey.moves.forEach((m, i) => {
    lines.push(describeRandomMove(journey.palaceId, m, i));
    lines.push(`   ${storyForMove(journey.palaceId, m)}`);
  });
  lines.push("");
  return lines.join("\n");
}
