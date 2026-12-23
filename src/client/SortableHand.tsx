// La mano propia, que se ordena arrastrando las cartas con el dedo o el mouse.
// Mientras se arrastra, los elementos no cambian de lugar en la página (se
// perdería la captura del puntero): se corren con `translate`, y el orden nuevo
// se aplica al soltar.
import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useMotionOn } from "./animated.ts";
import { moveTo, nearest, type Point } from "./order.ts";

/** Hasta acá es un toque, que elige la carta. */
const THRESHOLD = 6;

/** Lo que hay que pasarle a cada carta mientras se arrastra alguna. */
export interface Drag {
  held?: boolean;
  shift?: Point;
}

interface Props {
  ids: string[];
  onOrder: (ids: string[]) => void;
  children: (id: string, drag: Drag) => ReactNode;
}

export function SortableHand({ ids, onOrder, children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  /** El dedo o botón apoyado, y en qué punto de la carta la agarró. */
  const press = useRef<{ pointer: number; id: string; start: Point; grab: Point } | null>(null);
  /** Hubo arrastre: el click que manda el navegador al soltar no elige la carta. */
  const dragged = useRef(false);
  const dropped = useRef<{ id: string; at: Point } | null>(null);
  /** `at`: dónde va la carta arrastrada. `slots`: el lugar de cada carta de `ids`. */
  const [drag, setDrag] = useState<{ id: string; at: Point; slots: Point[] } | null>(null);
  const animate = useMotionOn();

  const cards = () => [...root.current!.children] as HTMLElement[];
  // offsetLeft/Top no cuentan los translate.
  const measure = () => cards().map((el) => ({ x: el.offsetLeft, y: el.offsetTop }));

  useLayoutEffect(() => {
    if (drag) {
      // En el medio puede llegar la carta levantada, o irse la que se arrastra.
      const slots = measure();
      if (!ids.includes(drag.id)) {
        press.current = null;
        setDrag(null);
      } else if (JSON.stringify(slots) !== JSON.stringify(drag.slots)) setDrag({ ...drag, slots });
      return;
    }
    const d = dropped.current;
    dropped.current = null;
    const el = d && cards()[ids.indexOf(d.id)];
    if (el && animate) el.animate({ translate: [`${d.at.x - el.offsetLeft}px ${d.at.y - el.offsetTop}px`, "0px 0px"] }, { duration: 140, easing: "ease-out" });
  });

  const from = drag ? ids.indexOf(drag.id) : -1;
  const ready = drag !== null && from >= 0 && drag.slots.length === ids.length;
  const order = ready ? moveTo(ids, drag.id, nearest(drag.slots, drag.at)) : ids;

  const down = (e: PointerEvent) => {
    if (press.current || e.button !== 0) return;
    dragged.current = false;
    const i = cards().findIndex((el) => el.contains(e.target as Node));
    if (i < 0) return;
    const el = cards()[i]!;
    press.current = { pointer: e.pointerId, id: ids[i]!, start: { x: e.pageX, y: e.pageY }, grab: { x: e.pageX - el.offsetLeft, y: e.pageY - el.offsetTop } };
  };
  const move = (e: PointerEvent) => {
    const p = press.current;
    if (!p || p.pointer !== e.pointerId) return;
    if (!drag) {
      // Se soltó afuera antes de empezar a arrastrar.
      if (e.buttons === 0) return void (press.current = null);
      if (Math.hypot(e.pageX - p.start.x, e.pageY - p.start.y) < THRESHOLD) return;
      const el = cards()[ids.indexOf(p.id)];
      if (!el) return void (press.current = null);
      el.setPointerCapture(e.pointerId);
      dragged.current = true;
    }
    setDrag({ id: p.id, at: { x: e.pageX - p.grab.x, y: e.pageY - p.grab.y }, slots: drag?.slots ?? measure() });
  };
  const end = (e: PointerEvent, keep: boolean) => {
    if (press.current?.pointer !== e.pointerId) return;
    press.current = null;
    if (!drag) return;
    dropped.current = { id: drag.id, at: drag.at };
    setDrag(null);
    if (keep && order.join() !== ids.join()) onOrder(order);
  };

  return (
    <div
      ref={root}
      className={"hand" + (drag ? " sorting" : "") + (animate ? " smooth" : "")}
      data-spot="hand"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => end(e, true)}
      onPointerCancel={(e) => end(e, false)}
      onLostPointerCapture={(e) => end(e, false)}
      onClickCapture={(e) => {
        // detail 0 es el teclado.
        if (dragged.current && e.detail !== 0) e.stopPropagation();
        dragged.current = false;
      }}
    >
      {ids.map((id, i) => {
        if (!ready) return children(id, {});
        const held = id === drag.id;
        const to = held ? drag.at : drag.slots[order.indexOf(id)]!;
        return children(id, { held, shift: { x: to.x - drag.slots[i]!.x, y: to.y - drag.slots[i]!.y } });
      })}
    </div>
  );
}
