import { card } from "@boardgames/logic";

const SUIT: Record<string, { sym: string; color: string; name: string }> = {
  o: { sym: "🪙", color: "#b8860b", name: "oros" },
  c: { sym: "🍷", color: "#c0392b", name: "copas" },
  e: { sym: "🗡️", color: "#1f5fbf", name: "espadas" },
  b: { sym: "🪵", color: "#2e7d32", name: "bastos" },
};

const RANK: Record<number, string> = { 1: "1", 10: "10", 11: "11", 12: "12" };

export function cardLabel(id: string): string {
  const c = card(id);
  if (c.joker) return "comodín";
  return `${c.rank} de ${SUIT[c.suit]!.name}`;
}

export function Card({ id, selected, hint, onClick, small, spot, away, held, shift }: { id: string; selected?: boolean; hint?: string; onClick?: () => void; small?: boolean; /** Marca para ubicarla en las animaciones. */ spot?: string; /** Deja el hueco vacío. */ away?: boolean; /** La están arrastrando. */ held?: boolean; /** Corrida de su lugar, en píxeles. */ shift?: { x: number; y: number } }) {
  const c = card(id);
  const cls = "card" + (selected ? " sel" : "") + (small ? " small" : "") + (onClick ? " tap" : "") + (away ? " away" : "") + (held ? " held" : "");
  const translate = shift && `${shift.x}px ${shift.y}px`;
  if (c.joker) {
    return (
      <button type="button" data-spot={spot} className={cls + " joker"} style={{ translate }} onClick={onClick} disabled={!onClick} aria-label="comodín" aria-pressed={selected}>
        <span className="rank">J</span>
        <svg className="jester" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9 L7 15 L12 6 L17 15 L21 9 L19 19 H5 Z" fill="currentColor" />
          <circle cx="3" cy="8" r="1.8" fill="currentColor" />
          <circle cx="12" cy="5" r="1.8" fill="currentColor" />
          <circle cx="21" cy="8" r="1.8" fill="currentColor" />
        </svg>
        {hint && <span className="hint">{hint}</span>}
      </button>
    );
  }
  const s = SUIT[c.suit]!;
  return (
    <button type="button" data-spot={spot} className={cls} style={{ color: s.color, translate }} onClick={onClick} disabled={!onClick} aria-label={cardLabel(id)} aria-pressed={selected}>
      <span className="rank">{RANK[c.rank] ?? c.rank}</span>
      <span className="sym">{s.sym}</span>
      {hint && <span className="hint">{hint}</span>}
    </button>
  );
}

export function CardBack({ label }: { label?: string }) {
  return (
    <div className="card back" aria-hidden>
      {label && <span className="count">{label}</span>}
    </div>
  );
}
