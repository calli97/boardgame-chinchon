// Qué animar en cada jugada, comparando la vista de antes con la de después.
import type { View } from "../logic/game.ts";

export type Effect =
  /** `card` es null si no se puede saber qué levantó (del mazo, otro jugador). */
  | { type: "levantar"; player: string; from: "mazo" | "pozo"; card: string | null }
  | { type: "tirar"; player: string; card: string; cut: boolean };

export function planEffect(prev: View, next: View): Effect | null {
  if (prev.phase !== "jugando" || next.round !== prev.round) return null;
  const player = prev.turn;
  if (prev.drawn) {
    if (next.drawn || !next.pileTop) return null;
    return { type: "tirar", player, card: next.pileTop, cut: next.phase !== "jugando" };
  }
  if (!next.drawn) return null;
  // Del mazo nunca cambia la carta de arriba del pozo, ni cuando se mezcla.
  if (next.pileTop !== prev.pileTop) return { type: "levantar", player, from: "pozo", card: prev.pileTop };
  return { type: "levantar", player, from: "mazo", card: next.hand.find((c) => !prev.hand.includes(c)) ?? null };
}
