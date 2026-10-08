import { fmtPct } from '../format';
import { tr } from '../i18n';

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
