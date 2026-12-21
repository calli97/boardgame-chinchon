// Combinaciones del chinchón: grupos (3 o más del mismo número) y escaleras
// (3 o más seguidas del mismo palo). Los comodines reemplazan cualquier
// carta, pero cada combinación necesita al menos 2 cartas de verdad.
import { card, isJoker } from "@boardgames/logic";

/** Puntos de una carta que queda suelta: su número; el comodín vale 50. */
export const JOKER_POINTS = 50;

export function cardPoints(id: string): number {
  const c = card(id);
  return c.joker ? JOKER_POINTS : c.rank;
}

/** ¿Estas cartas forman una combinación válida? */
export function isMeld(ids: readonly string[]): boolean {
  if (ids.length < 3) return false;
  const naturals = ids.filter((id) => !isJoker(id)).map((id) => card(id));
  const jokers = ids.length - naturals.length;
  if (naturals.length < 2) return false;
  // Grupo: todas del mismo número.
  const r0 = naturals[0]!;
  if (!r0.joker && naturals.every((c) => !c.joker && c.rank === r0.rank)) return true;
  // Escalera: mismo palo, números distintos, los huecos los tapan comodines.
  if (r0.joker) return false;
  const suit = r0.suit;
  const ranks: number[] = [];
  for (const c of naturals) {
    if (c.joker || c.suit !== suit) return false;
    if (ranks.indexOf(c.rank) >= 0) return false;
    ranks.push(c.rank);
  }
  ranks.sort((a, b) => a - b);
  const span = ranks[ranks.length - 1]! - ranks[0]! + 1;
  const gaps = span - ranks.length;
  if (gaps > jokers) return false;
  // Los comodines que sobran van en las puntas: la escalera tiene que entrar en 1..12.
  return ids.length <= 12;
}

export interface Arrangement {
  melds: string[][];
  leftover: string[];
  points: number;
}

/**
 * La mejor forma de bajar la mano: combinaciones sin repetir cartas que
 * dejan la menor cantidad de puntos sueltos. Prueba todas (la mano tiene
 * 7 u 8 cartas, son pocas).
 */
export function bestArrangement(hand: readonly string[]): Arrangement {
  const n = hand.length;
  if (n > 12) throw new Error("bestArrangement: mano demasiado grande");
  const full = (1 << n) - 1;
  const melds: number[] = [];
  for (let mask = 1; mask <= full; mask++) {
    if (bitCount(mask) < 3) continue;
    const ids: string[] = [];
    for (let i = 0; i < n; i++) if (mask & (1 << i)) ids.push(hand[i]!);
    if (isMeld(ids)) melds.push(mask);
  }
  const pts = hand.map(cardPoints);
  const memo = new Map<number, { points: number; melds: number[] }>();
  const best = (rest: number): { points: number; melds: number[] } => {
    if (rest === 0) return { points: 0, melds: [] };
    const hit = memo.get(rest);
    if (hit) return hit;
    let i = 0;
    while (!(rest & (1 << i))) i++;
    const bit = 1 << i;
    // La carta i queda suelta…
    const skip = best(rest & ~bit);
    let out = { points: skip.points + pts[i]!, melds: skip.melds };
    // …o va en alguna combinación con cartas que quedan.
    for (const m of melds) {
      if (!(m & bit) || (m & rest) !== m) continue;
      const r = best(rest & ~m);
      if (r.points < out.points) out = { points: r.points, melds: [m, ...r.melds] };
    }
    memo.set(rest, out);
    return out;
  };
  const b = best(full);
  let used = 0;
  for (const m of b.melds) used |= m;
  const pick = (mask: number) => hand.filter((_, i) => mask & (1 << i));
  return { melds: b.melds.map(pick), leftover: pick(full & ~used), points: b.points };
}

function bitCount(x: number): number {
  let c = 0;
  while (x) {
    x &= x - 1;
    c++;
  }
  return c;
}

/** Chinchón: 7 cartas seguidas del mismo palo, sin comodines. */
export function isChinchon(hand: readonly string[]): boolean {
  if (hand.length !== 7 || hand.some(isJoker)) return false;
  const cards = hand.map((id) => card(id));
  const suits = new Set(cards.map((c) => (c.joker ? "J" : c.suit)));
  // Mismo palo y sin comodines: isMeld exige números distintos y sin huecos.
  return suits.size === 1 && isMeld(hand);
}
