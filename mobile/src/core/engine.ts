// Portfolio math. Pure functions over plans and cached price series: no I/O, no clock
// (callers pass `today`), so everything here is deterministic and unit-testable.
// Ported from backend/engine.py + backend/main.py (_calc_portfolio); see tests/parity.

import { dayFromISO, dayFromYMD, lowerBound } from './dates';
import type { AssetStat, ChartData, Depot, DepotResult, Plan, PortfolioResult, Series, Txn } from './types';

export type SeriesLookup = (symbol: string) => Series | undefined;

/** Currency of the depot's values; absent = EUR (depots from before the currency choice). */
export const baseOf = (depot: Pick<Depot, 'currency'>) => depot.currency || 'EUR';

/**
 * How to convert a price in `currency` into `base`: Yahoo FX symbol (null = same currency)
 * times `factor`. GBp (pence) is GBP with factor 0.01.
 */
export function fxFor(currency: string, base = 'EUR'): { symbol: string | null; factor: number } | null {
  const pence = currency === 'GBp';
  const cur = pence ? 'GBP' : (currency || base).toUpperCase();
  const factor = pence ? 0.01 : 1;
  if (cur === base) return pence ? { symbol: null, factor } : null;
  return { symbol: `${cur}${base}=X`, factor };
}

// Used only when no FX quote could be loaded at all (same values as the old backend; EUR base only).
const FALLBACK_RATES: Record<string, number> = { USD: 0.92, GBP: 1.18, CHF: 1.03 };

/** Symbols a depot needs, with the earliest day each must cover. */
export function requiredSymbols(depots: Iterable<Depot>): Map<string, number> {
  const need = new Map<string, number>();
  const want = (symbol: string, from: number) => {
    const cur = need.get(symbol);
    if (cur === undefined || from < cur) need.set(symbol, from);
  };
  for (const depot of depots) {
    const base = baseOf(depot);
    for (const plan of depot.plans) {
      const from = dayFromISO(plan.start);
      want(plan.ticker, from);
      const fx = fxFor(plan.currency, base);
      if (fx?.symbol) want(fx.symbol, from);
    }
  }
  return need;
}

/**
 * Per-computation memo shared by the overall view and every child view of a depot,
 * so FX conversion of each price series happens once.
 */
class PriceContext {
  private baseCache = new Map<string, { days: number[]; closes: Float64Array } | null>();
  private rateCache = new Map<string, number>();
  readonly used = new Set<Series>();

  constructor(
    readonly lookup: SeriesLookup,
    readonly base: string,
  ) {}

  series(symbol: string): Series | undefined {
    const s = this.lookup(symbol);
    if (s) this.used.add(s);
    return s;
  }

  /** Current currency->base rate. */
  rate(currency: string): number {
    const fx = fxFor(currency, this.base);
    if (!fx) return 1;
    if (!fx.symbol) return fx.factor;
    let r = this.rateCache.get(currency);
    if (r === undefined) {
      const s = this.series(fx.symbol);
      const last = s?.lastPrice ?? (s && s.closes.length ? s.closes[s.closes.length - 1] : null);
      const fallback = this.base === 'EUR' ? FALLBACK_RATES[currency === 'GBp' ? 'GBP' : currency] : undefined;
      r = (last ?? fallback ?? 1) * fx.factor;
      this.rateCache.set(currency, r);
    }
    return r;
  }

  /** Rate on the first FX trading day >= day (what a purchase on that day paid). */
  rateOnOrAfter(currency: string, day: number): number {
    const fx = fxFor(currency, this.base);
    if (!fx) return 1;
    if (!fx.symbol) return fx.factor;
    const s = this.series(fx.symbol);
    if (s && s.days.length) {
      const i = lowerBound(s.days, day);
      if (i < s.days.length) return s.closes[i] * fx.factor;
    }
    return this.rate(currency);
  }

