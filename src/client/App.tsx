import { useEffect, useMemo, useState } from "react";
import { card, sortCards } from "@boardgames/logic";
import { LazyMotion, domAnimation } from "motion/react";
import type { Move, View } from "../logic/game.ts";
import { bestArrangement } from "../logic/melds.ts";
import { useAnimated } from "./animated.ts";
import { Card, CardBack, cardLabel } from "./Card.tsx";
import { CardMove } from "./CardMove.tsx";
import { useDrawn } from "./drawing.ts";
import { planEffect, type Effect } from "./effects.ts";
import { MotionButton } from "./MotionButton.tsx";
import { SortableHand } from "./SortableHand.tsx";

type SortMode = "palo" | "numero" | "libre";

function byNumber(ids: string[]): string[] {
  const k = (id: string) => {
    const c = card(id);
    return c.joker ? 100 : c.rank * 4 + "ocebc".indexOf(c.suit);
  };
  return ids.slice().sort((a, b) => k(a) - k(b));
}

export function App() {
  const g = useDrawn(useAnimated<View, Move, Effect>(planEffect));
  const [sel, setSel] = useState<string | null>(null);
  const [mode, setMode] = useState<SortMode>("palo");
  const v = g.view;
  const hand = v?.hand ?? [];
  // Orden propio: se mantiene entre turnos y las cartas nuevas van al final.
  const [manual, setManual] = useState<string[]>([]);
  useEffect(() => {
    setManual((m) => [...m.filter((c) => hand.includes(c)), ...hand.filter((c) => !m.includes(c))]);
    if (sel && !hand.includes(sel)) setSel(null);
  }, [hand.join(",")]);
  const shown = mode === "palo" ? sortCards(hand) : mode === "numero" ? byNumber(hand) : manual;
  const arr = useMemo(() => (hand.length ? bestArrangement(hand.length === 8 && sel ? hand.filter((c) => c !== sel) : hand) : null), [hand.join(","), sel]);

  if (!g.ready || !v) return <p className="muted pad">Cargando…</p>;
  const name = g.nameOf;
  const myTurn = g.myTurn && v.phase === "jugando";
  const cut = sel && v.cutOptions ? v.cutOptions[sel] : undefined;
  const anim = g.animation;
  const fx = anim?.effect;
  // Mientras viaja, la carta levantada ya no está en su pila (ni la tirada en la mano).
  const pileTop = fx?.type === "levantar" ? anim!.next.pileTop : v.pileTop;
  const stock = fx?.type === "levantar" ? anim!.next.stock : v.stock;
  const thrown = fx?.type === "tirar" && fx.player === g.me ? fx.card : null;
  const send = async (m: Move) => {
    const r = await g.sendMove(m);
    if (r.ok && (m.type === "tirar" || m.type === "cortar")) setSel(null);
  };
  const moveLeft = (id: string) => {
    setMode("libre");
    setManual((m) => {
      const base = mode === "libre" ? m : shown;
      const i = base.indexOf(id);
      if (i <= 0) return base;
      const out = base.slice();
      [out[i - 1], out[i]] = [out[i]!, out[i - 1]!];
      return out;
    });
  };

  return (
    <LazyMotion features={domAnimation} strict>
    <main>
      <header className="scores">
        {v.order.map((p) => (
          <div key={p} data-spot={`seat:${p}`} className={"score" + (v.turn === p && v.phase === "jugando" ? " turn" : "") + (v.out[p] !== null ? " out" : "")}>
            <span className="who">{name(p)}{p === g.me ? " (vos)" : ""}</span>
            <b>{v.scores[p]}</b>
            <span className="small muted">{v.out[p] !== null ? "eliminado" : v.phase === "jugando" ? `${v.counts[p]} cartas` : ""}</span>
          </div>
        ))}
      </header>
      <p className="muted small center">Ronda {v.round} · se elimina con {v.config.limit} · corte con {v.config.cutMax} o menos{v.config.decks > 1 ? " · 2 mazos" : ""}</p>

      {v.phase === "jugando" && (
        <section className="table">
          <div className="pile">
            <div data-spot="mazo"><CardBack label={String(stock)} /></div>
            <button disabled={!myTurn || v.drawn || g.busy} onClick={() => send({ type: "robar", from: "mazo" })}>Levantar del mazo</button>
          </div>
          <div className="pile">
            <div data-spot="pozo">{pileTop ? <Card id={pileTop} /> : <div className="card empty" />}</div>
            <button disabled={!myTurn || v.drawn || !v.pileTop || g.busy} onClick={() => send({ type: "robar", from: "pozo" })}>Levantar del pozo</button>
          </div>
        </section>
      )}

      {v.phase === "jugando" && (
        <p className="status center">
          {myTurn ? (v.drawn ? "Elegí una carta para tirar (o para cortar)" : "Te toca: levantá una carta") : `Juega ${name(v.turn)}`}
        </p>
      )}

      {g.me && v.phase === "jugando" && v.out[g.me] === null && (
        <section className="hand-area">
          <SortableHand ids={shown} onOrder={(ids) => { setMode("libre"); setManual(ids); }}>
            {(id, drag) => (
              <Card key={id} {...drag} id={id} spot={`card:${id}`} away={thrown === id} selected={sel === id} onClick={() => setSel(sel === id ? null : id)}
                hint={v.cutOptions && v.cutOptions[id] !== undefined && v.cutOptions[id]! <= v.config.cutMax ? "corta" : id === v.fromPile ? "pozo" : undefined} />
            )}
          </SortableHand>
          <div className="row">
            <span className="small muted">Ordenar:</span>
            {(["palo", "numero"] as const).map((m) => (
              <button key={m} className={"chip" + (mode === m ? " on" : "")} onClick={() => setMode(m)}>{m === "palo" ? "por palo" : "por número"}</button>
            ))}
            {sel && <button className="chip" onClick={() => moveLeft(sel)}>◀ mover</button>}
          </div>
          {arr && (
            <p className="small muted">
              {arr.melds.length ? `Ligadas: ${arr.melds.map((m) => m.length).join(" + ")}` : "Sin ligadas"} · sueltas: {arr.points} puntos
              {hand.length === 8 && sel ? " (sin la elegida)" : ""}
            </p>
          )}
          {myTurn && v.drawn && (
            <div className="row actions">
              <button disabled={!sel || sel === v.fromPile || g.busy} onClick={() => sel && send({ type: "tirar", card: sel })}>
                Tirar{sel ? ` ${cardLabel(sel)}` : ""}
              </button>
              <button className="cut" disabled={!sel || cut === undefined || cut > v.config.cutMax || g.busy} onClick={() => sel && send({ type: "cortar", card: sel })}>
                Cortar{cut !== undefined ? (cut === 0 ? " (todo ligado: −10)" : ` (${cut} sueltos)`) : ""}
              </button>
            </div>
          )}
        </section>
      )}
      {g.me && v.out[g.me] !== null && v.phase !== "fin" && <p className="center muted">Quedaste eliminado. Podés seguir mirando.</p>}
      {!g.me && <p className="center muted">Estás mirando: no ves las cartas de nadie.</p>}

      {(v.phase === "resumen" || v.phase === "fin") && v.last && (
        <section className="summary">
          <h2>{v.last.chinchon ? `¡${name(v.last.cutter)} cortó con chinchón!` : `${name(v.last.cutter)} cortó · ronda ${v.last.round}`}</h2>
          {Object.entries(v.last.hands).map(([p, h]) => (
            <div key={p} className="sum-row">
              <div className="sum-head">
                <b>{name(p)}</b>
                <span>{h.points > 0 ? "+" : ""}{h.points} → {v.last!.scores[p]}{v.last!.eliminated.includes(p) ? " · eliminado" : ""}</span>
              </div>
              <div className="sum-cards">
                {h.melds.map((m, i) => (
                  <span key={i} className="meld">{m.map((c) => <Card key={c} id={c} small />)}</span>
                ))}
                {h.leftover.length > 0 && <span className="meld loose">{h.leftover.map((c) => <Card key={c} id={c} small />)}</span>}
              </div>
            </div>
          ))}
          {v.phase === "resumen" && g.me && v.out[g.me] === null && (
            <button onClick={() => send({ type: "seguir" })} disabled={g.busy}>Repartir la ronda {v.round + 1}</button>
          )}
        </section>
      )}

      {v.phase === "fin" && (
        <p className="big center">🏆 {v.winners.map(name).join(" y ")} {v.winners.length > 1 ? "ganaron" : "ganó"}</p>
      )}

      {g.lastError && <p className="error center">{g.lastError.message}</p>}

      <details className="log">
        <summary>Jugadas</summary>
        <ol>{v.log.map((l, i) => <li key={i}>{l.replace(/\bp\d\b/g, (p) => name(p))}</li>)}</ol>
      </details>
      {anim && fx && <CardMove key={anim.id} effect={fx} mine={fx.player === g.me} seat={v.order.indexOf(fx.player)} onEnd={anim.done} />}
      <MotionButton />
    </main>
    </LazyMotion>
  );
}
