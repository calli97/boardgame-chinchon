import { test } from "node:test";
import assert from "node:assert/strict";
import { checkNoLeaks, playRandom, TestMatch } from "@boardgames/testing";
import game, { type Move, type State, type View } from "./game.ts";
import { bestArrangement, isChinchon, isMeld } from "./melds.ts";

test("combinaciones", () => {
  assert.ok(isMeld(["o5", "c5", "e5"]));
  assert.ok(isMeld(["o5", "c5", "e5", "b5"]));
  assert.ok(isMeld(["o3", "o4", "o5"]));
  assert.ok(isMeld(["o3", "o5", "J1"]));
  assert.ok(isMeld(["o3", "J1", "o4"]));
  assert.ok(isMeld(["o11", "o12", "J1", "J2"])); // 9-10-11-12
  assert.ok(isMeld(["o5", "c5", "J2"]));
  assert.ok(!isMeld(["o5", "J1", "J2"])); // hacen falta 2 de verdad
  assert.ok(!isMeld(["o3", "o4"]));
  assert.ok(!isMeld(["o3", "c4", "o5"]));
  assert.ok(!isMeld(["o3", "o6", "J1"]));
  assert.ok(!isMeld(["o3", "o3.2", "o4"]));
  assert.ok(isMeld(["o7", "o8", "o9"])); // mazo de 48: 7-8-9 sigue
  assert.ok(!isMeld(["o12", "o1", "o2"])); // no da la vuelta
});

test("mejor forma de bajar", () => {
  let a = bestArrangement(["o1", "o2", "o3", "c7", "e7", "b7", "b12"]);
  assert.equal(a.points, 12);
  assert.deepEqual(a.leftover, ["b12"]);
  a = bestArrangement(["o1", "o2", "o3", "o4", "c4", "e4", "b1"]);
  // o1-o2-o3 + o4-c4-e4 deja b1 (1 punto), mejor que o1..o4 + c4,e4 sueltos.
  assert.equal(a.points, 1);
  a = bestArrangement(["J1", "o2", "o4", "c9", "e9", "b9", "c1"]);
  assert.equal(a.points, 1);
  a = bestArrangement(["J1", "c2", "e5", "b7", "o10", "c11", "e12"]);
  assert.equal(a.points, 50 + 2 + 5 + 7 + 10 + 11 + 12);
  assert.ok(isChinchon(["e3", "e4", "e5", "e6", "e7", "e8", "e9"]));
  assert.ok(!isChinchon(["e3", "e4", "e5", "e6", "e7", "e8", "J1"]));
  assert.ok(!isChinchon(["e3", "e4", "e5", "e6", "e7", "e8", "c9"]));
});

function fixed(m: TestMatch<State, Move, View>, patch: (s: State) => void) {
  const s = m.state;
  patch(s);
  m.setState(s);
}

test("reparto y turnos", () => {
  const m = new TestMatch(game, { players: 3, seed: "r" });
  const s = m.state;
  assert.equal(s.config.decks, 1);
  assert.equal(s.config.jokers, true);
  for (const p of s.order) assert.equal(s.hands[p]!.length, 7);
  assert.equal(s.pile.length, 1);
  assert.equal(s.stock.length, 50 - 21 - 1);
  assert.deepEqual(m.active(), ["p1"]);
  m.reject("p2", { type: "robar", from: "mazo" }, "turno");
  m.reject("p1", { type: "tirar", card: s.hands.p1![0]! }, "falta_robar");
  m.play("p1", { type: "robar", from: "pozo" });
  const top = s.pile[0]!;
  assert.equal(m.state.hands.p1!.length, 8);
  m.reject("p1", { type: "tirar", card: top }, "misma_carta");
  m.reject("p1", { type: "robar", from: "mazo" }, "ya_robo");
  m.reject("p1", { type: "tirar", card: "zz" }, "no_la_tenes");
  m.play("p1", { type: "tirar", card: m.state.hands.p1![0]! });
  assert.deepEqual(m.active(), ["p2"]);
  assert.equal(m.view("p2").counts.p1, 7);
  const big = new TestMatch(game, { players: 6, seed: "g", options: { comodines: false } });
  assert.equal(big.state.config.decks, 2);
  assert.equal(big.state.stock.length + big.state.pile.length + 42, 96);
});

