# Chinchón para BoardGames

Juego de cartas con baraja española para [Boardgames-host](https://github.com/calli97/Boardgames-host).
Se instala desde el panel del admin con `calli97/boardgame-chinchon`.

## Reglas (tal como están implementadas)

- **Jugadores:** 2 a 6. Hasta 4 se juega con un mazo de 48 cartas; con 5 o 6,
  con dos mazos juntos (96 cartas).
- **Comodines:** opción "Con 2 comodines" (por defecto sí): 2 por mazo.
- **Reparto:** 7 cartas a cada uno y una carta boca arriba al pozo. Reparte
  cada ronda el siguiente jugador; empieza el que está después del que reparte.
- **Turno:** levantar una carta del mazo o la de arriba del pozo, y después
  tirar una al pozo (no se puede tirar la misma que se levantó del pozo). Si
  el mazo se acaba, se mezcla el pozo (menos la de arriba) y pasa a ser mazo.
- **Combinaciones:**
  - grupo: 3 o más cartas del mismo número;
  - escalera: 3 o más cartas seguidas del mismo palo (1 a 12, sin dar la vuelta).
  - Los comodines reemplazan cualquier carta, pero cada combinación necesita
    al menos 2 cartas de verdad.
- **Cortar:** en lugar de tirar normalmente, se tira una carta y se corta si
  las 7 que quedan dejan como mucho 5 puntos sueltos (opción "Máximo de puntos
  sueltos para cortar"). El juego arma solo la mejor combinación de cada mano.
- **Puntos de la ronda:** cada jugador suma el valor de sus cartas sueltas
  (el número de la carta; el comodín suelto vale **50**). Quien corta con las 7
  ligadas suma **−10**. Los demás no pueden "acomodar" cartas en las
  combinaciones del que cortó.
- **Chinchón:** cortar con 7 cartas seguidas del mismo palo sin comodines gana
  la partida en el acto.
- **Eliminación:** quien llega o pasa el límite (opción, por defecto 100) queda
  eliminado. Gana el último que queda. Si en una ronda se pasan todos los que
  quedaban, gana el de menos puntos (o empatan).
- **Resumen:** al cortar se muestran las manos de todos con sus combinaciones;
  cualquier jugador que sigue en juego reparte la ronda siguiente.

### Información oculta

Cada jugador ve solo sus cartas; de los demás, cuántas tienen. Se ve la carta
de arriba del pozo y cuántas quedan en el mazo. Las manos se muestran recién en
el resumen de la ronda. Los tests lo chequean con `checkNoLeaks` en partidas al
azar de 2 a 6 jugadores.

## Ordenar la mano

Se arrastran las cartas con el dedo o el mouse, también fuera del turno. El
orden propio se mantiene y las cartas nuevas van al final; "por palo" y "por
número" vuelven a ordenarlas solas. Un toque sin mover elige la carta para tirar
o cortar. Está en `SortableHand.tsx`. Es solo de la pantalla: no viaja al host.

## Animaciones

Al levantar, tirar o cortar se ve la mano que lleva la carta. De lo que otro
levanta del mazo solo se ve el dorso. Qué se anima sale de comparar dos vistas
en `src/client/effects.ts`; los dibujos están en `CardMove.tsx` y `Hand.tsx`.
El botón "Animar" las
apaga. Se anima aunque el sistema pida "reducir movimiento", porque un escritorio
remoto lo pide solo (`animated.ts`).

Cada animación empieza cuando el navegador está dibujando la ventana
(`drawing.ts`). Si otra ventana la tapa, espera y se ve al volver. Si la partida
avanzó más de tres jugadas mientras tanto, va directo a las últimas.

## Desarrollo

```bash
npm install
npm run dev      # host de prueba: cambiá de jugador arriba
npm test
npm run build    # dist/ + chequeo de logic.js
```

Publicar: subir `version` en `boardgame.json` y `package.json` y pushear el tag
`vX.Y.Z`; la Action arma el zip y crea el release.
