import { ChevronLeft } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { fmtPct } from '../format';
import { useNav } from '../state';
import { haptic } from './motion';

export function Header({ title, subtitle, back = true, actions }: { title: string; subtitle?: ReactNode; back?: boolean; actions?: ReactNode }) {
  const nav = useNav();
  return (
    <header className="header">
      {back && nav.depth > 1 && (
        <button className="icon-btn" onClick={nav.back} aria-label="Zurück">
          <ChevronLeft size={26} strokeWidth={2.25} />
        </button>
      )}
      <div className="header-text">
        <h1>{title}</h1>
        {subtitle && <div className="header-sub">{subtitle}</div>}
      </div>
      {actions && <div className="header-actions">{actions}</div>}
    </header>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange(v: T): void; label: string }) {
  // The highlight is one element that slides to the active option.
  const box = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);
  const i = options.findIndex((o) => o.value === value);
  useLayoutEffect(() => {
    const measure = () => {
      const el = box.current?.children[i + 1] as HTMLElement | undefined;
      setThumb(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, [i, options.length]);
  return (
    <div ref={box} className="segmented" role="tablist" aria-label={label}>
      <span className="seg-thumb" aria-hidden style={thumb ? { width: thumb.w, transform: `translateX(${thumb.x}px)` } : { opacity: 0 }} />
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          className={o.value === value ? 'active' : ''}
          onClick={() => {
            if (o.value !== value) haptic.tap();
            onChange(o.value);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

/** Gain/loss with an arrow, so it never relies on color alone. */
export function Delta({ abs, pct, fmt, compact }: { abs: number; pct: number; fmt: (v: number) => string; compact?: boolean }) {
  const up = abs >= 0;
  return (
    <span className={up ? 'pos' : 'neg'} aria-label={`${up ? 'Gewinn' : 'Verlust'} ${fmt(abs)}, ${fmtPct(pct)}`}>
      {up ? '▲' : '▼'} {compact ? fmtPct(pct) : `${fmt(abs)} (${fmtPct(pct)})`}
    </span>
  );
}
