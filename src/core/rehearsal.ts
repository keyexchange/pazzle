import type { PalaceSequencePayload, SequencePayload } from "../types.ts";

// Recall uses the same discrete choices as sign-in, never screen coordinates or names.
export function sameRoute(study: SequencePayload, replay: SequencePayload): boolean {
  return study.sceneId === replay.sceneId && study.useCadence === replay.useCadence &&
    study.moves.length === replay.moves.length && study.moves.every((move, i) => {
      const other = replay.moves[i]!;
      return move.node === other.node && move.verb === other.verb && move.harmonic === other.harmonic &&
        move.sector === other.sector && (!study.useCadence || i === 0 || move.cadence === other.cadence);
    });
}

export type PalaceField = "station" | "thing" | "action" | "view" | "tint" | "rhythm";

export interface PracticeResult {
  ok: boolean;
  /** Moves that matched from the start before the first difference. */
  matched: number;
  /** 0-based index of the first move that differs, or null. */
  firstWrong: number | null;
  /** Which parts of that move differ (empty when the move is missing or extra). */
  fields: PalaceField[];
  /** Plain sentence for the person practicing. */
  message: string;
}

/** Compare a practice run with the studied journey, move by move (protocol 2). */
export function checkPalacePractice(study: PalaceSequencePayload, replay: PalaceSequencePayload): PracticeResult {
  if (study.sceneId !== replay.sceneId) {
    return { ok: false, matched: 0, firstWrong: 0, fields: [], message: "That was a different palace." };
  }
  const n = Math.max(study.moves.length, replay.moves.length);
  for (let i = 0; i < n; i += 1) {
    const a = study.moves[i];
    const b = replay.moves[i];
    if (!a || !b) {
      const message = !b
        ? `The first ${i} moves were right, but the journey has ${study.moves.length} moves.`
        : `The first ${i} moves were right, then there were extra moves.`;
      return { ok: false, matched: i, firstWrong: i, fields: [], message };
    }
    const fields: PalaceField[] = [];
    if (a.locus !== b.locus) fields.push("station");
    if (a.item !== b.item) fields.push("thing");
    if (a.action !== b.action) fields.push("action");
    if (a.view !== b.view) fields.push("view");
    if (a.tint !== b.tint) fields.push("tint");
    if (study.useCadence && i > 0 && a.cadence !== b.cadence) fields.push("rhythm");
    if (fields.length > 0) {
      return {
        ok: false,
        matched: i,
        firstWrong: i,
        fields,
        message: `Move ${i + 1} differs: check the ${fields.join(", ")}.`,
      };
    }
  }
  return { ok: true, matched: n, firstWrong: null, fields: [], message: `All ${n} moves match.` };
}

export function samePalaceRoute(study: PalaceSequencePayload, replay: PalaceSequencePayload): boolean {
  return checkPalacePractice(study, replay).ok;
}
