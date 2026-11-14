// Single-series area chart in plain SVG (no chart library): value over time from a zero
// baseline, hairline grid, crosshair + readout on touch/hover. Points are thinned to the
// pixel width, so a 10-year daily series renders as ~350 points.

import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { fmtDay, fmtEur, fmtEur0, fmtMonth } from '../format';

interface Props {
  days: ArrayLike<number>;
  values: ArrayLike<number>;
  label: string;
}

const PAD = { top: 12, right: 8, bottom: 22, left: 56 };

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

export function Chart({ days, values, label }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const height = width >= 640 ? 320 : 220; // taller on tablets

  useLayoutEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => {
    const n = days.length;
    const plotW = Math.max(width - PAD.left - PAD.right, 1);
    const plotH = height - PAD.top - PAD.bottom;
    if (!n || !width) return null;
    // Thin to at most ~1 point per pixel; always keep the last point.
    const step = Math.max(1, Math.ceil(n / plotW));
    const idx: number[] = [];
    for (let i = 0; i < n; i += step) idx.push(i);
    if (idx[idx.length - 1] !== n - 1) idx.push(n - 1);
    let max = 0;
    for (const i of idx) if (values[i] > max) max = values[i];
    const yMax = niceMax(max);
    const d0 = days[0];
    const span = Math.max(days[n - 1] - d0, 1);
    const x = (i: number) => PAD.left + ((days[i] - d0) / span) * plotW;
    const y = (v: number) => PAD.top + plotH - (v / yMax) * plotH;
    let line = '';
    for (const i of idx) line += `${line ? 'L' : 'M'}${x(i).toFixed(1)},${y(values[i]).toFixed(1)}`;
    const base = (PAD.top + plotH).toFixed(1);
    const area = `${line}L${x(n - 1).toFixed(1)},${base}L${x(0).toFixed(1)},${base}Z`;
    const ticks = [0, yMax / 2, yMax].map((v) => ({ v, y: y(v) }));
    const xLabels = n > 1 ? [0, n - 1].map((i) => ({ i, x: x(i) })) : [];
    return { idx, x, y, line, area, ticks, xLabels, plotW, plotH };
  }, [days, values, width, height]);

  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    if (!geo) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    // Nearest drawn point to the pointer's X (binary search over the thinned indices).
    let lo = 0;
    let hi = geo.idx.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (geo.x(geo.idx[mid]) < px) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0 && px - geo.x(geo.idx[lo - 1]) < geo.x(geo.idx[lo]) - px) lo--;
    setHover(geo.idx[lo]);
  };

  const n = days.length;
  const last = n ? values[n - 1] : 0;
  const drawKey = `${label}|${n ? days[0] : 0}|${n}`;
  return (
    <div
      ref={box}
      className="chart"
      style={{ height }}
      onPointerDown={onPointer}
      onPointerMove={onPointer}
      onPointerLeave={() => setHover(null)}
      onPointerCancel={() => setHover(null)}
      role="img"
      aria-label={n ? `${label}: ${fmtEur(last)} am ${fmtDay(days[n - 1])}` : `${label}: keine Daten`}
    >
      {geo && (
        <svg width={width} height={height}>
          {geo.ticks.map((t) => (
            <g key={t.v}>
              <line className="chart-grid" x1={PAD.left} x2={PAD.left + geo.plotW} y1={t.y} y2={t.y} />
              <text className="chart-axis" x={PAD.left - 6} y={t.y + 4} textAnchor="end">
                {fmtEur0(t.v)}
              </text>
            </g>
          ))}
          {geo.xLabels.map((l, k) => (
            <text key={l.i} className="chart-axis" x={l.x} y={height - 6} textAnchor={k ? 'end' : 'start'}>
              {fmtMonth(days[l.i])}
            </text>
          ))}
          {/* Keyed by the data, not the size: a new range or series draws in, a resize doesn't. */}
          <path key={`a${drawKey}`} className="chart-area" d={geo.area} />
          <path key={`l${drawKey}`} className="chart-line" d={geo.line} pathLength={1} />
          {hover != null && (
            <g>
              <line className="chart-cross" x1={geo.x(hover)} x2={geo.x(hover)} y1={PAD.top} y2={PAD.top + geo.plotH} />
              <circle className="chart-dot" cx={geo.x(hover)} cy={geo.y(values[hover])} r={5} />
            </g>
          )}
        </svg>
      )}
      {geo && hover != null && (
        <div
          className="chart-tip"
          style={{ left: Math.min(Math.max(geo.x(hover), 70), width - 70), top: 0 }}
        >
          <div className="chart-tip-date">{fmtDay(days[hover])}</div>
          <div className="chart-tip-value">{fmtEur(values[hover])}</div>
        </div>
      )}
      {!n && <div className="chart-empty">Noch keine Kursdaten</div>}
    </div>
  );
}
