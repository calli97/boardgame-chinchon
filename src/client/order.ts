// Cuentas para reordenar la mano arrastrando una carta.
export type Point = { x: number; y: number };

/** El lugar más cercano a `p`. La mano puede ocupar más de un renglón. */
export function nearest(slots: Point[], p: Point): number {
  let best = 0;
  let min = Infinity;
  slots.forEach((s, i) => {
    const d = (s.x - p.x) ** 2 + (s.y - p.y) ** 2;
    if (d < min) [best, min] = [i, d];
  });
  return best;
}

/** `ids` con `id` en la posición `to`; las demás se corren sin cambiar su orden. */
export function moveTo(ids: string[], id: string, to: number): string[] {
  const out = ids.filter((c) => c !== id);
  out.splice(to, 0, id);
  return out;
}
