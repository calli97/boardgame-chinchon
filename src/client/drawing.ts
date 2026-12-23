// ¿El navegador está dibujando esta ventana? Tapada por otra, sigue "visible"
// pero dibuja 2 o 3 cuadros por segundo, y lo que se anime ahí no lo ve nadie.
import { useEffect, useState } from "react";
import { gameClient, type UseAnimatedGame } from "@boardgames/react";

/** Entre dos cuadros de una ventana a la vista pasa menos que esto, aun en un equipo lento. */
const MAX_GAP = 200;
/** Lo que puede durar una jugada animándose. Si se pasa, algo se trabó: se sigue de largo. */
const MAX_PLAYING = 6000;
/** Con más jugadas atrasadas que estas, la que está esperando ya no interesa. */
const MAX_BEHIND = 3;

/** Lo que hace falta de window, para poder probarlo sin navegador. */
export interface DrawingEnv {
  requestAnimationFrame(fn: (time: number) => void): number;
  cancelAnimationFrame(id: number): void;
  /** Con el foco adentro del juego, alguien lo está mirando aunque dibuje lento. */
  hasFocus(): boolean;
}
const browser: DrawingEnv = {
  requestAnimationFrame: (fn) => window.requestAnimationFrame(fn),
  cancelAnimationFrame: (id) => window.cancelAnimationFrame(id),
  hasFocus: () => document.hasFocus(),
};

/** Llama a `fn` apenas la ventana se dibuja de verdad. Devuelve cómo cancelarlo. */
export function whenDrawn(fn: () => void, env: DrawingEnv = browser): () => void {
  if (env.hasFocus()) {
    fn();
    return () => {};
  }
  let last: number | null = null;
  let id = env.requestAnimationFrame(function frame(time) {
    if (env.hasFocus() || (last !== null && time - last <= MAX_GAP)) return fn();
    last = time;
    id = env.requestAnimationFrame(frame);
  });
  return () => env.cancelAnimationFrame(id);
}

/** El juego, con la animación recién cuando la ventana se dibuja: si otra la tapa, espera. */
export function useDrawn<V, M, E>(g: UseAnimatedGame<V, M, E>): UseAnimatedGame<V, M, E> {
  const anim = g.animation;
  const [drawn, setDrawn] = useState(0);
  useEffect(() => (anim ? whenDrawn(() => setDrawn(anim.id)) : undefined), [anim?.id]);
  const started = anim !== null && drawn === anim.id;
  useEffect(() => {
    if (!anim) return;
    if (started) {
      const t = setTimeout(anim.done, MAX_PLAYING);
      return () => clearTimeout(t);
    }
    // Esperando: si la partida siguió mucho, ir a lo último.
    const check = () => {
      if (gameClient().snapshot.seq - g.seq > MAX_BEHIND) anim.done();
    };
    check();
    return gameClient().subscribe(check);
  }, [anim?.id, started]);
  return { ...g, animation: started ? anim : null };
}
