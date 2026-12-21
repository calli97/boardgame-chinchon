// Chinchón (reglas argentinas comunes). Ver README para las reglas tal como
// están implementadas. Corre en el host con goja: nada de Math.random ni
// Date.now; la aleatoriedad es ctx.random.
import {
  accept, defineGame, nextPlayer, reject, seatOrder, sortCards, spanishDeck, without,
  type MoveContext, type PlayerID, type Random,
} from "@boardgames/logic";
import { bestArrangement, cardPoints, isChinchon } from "./melds.ts";

export const HAND_SIZE = 7;

export interface Config {
  /** Puntaje que elimina (al llegar o pasarse). */
  limit: number;
  /** Máximo de puntos sueltos para poder cortar. */
  cutMax: number;
  jokers: boolean;
  /** Mazos: 1 hasta 4 jugadores, 2 con 5 o 6. */
  decks: number;
}

export interface HandResult {
  cards: string[];
  melds: string[][];
  leftover: string[];
  /** Puntos que suma esta ronda (-10 si cortó con todo ligado). */
  points: number;
}

export interface RoundSummary {
  round: number;
  cutter: PlayerID;
  chinchon: boolean;
  hands: Record<PlayerID, HandResult>;
  /** Puntajes después de la ronda. */
  scores: Record<PlayerID, number>;
  eliminated: PlayerID[];
}

export interface State {
  config: Config;
  order: PlayerID[];
  scores: Record<PlayerID, number>;
  /** Ronda en que quedó eliminado cada uno (null = sigue). */
  out: Record<PlayerID, number | null>;
  round: number;
  dealer: PlayerID;
  phase: "jugando" | "resumen" | "fin";
  turn: PlayerID;
  /** El jugador de turno ya levantó carta. */
  drawn: boolean;
  /** Carta que levantó del pozo este turno (no la puede tirar). */
  fromPile: string | null;
  hands: Record<PlayerID, string[]>;
  stock: string[];
  pile: string[];
  last: RoundSummary | null;
  /** Ganadores (al terminar). */
  winners: PlayerID[];
  /** Últimas jugadas, públicas. */
  log: string[];
}

export type Move =
  | { type: "robar"; from: "mazo" | "pozo" }
  | { type: "tirar"; card: string }
  | { type: "cortar"; card: string }
  | { type: "seguir" };

export interface View {
  config: Config;
  order: PlayerID[];
  scores: Record<PlayerID, number>;
  out: Record<PlayerID, number | null>;
  round: number;
  dealer: PlayerID;
  phase: State["phase"];
  turn: PlayerID;
  drawn: boolean;
  fromPile: string | null;
  /** Mis cartas (vacío para espectadores). */
  hand: string[];
  /** Cuántas cartas tiene cada uno. */
  counts: Record<PlayerID, number>;
  stock: number;
  pileTop: string | null;
  pileCount: number;
  last: RoundSummary | null;
  winners: PlayerID[];
  log: string[];
  /** Si corto tirando cada carta, cuántos puntos me quedan (solo para mí, en mi turno después de levantar). */
  cutOptions: Record<string, number> | null;
}

const alive = (s: State) => (id: PlayerID) => s.out[id] === null;

function config(ctx: { players: readonly unknown[]; options: Readonly<Record<string, unknown>> }): Config {
  const o = ctx.options;
  const num = (v: unknown, d: number) => (typeof v === "number" && isFinite(v) ? v : d);
  return {
    limit: num(o.limite, 100),
    cutMax: num(o.corte, 5),
    jokers: o.comodines === undefined ? true : !!o.comodines,
    decks: ctx.players.length > 4 ? 2 : 1,
  };
}

function deal(s: State, dealer: PlayerID, random: Random): State {
  const deck = random.shuffle(spanishDeck({ size: 48, jokers: s.config.jokers ? 2 : 0, copies: s.config.decks }));
  const hands: Record<PlayerID, string[]> = {};
  const players = s.order.filter(alive(s));
  let k = 0;
  for (const p of players) hands[p] = deck.slice(k, (k += HAND_SIZE));
  for (const p of s.order) if (!hands[p]) hands[p] = [];
  const pile = [deck[k++]!];
  const first = nextPlayer(s.order, dealer, alive(s))!;
  return {
    ...s,
    round: s.round + 1,
    dealer,
    phase: "jugando",
    turn: first,
    drawn: false,
    fromPile: null,
    hands,
    stock: deck.slice(k),
    pile,
    log: [`Ronda ${s.round + 1}: reparte ${dealer}`],
  };
}

