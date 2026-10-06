// The TypeScript engine must reproduce the legacy Python backend on the same Yahoo data.
// Fixtures and expected values come from tests/parity/gen_golden.py.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dayFromISO, isoFromDay } from '../src/core/dates';
import { computeDepot } from '../src/core/engine';
import type { Depot, PortfolioResult, Series } from '../src/core/types';
import { parseChart } from '../src/core/yahoo';

const load = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8'));
const yahoo: Record<string, any> = load('yahoo.json');
const golden = load('golden.json');

const series = new Map<string, Series>(
  Object.entries(yahoo).map(([sym, chart]) => [sym, parseChart(chart, sym, dayFromISO('2021-01-01'), 1)]),
);

const depot: Depot = {
  id: 'd1',
  name: 'Oma & Opa',
  updatedAt: 0,
  children: [
    { id: 'A', name: 'Kind A' },
    { id: 'B', name: 'Kind B' },
  ],
  plans: golden.investments.map((i: any) => ({
    id: i.key,
    isin: i.isin,
    ticker: i.ticker,
    currency: i.currency,
    name: i.key,
    amount: i.amount,
    type: i.type,
    start: i.start,
    ...(i.type === 'recurring' ? { day: i.day } : {}),
    ...(i.child ? { childId: i.child } : {}),
  })),
};

const result = computeDepot(depot, (s) => series.get(s), dayFromISO('2026-10-06'));

// Python rounds displayed values to cents (shares to 4 places).
const cents = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(0.0051 + Math.abs(b) * 1e-12);

function comparePortfolio(mine: PortfolioResult, py: any) {
  cents(mine.invested, py.total_invested);
  cents(mine.value, py.current_value);
  cents(mine.returnAbs, py.returns_abs);
  cents(mine.returnPct, py.returns_pct);

  expect(mine.assets.map((a) => a.ticker).sort()).toEqual(py.assets.map((a: any) => a.etf_ticker).sort());
  for (const pa of py.assets) {
    const a = mine.assets.find((x) => x.ticker === pa.etf_ticker)!;
    expect(a.name).toBe(pa.etf_name);
    cents(a.invested, pa.total_invested);
    cents(a.value, pa.current_value);
    cents(a.price, pa.current_price);
    cents(a.returnAbs, pa.returns_abs);
    cents(a.returnPct, pa.returns_pct);
    expect(Math.abs(a.shares - pa.total_shares)).toBeLessThanOrEqual(0.00005);
  }

  // The old chart has one point per distinct bar timestamp, so a day can appear twice
  // (07:00 XETRA and 08:00 London bars). The last point of a day is the complete end-of-day state.
  const pyByDay = new Map<string, any>();
  for (const p of py.chart) pyByDay.set(p[0], p);
  const chart = mine.chart!;
  expect(chart.days.map(isoFromDay)).toEqual([...pyByDay.keys()]);
  // Day 0 is a known legacy bug: Python fetched FX from the first purchase's *timestamp*, which
  // drops that day's FX bar (stamped 00:00) and back-fills the next day's rate. On the purchase
  // day the value must simply equal the amount paid, which is what the new engine shows.
  const firstDayPaid = mine.txns.filter((t) => t.day === chart.days[0]).reduce((s, t) => s + t.amount, 0);
  expect(chart.total[0]).toBeCloseTo(firstDayPaid, 9);
  chart.days.forEach((d, i) => {
    if (i === 0) return;
    const [, total, perTicker] = pyByDay.get(isoFromDay(d));
    cents(chart.total[i], total);
    for (const [t, v] of Object.entries(perTicker)) cents(chart.byTicker.get(t)![i], v as number);
  });
}

describe('parity with the legacy Python engine', () => {
  it('produces the same transactions for every plan', () => {
    for (const [key, rows] of Object.entries<any[]>(golden.transactions)) {
      const mine = result.overall.txns.filter((t) => t.planId === key);
      expect(mine.map((t) => [isoFromDay(t.day), t.ticker, t.amount])).toEqual(rows.map((r) => [r[0], r[1], r[2]]));
      mine.forEach((t, i) => {
        expect(t.shares).toBeCloseTo(rows[i][3], 10);
        expect(t.price).toBeCloseTo(rows[i][4], 8);
      });
    }
  });

  it('matches the overall portfolio', () => comparePortfolio(result.overall, golden.overall));

  it('matches every child portfolio', () => {
    expect(result.children.map((c) => c.title)).toEqual(golden.children.map((c: any) => c.child_name));
    result.children.forEach((c, i) => comparePortfolio(c, golden.children[i]));
  });

  it('reports no missing or unpriced purchases', () => {
    expect(result.missing).toEqual([]);
    expect(result.unpriced).toEqual([]);
  });
});
