import assert from "node:assert/strict";
import test from "node:test";
import { moveTo, nearest } from "./order.ts";

test("mover una carta corre las demás sin cambiarles el orden", () => {
  const ids = ["a", "b", "c", "d"];
  assert.deepEqual(moveTo(ids, "a", 2), ["b", "c", "a", "d"]);
  assert.deepEqual(moveTo(ids, "d", 0), ["d", "a", "b", "c"]);
  assert.deepEqual(moveTo(ids, "b", 3), ["a", "c", "d", "b"]);
  assert.deepEqual(moveTo(ids, "c", 2), ids);
  assert.deepEqual(ids, ["a", "b", "c", "d"]);
});

test("el lugar más cercano, con la mano en dos renglones", () => {
  const slots = [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 120, y: 0 }, { x: 30, y: 80 }, { x: 90, y: 80 }];
  assert.equal(nearest(slots, { x: 50, y: 10 }), 1);
  assert.equal(nearest(slots, { x: 85, y: 70 }), 4);
  assert.equal(nearest(slots, { x: -500, y: -500 }), 0);
  assert.equal(nearest(slots, { x: 900, y: 900 }), 4);
});