  /**
   * Daily closes of `ticker` in the base currency: each close times the last FX close on or
   * before that day (back-filled before the first FX quote, current rate without FX series).
   */
  inBase(ticker: string, currency: string): { days: number[]; closes: Float64Array } | null {
    const key = `${ticker}\u0000${currency}`;
    if (this.baseCache.has(key)) return this.baseCache.get(key)!;
    const s = this.series(ticker);
    let out: { days: number[]; closes: Float64Array } | null = null;
    if (s && s.days.length) {
      const closes = Float64Array.from(s.closes);
      const fx = fxFor(currency, this.base);
      if (fx) {
        const f = fx.symbol ? this.series(fx.symbol) : undefined;
        if (f && f.days.length) {
          let j = 0;
          for (let i = 0; i < closes.length; i++) {
            while (j + 1 < f.days.length && f.days[j + 1] <= s.days[i]) j++;
            closes[i] *= f.closes[j] * fx.factor; // j stays 0 before the first FX day = back-fill
          }
        } else {
          const r = this.rate(currency);
          for (let i = 0; i < closes.length; i++) closes[i] *= r;
        }
      }
      out = { days: s.days, closes };
    }
    this.baseCache.set(key, out);
    return out;
  }
}

/**
 * No close within this many days after a scheduled purchase means Yahoo has no data for that
 * time (the listing is younger than the plan, or a hole in the history). Such a purchase can't
 * be priced and is reported instead of being booked at a far-off price.
 */
const MAX_PRICE_GAP_DAYS = 7;

export interface PlanTxns {
  txns: Txn[];
  /** Scheduled purchases without a price near their date (not booked). */
  unpriced: number;
}

/** All executions of one plan up to `today`, priced in `base`. Null if no prices are available. */
export const buildTransactionsFor = (plan: Plan, lookup: SeriesLookup, today: number, base = 'EUR') =>
  buildTransactions(plan, new PriceContext(lookup, base), today);

function buildTransactions(plan: Plan, ctx: PriceContext, today: number): PlanTxns | null {
  const s = ctx.series(plan.ticker);
  if (!s || !s.days.length) return null;
  const { days, closes } = s;
  const txns: Txn[] = [];
  let unpriced = 0;
  // Book the purchase scheduled for `target` at trading day i (the first one >= target).
  // i past the end = no close yet (weekend, today before the close): pending, not an error.
  const book = (i: number, target: number): boolean => {
    if (days[i] - target > MAX_PRICE_GAP_DAYS) {
      unpriced++;
      return false;
    }
    const price = closes[i] * ctx.rateOnOrAfter(plan.currency, days[i]);
    txns.push({ planId: plan.id, ticker: plan.ticker, day: days[i], amount: plan.amount, shares: plan.amount / price, price });
    return true;
  };

  const start = dayFromISO(plan.start);
  if (plan.type === 'one_time') {
    const i = lowerBound(days, start);
    if (i < days.length && start <= today) book(i, start);
    return { txns, unpriced };
  }

  const buyDay = Math.min(Math.max(plan.day ?? 1, 1), 28);
  const last = Math.min(today, plan.end ? dayFromISO(plan.end) : Infinity);
  let y = +plan.start.slice(0, 4);
  let m = +plan.start.slice(5, 7);
  let target = dayFromYMD(y, m, buyDay);
  if (target < start) target = dayFromYMD(y, ++m, buyDay); // Date.UTC rolls month 13 over
  let i = 0;
  let lastDay = -1;
  while (target <= last) {
    i = lowerBound(days, target, i); // targets ascend, so the search never restarts
    if (i >= days.length) break;
    if (days[i] === lastDay) unpriced++; // two months fell onto the same trading day: a hole in the data
    else if (book(i, target)) lastDay = days[i];
    target = dayFromYMD(y, ++m, buyDay);
  }
  return { txns, unpriced };
}