function addLog(s: State, line: string): string[] {
  return s.log.concat([line]).slice(-8);
}

function draw(s: State, player: PlayerID, from: "mazo" | "pozo", ctx: MoveContext) {
  let stock = s.stock;
  let pile = s.pile;
  let cardId: string;
  let reshuffled = false;
  if (from === "pozo") {
    if (pile.length === 0) return reject("pozo_vacio", "el pozo está vacío");
    cardId = pile[pile.length - 1]!;
    pile = pile.slice(0, -1);
  } else {
    if (stock.length === 0) {
      // Se mezcla el pozo (menos la de arriba) y pasa a ser el mazo.
      if (pile.length <= 1) return reject("sin_cartas", "no quedan cartas para levantar");
      stock = ctx.random.shuffle(pile.slice(0, -1));
      pile = pile.slice(-1);
      reshuffled = true;
    }
    cardId = stock[0]!;
    stock = stock.slice(1);
  }
  const hands = { ...s.hands, [player]: s.hands[player]!.concat([cardId]) };
  return accept<State>({
    ...s, stock, pile, hands, drawn: true, fromPile: from === "pozo" ? cardId : null,
    log: addLog(s, `${player} levantó del ${from}${reshuffled ? " (se mezcló el pozo)" : ""}`),
  });
}

function discard(s: State, player: PlayerID, cardId: string) {
  const hand = without(s.hands[player]!, cardId);
  if (!hand) return null;
  return { ...s, hands: { ...s.hands, [player]: hand }, pile: s.pile.concat([cardId]) };
}

function scoreRound(s: State, cutter: PlayerID): State {
  const hands: Record<PlayerID, HandResult> = {};
  const scores = { ...s.scores };
  const cutterHand = s.hands[cutter]!;
  const chinchon = isChinchon(cutterHand);
  for (const p of s.order.filter(alive(s))) {
    const a = bestArrangement(s.hands[p]!);
    let points = a.points;
    if (p === cutter && a.leftover.length === 0) points = -10;
    hands[p] = { cards: sortCards(s.hands[p]!), melds: a.melds, leftover: a.leftover, points };
    scores[p] = scores[p]! + points;
  }
  const out = { ...s.out };
  const eliminated: PlayerID[] = [];
  let winners: PlayerID[] = [];
  if (chinchon) {
    winners = [cutter];
  } else {
    for (const p of s.order) if (out[p] === null && scores[p]! >= s.config.limit) {
      out[p] = s.round;
      eliminated.push(p);
    }
    const left = s.order.filter((p) => out[p] === null);
    if (left.length === 1) winners = left;
    else if (left.length === 0) {
      // Todos se pasaron en la misma ronda: gana el de menos puntos.
      const min = Math.min(...eliminated.map((p) => scores[p]!));
      winners = eliminated.filter((p) => scores[p] === min);
    }
  }
  const last: RoundSummary = { round: s.round, cutter, chinchon, hands, scores, eliminated };
  const log = addLog(s, chinchon ? `¡${cutter} cortó con CHINCHÓN!` : `${cutter} cortó`);
  return { ...s, scores, out, last, winners, phase: winners.length ? "fin" : "resumen", log, drawn: false, fromPile: null };
}

/** Puntos sueltos si corto tirando cada carta (null si no estoy en condiciones de cortar). */
export function cutOptions(s: State, player: PlayerID): Record<string, number> | null {
  if (s.phase !== "jugando" || s.turn !== player || !s.drawn) return null;
  const out: Record<string, number> = {};
  for (const c of s.hands[player]!) {
    if (c === s.fromPile) continue;
    out[c] = bestArrangement(without(s.hands[player]!, c)!).points;
  }
  return out;
}

