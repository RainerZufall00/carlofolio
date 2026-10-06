// End-to-end scenarios over the real PriceStore + engine with a simulated market and clock:
// purchases in the past, weekends/holidays, plans older than the ETF, daily refresh,
// two months without opening the app, a split while offline, and no network.
import { describe, expect, it } from 'vitest';
import { dayFromISO, isoFromDay } from '../src/core/dates';
import { computeDepot, requiredSymbols } from '../src/core/engine';
import { PriceStore } from '../src/core/priceStore';
import type { PriceProvider } from '../src/core/provider';
import type { Depot, Plan, Series } from '../src/core/types';

const HOLIDAYS = new Set(['2022-12-26', '2023-12-25', '2023-12-26', '2024-12-25', '2024-12-26', '2025-12-25', '2025-12-26', '2026-01-01'].map(dayFromISO));
const isTradingDay = (d: number) => d % 7 !== 2 && d % 7 !== 3 && !HOLIDAYS.has(d); // day 0 was a Thursday

interface Listing {
  listed: string;
  p0: number;
  currency: string;
  split?: { day: string; factor: number };
}

/** Deterministic market. Like Yahoo, a split back-adjusts all earlier closes once it happened. */
class FakeMarket implements PriceProvider {
  readonly id = 'fake';
  now = 0;
  fail = false;
  requests: { symbol: string; from: string }[] = [];
  constructor(private readonly listings: Record<string, Listing>) {}

  setNow(iso: string, hour = 12) {
    this.now = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), hour);
  }
  get today() {
    return Math.floor(this.now / 86_400_000);
  }

  close(symbol: string, day: number): number {
    const l = this.listings[symbol];
    const t = day - dayFromISO(l.listed);
    let p = l.p0 * (1 + 0.0002 * t) * (1 + 0.03 * Math.sin(t / 9));
    if (l.split && this.today >= dayFromISO(l.split.day)) p /= l.split.factor; // post-split price and back-adjusted history
    return Math.round(p * 1e4) / 1e4;
  }

  async history(symbol: string, from: number): Promise<Series> {
    this.requests.push({ symbol, from: isoFromDay(from) });
    if (this.fail) throw new Error('offline');
    const l = this.listings[symbol];
    if (!l) throw new Error('not found');
    const days: number[] = [];
    for (let d = Math.max(from, dayFromISO(l.listed)); d <= this.today; d++) if (isTradingDay(d)) days.push(d);
    const closes = days.map((d) => this.close(symbol, d));
    return { symbol, currency: l.currency, days, closes, lastPrice: closes.at(-1) ?? null, from, fetchedAt: this.now };
  }

  async resolve() {
    return [];
  }
}

const LISTINGS: Record<string, Listing> = {
  'EUNL.DE': { listed: '2012-01-02', p0: 25, currency: 'EUR' },
  'CSPX.L': { listed: '2012-01-02', p0: 150, currency: 'USD' },
  'USDEUR=X': { listed: '2005-01-03', p0: 0.8, currency: 'EUR' },
  'NEW.DE': { listed: '2020-03-02', p0: 10, currency: 'EUR' },
  'SPLT.DE': { listed: '2015-01-02', p0: 200, currency: 'EUR', split: { day: '2026-09-01', factor: 4 } },
};

const plan = (p: Partial<Plan> & Pick<Plan, 'id' | 'ticker'>): Plan => ({
  isin: '',
  currency: LISTINGS[p.ticker].currency,
  name: p.id,
  amount: 50,
  type: 'recurring',
  start: '2020-01-01',
  day: 1,
  ...p,
});
const depot = (plans: Plan[]): Depot => ({ id: 'd', name: 'Test', children: [], plans, updatedAt: 0 });

function device(market: FakeMarket) {
  const disk = new Map<string, Series>();
  const store = new PriceStore(market, { load: async (s) => disk.get(s) ?? null, save: async (s) => void disk.set(s.symbol, s) }, () => market.now);
  return {
    store,
    /** What the app does when opened: load cache, refresh what is due, compute. */
    async open(d: Depot, force = false) {
      const errors = await store.refresh(requiredSymbols([d]), force);
      return { result: computeDepot(d, store.get, market.today), errors };
    },
  };
}