test("cortar: con puntos permitidos, -10 con todo ligado, y no si pasa el máximo", () => {
  const m = new TestMatch(game, { players: 2, seed: "c" });
  fixed(m, (s) => {
    s.hands.p1 = ["o1", "o2", "o3", "c7", "e7", "b7", "b4"];
    s.hands.p2 = ["c1", "c2", "c3", "e10", "e11", "b11", "o12"];
    s.stock = ["b2", ...s.stock.filter((c) => !["b2"].includes(c))];
  });
  m.play("p1", { type: "robar", from: "mazo" }); // b2
  const opts = m.view("p1").cutOptions!;
  assert.equal(opts.b4, 2);
  assert.equal(opts.b2, 4);
  assert.equal(opts.o1, 2 + 3 + 4 + 2); // sin o1 quedan sueltas o2, o3, b4 y b2
  assert.equal(m.view("p2").cutOptions, null);
  m.play("p1", { type: "cortar", card: "b4" });
  const st = m.state;
  assert.equal(st.last!.hands.p1!.points, 2);
  assert.equal(st.last!.hands.p2!.points, 44);
  assert.deepEqual(st.scores, { p1: 2, p2: 44 });
});

test("cortar suma puntos y elimina", () => {
  const m = new TestMatch(game, { players: 3, seed: "e", options: { limite: 50 } });
  fixed(m, (s) => {
    s.hands.p1 = ["o1", "o2", "o3", "c7", "e7", "b7", "o5"];
    s.hands.p2 = ["c12", "c11", "e10", "e12", "b11", "o11", "b10"]; // 3 onces + sueltas
    s.hands.p3 = ["c4", "c5", "c6", "e2", "e3", "b2", "b3"];
    s.scores.p2 = 30;
    s.stock = ["o4", ...s.stock.filter((c) => c !== "o4")];
  });
  m.play("p1", { type: "robar", from: "mazo" });
  m.play("p1", { type: "cortar", card: "o5" }); // o1-o4 + tres sietes: todo ligado
  const st = m.state;
  assert.equal(st.phase, "resumen");
  assert.equal(st.last!.hands.p1!.points, -10);
  assert.equal(st.scores.p1, -10);
  // p2: c11,b11,o11 ligadas; sueltas c12,e10,e12,b10 = 44 → 74 ≥ 50: eliminado
  assert.equal(st.last!.hands.p2!.points, 44);
  assert.equal(st.out.p2, 1);
  // p3: c4-c5-c6 + e2,b2 / e3,b3 sueltas → 10
  assert.equal(st.last!.hands.p3!.points, 10);
  assert.equal(m.view(null).last!.hands.p2!.cards.length, 7); // en el resumen se ven las manos
  m.reject("p2", { type: "seguir" }, "eliminado");
  m.play("p3", { type: "seguir" });
  assert.equal(m.state.phase, "jugando");
  assert.equal(m.state.round, 2);
  assert.equal(m.state.hands.p2!.length, 0);
  assert.equal(m.view("p1").last, null);
});

test("cortar con más del máximo no se puede", () => {
  const m = new TestMatch(game, { players: 2, seed: "n" });
  fixed(m, (s) => {
    s.hands.p1 = ["o1", "o2", "o3", "c7", "e7", "b12", "b10"];
    s.stock = ["e9", ...s.stock.filter((c) => c !== "e9")];
  });
  m.play("p1", { type: "robar", from: "mazo" });
  m.reject("p1", { type: "cortar", card: "e9" }, "no_corta");
  m.play("p1", { type: "tirar", card: "e9" });
});

