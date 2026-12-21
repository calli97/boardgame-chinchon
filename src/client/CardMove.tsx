// La mano que tira o levanta una carta. Se dibuja en una capa sobre la página
// y viaja entre elementos reales: los busca por data-spot al empezar.
import { useLayoutEffect, useRef, useState } from "react";
import * as m from "motion/react-m";
import { Card, CardBack } from "./Card.tsx";
import type { Effect } from "./effects.ts";
import { HandBack, HandThumb } from "./Hand.tsx";

type Point = { x: number; y: number };

const SLEEVES = ["#3b6fd4", "#c0392b", "#7b4bb3", "#d9822b", "#2a9d8f", "#555f6d"];

/** Centro de un elemento marcado, relativo a la capa. */
function center(layer: HTMLElement, spot: string): Point | null {
  const el = [...document.querySelectorAll<HTMLElement>("[data-spot]")].find((e) => e.dataset.spot === spot);
  if (!el) return null;
  const a = el.getBoundingClientRect();
  const b = layer.getBoundingClientRect();
  return { x: a.left + a.width / 2 - b.left, y: a.top + a.height / 2 - b.top };
}

export function CardMove({ effect, mine, seat, onEnd }: { effect: Effect; mine: boolean; seat: number; onEnd: () => void }) {
  const layer = useRef<HTMLDivElement>(null);
  const [route, setRoute] = useState<{ from: Point; to: Point } | null>(null);
  useLayoutEffect(() => {
    const at = (spot: string) => center(layer.current!, spot);
    const seatAt = at(`seat:${effect.player}`);
    const own = mine ? at("hand") ?? seatAt : seatAt;
    const [from, to] =
      effect.type === "tirar" ? [mine ? at(`card:${effect.card}`) ?? own : own, at("pozo")] : [at(effect.from), own];
    if (from && to) setRoute({ from, to });
    else onEnd();
  }, []);

  return (
    <div className="fx" ref={layer} aria-hidden="true">
      {route && (effect.type === "tirar" ? <Throw {...route} effect={effect} mine={mine} seat={seat} onEnd={onEnd} /> : <Draw {...route} effect={effect} mine={mine} seat={seat} onEnd={onEnd} />)}
    </div>
  );
}

interface Props<T extends Effect["type"]> {
  effect: Extract<Effect, { type: T }>;
  from: Point;
  to: Point;
  mine: boolean;
  seat: number;
  onEnd: () => void;
}

const sleeve = (seat: number) => SLEEVES[seat % SLEEVES.length]!;

/** La mano lleva la carta, la suelta en el aire y la carta cae girando en el pozo. */
function Throw({ effect, from, to, mine, seat, onEnd }: Props<"tirar">) {
  // Mi mano viene desde abajo; la de los demás, desde arriba.
  const side = mine ? 1 : -1;
  const turn = mine ? 0 : 180;
  const release = { x: from.x + (to.x - from.x) * 0.72, y: from.y + (to.y - from.y) * 0.72 };
  const windUp = { x: from.x - (to.x - from.x) * 0.06, y: from.y + side * 26 };
  const T = effect.cut ? 1.5 : 1.15;
  const times = [0, 0.2, 0.36, 0.58];
  const hand = {
    initial: { x: from.x, y: from.y + side * 90, rotate: turn, opacity: 0 },
    animate: {
      x: [from.x, from.x, windUp.x, release.x, from.x],
      y: [from.y + side * 90, from.y, windUp.y, release.y, from.y + side * 160],
      rotate: [turn, turn, turn + 14, turn - 16, turn],
      opacity: [0, 1, 1, 1, 0],
    },
    transition: { duration: T, times: [...times, 0.9], ease: "easeInOut" as const },
  };
  return (
    <>
      <m.div className="fx-at" {...hand}><HandBack sleeve={sleeve(seat)} /></m.div>
      <m.div
        className="fx-at"
        initial={{ x: from.x, y: from.y, rotate: 0, scale: 1, opacity: mine ? 1 : 0 }}
        animate={{
          x: [from.x, from.x, windUp.x, release.x, to.x, to.x],
          y: [from.y, from.y, windUp.y, release.y, to.y, to.y],
          rotate: [0, 0, 14, -16, effect.cut ? 352 : -8, effect.cut ? 360 : 0],
          scale: [1, 1.05, 1.05, effect.cut ? 1.5 : 1.15, effect.cut ? 0.94 : 1, 1],
          opacity: [mine ? 1 : 0, 1, 1, 1, 1, 1],
        }}
        transition={{ duration: T, times: [...times, 0.78, 0.9], ease: "easeInOut" }}
      >
        <Card id={effect.card} />
      </m.div>
      <m.div className="fx-at" {...hand}><HandThumb /></m.div>
      {effect.cut && (
        <m.div className="fx-at" initial={{ x: to.x, y: to.y, scale: 0, opacity: 0 }} animate={{ scale: [0, 1.25, 1], opacity: 1 }} transition={{ delay: T * 0.76, duration: 0.3 }}>
          <span className="fx-cut">¡Corta!</span>
        </m.div>
      )}
      <End after={T + (effect.cut ? 0.5 : 0)} onEnd={onEnd} />
    </>
  );
}

/** La mano se estira hasta la carta y se la lleva. */
function Draw({ effect, from, to, mine, seat, onEnd }: Props<"levantar">) {
  const side = mine ? 1 : -1;
  const turn = mine ? 0 : 180;
  const T = 0.95;
  const hand = {
    initial: { x: to.x, y: to.y + side * 60, rotate: turn, opacity: 0 },
    animate: {
      x: [to.x, from.x, from.x, to.x],
      y: [to.y + side * 60, from.y, from.y, to.y],
      rotate: [turn, turn - 6, turn, turn],
      opacity: [0, 1, 1, 0],
    },
    transition: { duration: T, times: [0, 0.4, 0.5, 1], ease: "easeInOut" as const, opacity: { duration: T, times: [0, 0.3, 0.85, 1] } },
  };
  return (
    <>
      <m.div className="fx-at" {...hand}><HandBack sleeve={sleeve(seat)} /></m.div>
      <m.div
        className="fx-at"
        initial={{ x: from.x, y: from.y, scale: 1, opacity: 1 }}
        animate={{ x: [from.x, from.x, to.x], y: [from.y, from.y, to.y], scale: [1, 1.06, mine ? 1 : 0.5], opacity: [1, 1, mine ? 1 : 0] }}
        transition={{ duration: T, times: [0, 0.5, 1], ease: "easeInOut" }}
      >
        {effect.from === "pozo" && effect.card ? <Card id={effect.card} /> : <Flip card={effect.card} delay={T * 0.6} />}
      </m.div>
      <m.div className="fx-at" {...hand}><HandThumb /></m.div>
      <End after={T} onEnd={onEnd} />
    </>
  );
}

/** Carta del mazo: boca abajo, y si es mía se da vuelta en el camino. */
function Flip({ card, delay }: { card: string | null; delay: number }) {
  if (!card) return <CardBack />;
  const half = { duration: 0.12, ease: "linear" as const };
  return (
    <div className="fx-flip">
      <m.div initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} transition={{ ...half, delay }}><CardBack /></m.div>
      <m.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ ...half, delay: delay + half.duration }}><Card id={card} /></m.div>
    </div>
  );
}

/** Avisa el final con el mismo reloj que el resto de la animación. */
function End({ after, onEnd }: { after: number; onEnd: () => void }) {
  return <m.i initial={{ opacity: 0 }} animate={{ opacity: 0.01 }} transition={{ duration: after }} onAnimationComplete={onEnd} />;
}