const days = (r: ReturnType<typeof computeDepot>, planId: string) => r.overall.txns.filter((t) => t.planId === planId).map((t) => isoFromDay(t.day));

describe('purchases in the past', () => {
  const market = new FakeMarket(LISTINGS);
  market.setNow('2026-10-06');
  const d = depot([
    plan({ id: 'monthly-since-2019', ticker: 'EUNL.DE', start: '2019-03-15', day: 1 }),
    plan({ id: 'once-saturday', ticker: 'EUNL.DE', type: 'one_time', start: '2022-10-15', amount: 1000 }),
    plan({ id: 'once-christmas', ticker: 'CSPX.L', type: 'one_time', start: '2023-12-24', amount: 500 }),
    plan({ id: 'day28-ended', ticker: 'CSPX.L', start: '2024-02-01', day: 28, end: '2024-06-30', amount: 25 }),
    plan({ id: 'starts-next-month', ticker: 'EUNL.DE', start: '2026-11-01' }),
    plan({ id: 'once-future', ticker: 'EUNL.DE', type: 'one_time', start: '2026-12-24' }),
  ]);

  it('books every monthly execution since 2019, on the next trading day', async () => {
    const { result } = await device(market).open(d);
    const m = days(result, 'monthly-since-2019');
    expect(m).toHaveLength(91); // Apr 2019 .. Oct 2026
    expect(m[0]).toBe('2019-04-01'); // Mar 15 start is after the 1st, so April is the first
    expect(m).toContain('2023-07-03'); // Jul 1 2023 was a Saturday
    expect(m.at(-1)).toBe('2026-10-01');
  });

  it('moves one-off purchases off weekends and holidays', async () => {
    const { result } = await device(market).open(d);
    expect(days(result, 'once-saturday')).toEqual(['2022-10-17']);
    expect(days(result, 'once-christmas')).toEqual(['2023-12-27']); // Sun, then 25th + 26th closed
  });

  it('handles day 28 and stops at the end date', async () => {
    const { result } = await device(market).open(d);
    expect(days(result, 'day28-ended')).toEqual(['2024-02-28', '2024-03-28', '2024-04-29', '2024-05-28', '2024-06-28']);
  });

  it('shows future plans without purchases, warnings or errors', async () => {
    const { result } = await device(market).open(d);
    expect(days(result, 'starts-next-month')).toEqual([]);
    expect(days(result, 'once-future')).toEqual([]);
    expect(result.missing).toEqual([]);
    expect(result.unpriced).toEqual([]);
  });

  it('adds up: invested = sum of bookings, value = shares x current EUR price', async () => {
    const { result, errors } = await device(market).open(d);
    expect(errors.size).toBe(0);
    expect(result.overall.invested).toBe(91 * 50 + 1000 + 500 + 5 * 25);
    const value = result.overall.assets.reduce((s, a) => s + a.shares * a.price, 0);
    expect(result.overall.value).toBeCloseTo(value, 8);
    const cspx = result.overall.assets.find((a) => a.ticker === 'CSPX.L')!;
    expect(cspx.price).toBeCloseTo(market.close('CSPX.L', market.today) * market.close('USDEUR=X', market.today), 8);
    // The chart ends at today's value.
    expect(result.overall.chart!.total.at(-1)).toBeCloseTo(result.overall.value, 6);
  });
});

describe('plan older than the ETF', () => {
  it('reports purchases before the listing instead of booking them at a wrong price', async () => {
    const market = new FakeMarket(LISTINGS);
    market.setNow('2026-10-06');
    const { result } = await device(market).open(depot([plan({ id: 'early', ticker: 'NEW.DE', start: '2019-01-01' })]));
    expect(result.unpriced).toEqual([{ plan: 'early', count: 14 }]); // Jan 2019 .. Feb 2020
    expect(days(result, 'early')[0]).toBe('2020-03-02'); // Mar 1 2020 was a Sunday
  });
});