export default defineGame<State, Move, View>({
  setup(ctx) {
    if (ctx.players.length < 2 || ctx.players.length > 6) throw new Error("el chinchón es de 2 a 6 jugadores");
    const order = seatOrder(ctx.players);
    const scores: Record<PlayerID, number> = {};
    const out: Record<PlayerID, number | null> = {};
    for (const p of order) {
      scores[p] = 0;
      out[p] = null;
    }
    const base: State = {
      config: config(ctx), order, scores, out, round: 0, dealer: order[order.length - 1]!, phase: "jugando",
      turn: order[0]!, drawn: false, fromPile: null, hands: {}, stock: [], pile: [], last: null, winners: [], log: [],
    };
    // Reparte el último: empieza el primero.
    return deal(base, order[order.length - 1]!, ctx.random);
  },

  move(s, player, m, ctx) {
    if (!m || typeof m !== "object") return reject("jugada", "jugada inválida");
    if (s.phase === "fin") return reject("terminado", "la partida terminó");
    if (s.phase === "resumen") {
      if (m.type !== "seguir") return reject("resumen", "la ronda terminó: tocá seguir");
      if (s.out[player] !== null) return reject("eliminado", "quedaste eliminado");
      return accept(deal(s, nextPlayer(s.order, s.dealer, alive(s))!, ctx.random));
    }
    if (player !== s.turn) return reject("turno", "no es tu turno");
    switch (m.type) {
      case "robar":
        if (s.drawn) return reject("ya_robo", "ya levantaste: ahora tirá una carta o cortá");
        if (m.from !== "mazo" && m.from !== "pozo") return reject("jugada", "levantá del mazo o del pozo");
        return draw(s, player, m.from, ctx);
      case "tirar":
      case "cortar": {
        if (!s.drawn) return reject("falta_robar", "primero levantá una carta");
        if (typeof m.card !== "string") return reject("jugada", "falta la carta");
        if (m.card === s.fromPile) return reject("misma_carta", "no podés tirar la carta que levantaste del pozo");
        const next = discard(s, player, m.card);
        if (!next) return reject("no_la_tenes", "no tenés esa carta");
        if (m.type === "cortar") {
          const a = bestArrangement(next.hands[player]!);
          if (a.points > s.config.cutMax) {
            return reject("no_corta", `para cortar te pueden quedar hasta ${s.config.cutMax} puntos sueltos (te quedan ${a.points})`);
          }
          return accept(scoreRound(next, player));
        }
        return accept<State>({
          ...next, drawn: false, fromPile: null, turn: nextPlayer(s.order, player, alive(s))!,
          log: addLog(s, `${player} tiró`),
        });
      }
      case "seguir":
        return reject("jugando", "la ronda sigue");
      default:
        return reject("jugada", "jugada desconocida");
    }
  },

  view(s, viewer) {
    const counts: Record<PlayerID, number> = {};
    for (const p of s.order) counts[p] = s.hands[p]!.length;
    const mine = viewer !== null && s.hands[viewer] ? s.hands[viewer]! : [];
    return {
      config: s.config, order: s.order, scores: s.scores, out: s.out, round: s.round, dealer: s.dealer, phase: s.phase,
      turn: s.turn, drawn: s.drawn, fromPile: viewer === s.turn ? s.fromPile : null, hand: mine, counts,
      stock: s.stock.length, pileTop: s.pile.length ? s.pile[s.pile.length - 1]! : null, pileCount: s.pile.length,
      // Las manos de la ronda se muestran solo en el resumen (y al final).
      last: s.phase === "jugando" ? null : s.last, winners: s.winners, log: s.log,
      cutOptions: viewer !== null ? cutOptions(s, viewer) : null,
    };
  },

  status(s) {
    if (s.phase === "fin") {
      const rest = s.order.filter((p) => s.winners.indexOf(p) < 0);
      // Después del ganador: los que siguen en juego, y los eliminados del último al primero.
      const key = (p: PlayerID) => (s.out[p] === null ? 1e6 : s.out[p]!) * 1e4 - s.scores[p]!;
      rest.sort((a, b) => key(b) - key(a));
      const ranking: PlayerID[][] = [s.winners.slice()];
      for (const p of rest) {
        const prev = ranking[ranking.length - 1]!;
        if (ranking.length > 1 && key(prev[0]!) === key(p)) prev.push(p);
        else ranking.push([p]);
      }
      return { phase: "over", ranking, scores: s.scores, label: s.last && s.last.chinchon ? "¡Chinchón!" : "Fin de la partida" };
    }
    if (s.phase === "resumen") {
      return { phase: "playing", activePlayers: s.order.filter(alive(s)), label: `Fin de la ronda ${s.round}` };
    }
    return { phase: "playing", activePlayers: [s.turn], label: `Ronda ${s.round}` };
  },
});

export { cardPoints };
