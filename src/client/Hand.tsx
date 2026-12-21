const SKIN = "#f2c29b";
const LINE = "#a86f48";

/**
 * Mano que sostiene una carta entre el pulgar y los dedos, vista desde abajo:
 * el brazo sale hacia el borde inferior. Va en dos capas (los dedos por detrás
 * de la carta y el pulgar por delante). La carta queda centrada en (0, 0).
 */
export function HandBack({ sleeve }: { sleeve: string }) {
  return (
    <svg className="hand-art" viewBox="-60 -60 120 300" aria-hidden="true">
      <g fill={SKIN} stroke={LINE} strokeWidth={2.2} strokeLinejoin="round">
        <path d="M-16 92 L-20 250 L36 250 L34 92 Z" />
        {[[-13, 0], [1, -9], [15, -8], [29, 2]].map(([x, y]) => (
          <rect key={x} x={x! - 7} y={y! - 2} width={15} height={70} rx={7.5} />
        ))}
        <path d="M-21 48 Q-24 84 -14 104 L32 104 Q42 78 37 46 Z" />
      </g>
      <path d="M-26 136 L-34 300 L52 300 L44 136 Q9 126 -26 136 Z" fill={sleeve} stroke="#0006" strokeWidth={2.2} />
      <path d="M-28 128 L-27 146 Q9 136 45 146 L44 128 Q9 118 -28 128 Z" fill="#fff" stroke="#0004" strokeWidth={2} />
    </svg>
  );
}

export function HandThumb() {
  return (
    <svg className="hand-art" viewBox="-60 -60 120 300" aria-hidden="true">
      <path
        d="M-20 88 Q-30 60 -19 36 Q-13 14 -2 17 Q8 21 2 38 Q-3 54 6 72 Q10 92 -2 102 Z"
        fill={SKIN} stroke={LINE} strokeWidth={2.2} strokeLinejoin="round"
      />
      <path d="M-9 23 Q-4 19 0 24 Q1 30 -3 34 Q-10 32 -9 23 Z" fill="#fbe0cb" stroke={LINE} strokeWidth={1} />
    </svg>
  );
}
