import type { SequencePayload } from '../types.ts';

// Recall uses the same discrete choices as sign-in, never screen coordinates or names.
export function sameRoute(study: SequencePayload, replay: SequencePayload): boolean {
  return study.sceneId === replay.sceneId && study.useCadence === replay.useCadence &&
    study.moves.length === replay.moves.length && study.moves.every((move, i) => {
      const other = replay.moves[i]!;
      return move.node === other.node && move.verb === other.verb && move.harmonic === other.harmonic &&
        move.sector === other.sector && (!study.useCadence || i === 0 || move.cadence === other.cadence);
    });
}