test("chinchón gana la partida", () => {
  const m = new TestMatch(game, { players: 3, seed: "ch" });
  fixed(m, (s) => {
    s.hands.p1 = ["e3", "e4", "e5", "e6", "e7", "e8", "b1"];
    s.stock = ["e9", ...s.stock.filter((c) => c !== "e9")];
  });
  m.play("p1", { type: "robar", from: "mazo" });
  m.play("p1", { type: "cortar", card: "b1" });
  assert.ok(m.isOver());
  const st = m.status();
  assert.ok(st.phase === "over" && st.ranking[0]![0] === "p1" && st.ranking[0]!.length === 1);
});

test("último en pie gana", () => {
  const m = new TestMatch(game, { players: 2, seed: "u", options: { limite: 20 } });
  fixed(m, (s) => {
    s.hands.p1 = ["o1", "o2", "o3", "c7", "e7", "b7", "o5"];
    s.hands.p2 = ["c12", "e10", "b11", "o9", "b8", "c6", "e4"];
    s.stock = ["o4", ...s.stock.filter((c) => c !== "o4")];
  });
  m.play("p1", { type: "robar", from: "mazo" }).play("p1", { type: "cortar", card: "o5" });
  const st = m.status();
  assert.deepEqual(st.phase === "over" && st.ranking, [["p1"], ["p2"]]);
});

test("se vuelve a mezclar el pozo cuando se acaba el mazo", () => {
  const m = new TestMatch(game, { players: 2, seed: "m" });
  fixed(m, (s) => {
    s.pile = s.pile.concat(s.stock.slice(1));
    s.stock = s.stock.slice(0, 1);
  });
  m.play("p1", { type: "robar", from: "mazo" }).play("p1", { type: "tirar", card: m.state.hands.p1![0]! });
  const before = m.state.pile.length;
  m.play("p2", { type: "robar", from: "mazo" });
  assert.equal(m.state.pile.length, 1);
  assert.equal(m.state.stock.length, before - 2);
});

// Jugador al azar que mira solo su vista: corta si puede, si no tira la carta
// que menos le conviene guardar (o una al azar).
function choose(v: View, me: string, _st: unknown, rng: { int(n: number): number }): Move {
  if (v.phase === "resumen") return { type: "seguir" };
  if (!v.drawn) return { type: "robar", from: rng.int(3) === 0 && v.pileTop ? "pozo" : "mazo" };
  const opts = v.cutOptions ?? {};
  const cards = Object.keys(opts);
  const best = cards.sort((a, b) => opts[a]! - opts[b]!)[0]!;
  if (opts[best]! <= v.config.cutMax) return { type: "cortar", card: best };
  return { type: "tirar", card: rng.int(2) ? best : cards[rng.int(cards.length)]! };
  void me;
}

const privateOf = (s: State, p: string) => (s.phase === "jugando" ? s.hands[p]! : []);

test("partidas al azar: terminan, no filtran cartas y son reproducibles", () => {
  for (let i = 0; i < 12; i++) {
    const n = 2 + (i % 5);
    const m = playRandom(game, {
      players: n, seed: "azar" + i, options: { limite: 60, comodines: i % 2 === 0 },
      choose, maxMoves: 20000,
      after: (mm) => {
        if (mm.seq % 7 === 0) checkNoLeaks(mm, privateOf);
        const s = mm.state;
        // Las cartas no se pierden ni se duplican.
        const all = [...s.stock, ...s.pile, ...Object.values(s.hands).flat()];
        const total = 48 * s.config.decks + (s.config.jokers ? 2 * s.config.decks : 0);
        if (s.phase === "jugando") {
          assert.equal(new Set(all).size, all.length);
          const alive = s.order.filter((p) => s.out[p] === null).length;
          assert.equal(all.length, total, `ronda ${s.round} con ${alive} jugadores`);
        }
      },
    });
    assert.ok(m.isOver());
    m.checkDeterministic(game);
  }
});
