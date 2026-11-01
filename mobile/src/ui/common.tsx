import type { Depot } from '../core/types';
import { fmtPct } from '../format';
import { tr } from '../i18n';

/** "Mia", "Mia & Ben", "Mia, Ben & Lea" */
function joinNames(names: string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}` : names[0];
}

/** The grandchild is who the depot is for: their name on top, the grandparents below it. */
export function depotNames(depot: Depot): { title: string; subtitle: string } {
  const grandparents = depot.name.trim();
  const kids = depot.children.map((c) => c.name.trim()).filter(Boolean);
  return kids.length ? { title: joinNames(kids), subtitle: grandparents } : { title: grandparents, subtitle: '' };
}

/** Gain/loss with an arrow, so it never relies on color alone. */
export function Delta({ abs, pct, fmt, compact }: { abs: number; pct: number; fmt: (v: number) => string; compact?: boolean }) {
  const up = abs >= 0;
  return (
    <span className={up ? 'pos' : 'neg'} aria-label={`${up ? tr('Gewinn', 'Gain') : tr('Verlust', 'Loss')} ${fmt(abs)}, ${fmtPct(pct)}`}>
      {up ? '▲' : '▼'} {compact ? fmtPct(pct) : `${fmt(abs)} (${fmtPct(pct)})`}
    </span>
  );
}

/** Grouped-list section title (small caps above the group, like iOS Settings). */
export function Section({ title }: { title: string }) {
  return <h3 className="section-title">{title}</h3>;
}