describe('refreshing', () => {
  const d = depot([plan({ id: 'w', ticker: 'EUNL.DE' }), plan({ id: 's', ticker: 'CSPX.L' })]);

  it('fetches at most once per day; a manual refresh is throttled to every 10 minutes', async () => {
    const market = new FakeMarket(LISTINGS);
    const dev = device(market);
    market.setNow('2026-10-06', 8);
    await dev.open(d);
    expect(market.requests).toHaveLength(3); // EUNL, CSPX, USD/EUR
    market.setNow('2026-10-06', 20);
    await dev.open(d);
    expect(market.requests).toHaveLength(3); // same day: cache only
    await dev.open(d, true);
    expect(market.requests).toHaveLength(6); // manual refresh, 12 h after the last fetch
    market.now += 5 * 60_000;
    await dev.open(d, true);
    expect(market.requests).toHaveLength(6); // 5 min later: throttled
    market.setNow('2026-10-07', 7);
    await dev.open(d);
    expect(market.requests).toHaveLength(9); // next day
    expect(market.requests.slice(6).every((r) => r.from === '2026-09-29')).toBe(true); // tail only: last bar - 7 days
  });

  it('after two months closed: one request per symbol catches up every missed purchase', async () => {
    const market = new FakeMarket(LISTINGS);
    const dev = device(market);
    market.setNow('2026-08-06');
    const before = (await dev.open(d)).result;
    expect(days(before, 'w').at(-1)).toBe('2026-08-03');

    market.setNow('2026-10-06');
    market.requests = [];
    const after = (await dev.open(d)).result;
    expect(market.requests.map((r) => r.from)).toEqual(['2026-07-30', '2026-07-30', '2026-07-30']);
    expect(days(after, 'w').slice(-3)).toEqual(['2026-08-03', '2026-09-01', '2026-10-01']);

    // Identical to a device that never had a cache.
    const fresh = (await device(market).open(d)).result;
    expect(after.overall.txns).toEqual(fresh.overall.txns);
    expect(after.overall.value).toBeCloseTo(fresh.overall.value, 8);
    expect(after.overall.chart!.days).toEqual(fresh.overall.chart!.days);
  });

  it('notices a split that happened while offline and reloads the history', async () => {
    const market = new FakeMarket(LISTINGS);
    const dev = device(market);
    const sd = depot([plan({ id: 'x', ticker: 'SPLT.DE', start: '2024-01-01', amount: 100 })]);
    market.setNow('2026-08-06');
    const before = (await dev.open(sd)).result;

    market.setNow('2026-10-06'); // 1:4 split on 2026-09-01
    market.requests = [];
    const after = (await dev.open(sd)).result;
    expect(market.requests.map((r) => r.from)).toEqual(['2026-07-30', '2024-01-01']); // tail, mismatch -> full
    const fresh = (await device(market).open(sd)).result;
    expect(after.overall.value).toBeCloseTo(fresh.overall.value, 8);
    // 4x the shares at a quarter of the price: the holding's value didn't jump.
    const sharesBefore = before.overall.assets[0].shares;
    const sharesAfterSamePurchases = after.overall.txns.filter((t) => t.day <= dayFromISO('2026-08-06')).reduce((s, t) => s + t.shares, 0);
    expect(sharesAfterSamePurchases).toBeCloseTo(sharesBefore * 4, 4); // closes are rounded to 4 places
  });

  it('without network: shows the cached state, or names the plans it has no prices for', async () => {
    const market = new FakeMarket(LISTINGS);
    const dev = device(market);
    market.setNow('2026-08-06');
    const before = (await dev.open(d)).result;

    market.setNow('2026-10-06');
    market.fail = true;
    const { result, errors } = await dev.open(d);
    expect([...errors.keys()].sort()).toEqual(['CSPX.L', 'EUNL.DE', 'USDEUR=X']);
    expect(result.overall.invested).toBe(before.overall.invested); // purchases since then appear once online
    expect(result.missing).toEqual([]);
    expect(result.asOf).toBe(before.asOf); // the UI shows "Stand" of the old fetch

    const { result: empty } = await device(market).open(d);
    expect(empty.missing).toEqual(['w', 's']);
    expect(empty.overall.value).toBe(0);
  });
});
