import { test } from "node:test";
import assert from "node:assert/strict";
import type { View } from "../logic/game.ts";
import { planEffect } from "./effects.ts";

const view = (o: Partial<View>): View => ({
  config: { limit: 100, cutMax: 5, jokers: true, decks: 1 }, order: ["p1", "p2"], scores: { p1: 0, p2: 0 }, out: { p1: null, p2: null },
  round: 1, dealer: "p2", phase: "jugando", turn: "p1", drawn: false, fromPile: null, hand: ["o1", "o2"], counts: { p1: 7, p2: 7 },
  stock: 30, pileTop: "c3", pileCount: 1, last: null, winners: [], log: [], cutOptions: null, ...o,
});

test("levantar del mazo muestra la carta solo a quien la levantó", () => {
  const mine = view({ drawn: true, stock: 29, hand: ["o1", "o2", "e5"] });
  assert.deepEqual(planEffect(view({}), mine), { type: "levantar", player: "p1", from: "mazo", card: "e5" });
  const other = view({ drawn: true, stock: 29 });
  assert.deepEqual(planEffect(view({}), other), { type: "levantar", player: "p1", from: "mazo", card: null });
});

test("levantar del pozo, con y sin cartas abajo", () => {
  const e = { type: "levantar", player: "p1", from: "pozo", card: "c3" };
  assert.deepEqual(planEffect(view({}), view({ drawn: true, pileTop: null, pileCount: 0 })), e);
  assert.deepEqual(planEffect(view({ pileCount: 2 }), view({ drawn: true, pileTop: "b7" })), e);
});

test("si se mezcla el pozo, sigue siendo del mazo", () => {
  const e = planEffect(view({ stock: 0, pileCount: 9 }), view({ drawn: true, stock: 7, pileCount: 1 }));
  assert.equal(e?.type === "levantar" && e.from, "mazo");
});

test("tirar y cortar usan la carta que quedó en el pozo", () => {
  const prev = view({ drawn: true });
  assert.deepEqual(planEffect(prev, view({ turn: "p2", pileTop: "e9", pileCount: 2 })), { type: "tirar", player: "p1", card: "e9", cut: false });
  assert.deepEqual(planEffect(prev, view({ phase: "resumen", pileTop: "e9", pileCount: 2 })), { type: "tirar", player: "p1", card: "e9", cut: true });
});

test("repartir no se anima", () => {
  assert.equal(planEffect(view({ phase: "resumen" }), view({ round: 2 })), null);
});