function computePortfolio(
  plans: Plan[],
  txnsByPlan: Map<string, Txn[]>,
  ctx: PriceContext,
  meta: { childId: string | null; title: string },
  withChart: boolean,
): PortfolioResult {
  const planById = new Map(plans.map((p) => [p.id, p]));
  const txns: Txn[] = [];
  for (const p of plans) {
    const t = txnsByPlan.get(p.id);
    if (t) for (const x of t) txns.push(x);
  }
  txns.sort((a, b) => a.day - b.day);

  // Group by ticker; the asset takes the name of the plan with the earliest purchase.
  const groups = new Map<string, { txns: Txn[]; plan: Plan }>();
  for (const t of txns) {
    let g = groups.get(t.ticker);
    if (!g) groups.set(t.ticker, (g = { txns: [], plan: planById.get(t.planId)! }));
    g.txns.push(t);
  }

  let invested = 0;
  let value = 0;
  const assets: AssetStat[] = [];
  for (const [ticker, g] of groups) {
    let inv = 0;
    let shares = 0;
    for (const t of g.txns) {
      inv += t.amount;
      shares += t.shares;
    }
    const last = ctx.series(ticker)?.lastPrice;
    const price = last != null ? last * ctx.rate(g.plan.currency) : g.txns[g.txns.length - 1].price;
    const val = shares * price;
    assets.push({
      ticker,
      name: g.plan.name || ticker,
      invested: inv,
      value: val,
      shares,
      price,
      returnAbs: val - inv,
      returnPct: inv > 0 ? ((val - inv) / inv) * 100 : 0,
    });
    invested += inv;
    value += val;
  }
  assets.sort((a, b) => b.value - a.value);

  return {
    ...meta,
    invested,
    value,
    returnAbs: value - invested,
    returnPct: invested > 0 ? ((value - invested) / invested) * 100 : 0,
    assets,
    txns,
    chart: withChart && txns.length ? buildChart(groups, txns[0].day, ctx) : null,
  };
}

/** Daily value per ticker and in total, from the first purchase on. O(days × tickers + txns). */
function buildChart(groups: Map<string, { txns: Txn[]; plan: Plan }>, firstDay: number, ctx: PriceContext): ChartData {
  const series: { ticker: string; txns: Txn[]; days: number[]; closes: Float64Array; start: number }[] = [];
  for (const [ticker, g] of groups) {
    const conv = ctx.inBase(ticker, g.plan.currency);
    if (conv) series.push({ ticker, txns: g.txns, days: conv.days, closes: conv.closes, start: lowerBound(conv.days, firstDay) });
  }

  // Union of trading days >= firstDay across tickers.
  let days: number[];
  if (series.length === 1) {
    days = series[0].days.slice(series[0].start);
  } else {
    let n = 0;
    for (const s of series) n += s.days.length - s.start;
    const all = new Int32Array(n);
    let k = 0;
    for (const s of series) for (let i = s.start; i < s.days.length; i++) all[k++] = s.days[i];
    all.sort();
    days = [];
    for (let i = 0; i < all.length; i++) if (i === 0 || all[i] !== all[i - 1]) days.push(all[i]);
  }

  const total = new Float64Array(days.length);
  const byTicker = new Map<string, Float64Array>();
  for (const s of series) {
    const vals = new Float64Array(days.length);
    let p = s.start;
    let q = 0;
    let shares = 0;
    let price = 0;
    for (let i = 0; i < days.length; i++) {
      const d = days[i];
      while (q < s.txns.length && s.txns[q].day <= d) shares += s.txns[q++].shares;
      while (p < s.days.length && s.days[p] <= d) price = s.closes[p++];
      vals[i] = shares * price;
      total[i] += vals[i];
    }
    byTicker.set(s.ticker, vals);
  }
  return { days, total, byTicker };
}

/** Full result for one depot: overall view plus one view per child. */
export function computeDepot(depot: Depot, lookup: SeriesLookup, today: number, withChart = true): DepotResult {
  const ctx = new PriceContext(lookup, baseOf(depot));
  const txnsByPlan = new Map<string, Txn[]>();
  const missing: string[] = [];
  const unpriced: { plan: string; count: number }[] = [];
  for (const plan of depot.plans) {
    const t = buildTransactions(plan, ctx, today);
    if (!t) missing.push(plan.name || plan.isin);
    else {
      txnsByPlan.set(plan.id, t.txns);
      if (t.unpriced) unpriced.push({ plan: plan.name || plan.isin, count: t.unpriced });
    }
  }
  const overall = computePortfolio(depot.plans, txnsByPlan, ctx, { childId: null, title: depot.name }, withChart);
  const children = depot.children.map((c) =>
    computePortfolio(
      depot.plans.filter((p) => p.childId === c.id),
      txnsByPlan,
      ctx,
      { childId: c.id, title: c.name },
      withChart,
    ),
  );
  let asOf = Infinity;
  for (const s of ctx.used) asOf = Math.min(asOf, s.fetchedAt);
  return { overall, children, asOf: asOf === Infinity ? 0 : asOf, missing, unpriced };
}

