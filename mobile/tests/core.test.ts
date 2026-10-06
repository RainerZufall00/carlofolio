import { describe, expect, it } from 'vitest';
import { decodeDepot, depotLink, encodeDepot, CodecError } from '../src/core/codec';
import { dayFromISO, dayInTimezone, isoFromDay } from '../src/core/dates';
import { buildTransactionsFor, computeDepot, requiredSymbols } from '../src/core/engine';
import { PriceStore } from '../src/core/priceStore';
import type { PriceProvider } from '../src/core/provider';
import type { Depot, Plan, Series } from '../src/core/types';
import { parseChart, rankQuotes, YahooProvider } from '../src/core/yahoo';

const depot: Depot = {
  id: 'k3j9x0aa21',
  name: 'Oma & Opa Müller',
  updatedAt: 1_759_750_000_000,
  children: [
    { id: 'c1', name: 'Carlo' },
    { id: 'c2', name: 'Lina' },
  ],
  plans: [
    { id: 'p1', isin: 'IE00B4L5Y983', ticker: 'EUNL.DE', currency: 'EUR', name: 'iShares Core MSCI World UCITS ETF USD (Acc)', amount: 50, type: 'recurring', start: '2023-01-01', day: 1, childId: 'c1' },
    { id: 'p2', isin: 'IE00B5BMR087', ticker: 'CSPX.L', currency: 'USD', name: 'iShares Core S&P 500', amount: 25.5, type: 'recurring', start: '2023-02-10', day: 15, end: '2025-12-31', childId: 'c2' },
    { id: 'p3', isin: 'IE00B810Q511', ticker: 'VUKE.L', currency: 'GBp', name: 'Vanguard FTSE 100', amount: 1000, type: 'one_time', start: '2024-05-04' },
  ],
};

describe('codec', () => {
  it('round-trips a depot through a compact link', async () => {
    const link = await depotLink(depot);
    expect(link.startsWith('carlofolio://import?d=z1.')).toBe(true);
    expect(link.length).toBeLessThan(400); // fits a small, easily scanned QR code
    const back = await decodeDepot(link);
    expect(back).toEqual({ ...depot, updatedAt: Math.floor(depot.updatedAt / 1000) * 1000 });
  });

  it('accepts a bare payload and text around a link', async () => {
    const code = await encodeDepot(depot);
    expect((await decodeDepot(code)).id).toBe(depot.id);
    expect((await decodeDepot(`Hier dein Depot: carlofolio://import?d=${code} lg`)).id).toBe(depot.id);
  });

  it('rejects garbage and tampered payloads with a readable error', async () => {
    await expect(decodeDepot('https://example.com')).rejects.toBeInstanceOf(CodecError);
    await expect(decodeDepot('z1.AAAA')).rejects.toBeInstanceOf(CodecError);
    const evil = 'j1.' + Buffer.from(JSON.stringify([1, 'x', 'n', 1, [], [['p', 'i', 'BAD TICKER!', 'EUR', 'n', 1, 0, 19000, 1, 0, -1]]])).toString('base64url');
    await expect(decodeDepot(evil)).rejects.toThrow(/Ticker/);
    const future = 'j1.' + Buffer.from(JSON.stringify([2])).toString('base64url');
    await expect(decodeDepot(future)).rejects.toThrow(/neueren App-Version/);
  });
});

describe('dates', () => {
  it('maps Yahoo bar timestamps to the exchange-local day', () => {
    // FX bar for 2024-07-05 is stamped 23:00 UTC the day before (00:00 London summer time).
    expect(isoFromDay(dayInTimezone(Date.UTC(2024, 6, 4, 23) / 1000, 'Europe/London'))).toBe('2024-07-05');
    expect(isoFromDay(dayInTimezone(Date.UTC(2024, 6, 5, 7) / 1000, 'Europe/Berlin'))).toBe('2024-07-05');
    expect(isoFromDay(dayInTimezone(Date.UTC(2024, 6, 5, 13, 30) / 1000, 'America/New_York'))).toBe('2024-07-05');
  });
});

/** Every weekday from..to at a constant price. */
function flatSeries(symbol: string, from: string, to: string, price: number, currency = 'EUR'): Series {
  const days: number[] = [];
  for (let d = dayFromISO(from); d <= dayFromISO(to); d++) if (d % 7 !== 2 && d % 7 !== 3) days.push(d); // day 0 (1970-01-01) was a Thursday
  return { symbol, currency, days, closes: days.map(() => price), lastPrice: price, from: days[0], fetchedAt: 1 };
}

describe('engine', () => {
  const plan = (p: Partial<Plan>): Plan => ({ id: 'p', isin: '', ticker: 'X', currency: 'EUR', name: 'X', amount: 100, type: 'recurring', start: '2023-11-01', day: 1, ...p });
  const series = new Map([['X', flatSeries('X', '2023-10-01', '2024-04-30', 10)]]);
  const lookup = (s: string) => series.get(s);

  it('rolls over the year, moves weekends to the next trading day and honours the end date', () => {
    const t = buildTransactionsFor(plan({ end: '2024-02-15' }), lookup, dayFromISO('2024-12-31'))!;
    // 2023-12-01 Fri, 2024-01-01 Mon, 2024-02-01 Thu; Nov 1 2023 Wed
    expect(t.map((x) => isoFromDay(x.day))).toEqual(['2023-11-01', '2023-12-01', '2024-01-01', '2024-02-01']);
  });

  it('skips the start month when its execution day has passed', () => {
    const t = buildTransactionsFor(plan({ start: '2023-11-20', day: 18 }), lookup, dayFromISO('2024-01-31'))!;
    expect(t.map((x) => isoFromDay(x.day))).toEqual(['2023-12-18', '2024-01-18']);
  });

  it('does not book executions after today', () => {
    const t = buildTransactionsFor(plan({}), lookup, dayFromISO('2023-12-31'))!;
    expect(t).toHaveLength(2);
  });

  it('lists the symbols a depot needs, including FX, from the earliest start', () => {
    const need = requiredSymbols([depot]);
    expect([...need.keys()].sort()).toEqual(['CSPX.L', 'EUNL.DE', 'GBPEUR=X', 'USDEUR=X', 'VUKE.L']);
    expect(isoFromDay(need.get('USDEUR=X')!)).toBe('2023-02-10');
  });

  it('reports plans without prices instead of failing', () => {
    const r = computeDepot({ ...depot, plans: [plan({ ticker: 'NOPE', name: 'Fehlt' })] }, lookup, dayFromISO('2024-01-31'));
    expect(r.missing).toEqual(['Fehlt']);
    expect(r.overall.value).toBe(0);
  });
});

describe('yahoo', () => {
  it('prefers EUR exchanges like the old backend', () => {
    expect(rankQuotes([{ symbol: 'SWDA.L', exchange: 'LSE' }, { symbol: 'EUNL.F', exchange: 'FRA' }, { symbol: 'EUNL.DE', exchange: 'GER' }])).toEqual(['EUNL.DE', 'EUNL.F', 'SWDA.L']);
  });

  it('drops null closes and keeps the last bar of a day', () => {
    const s = parseChart(
      {
        meta: { currency: 'EUR', exchangeTimezoneName: 'Europe/Berlin', regularMarketPrice: 12 },
        timestamp: [Date.UTC(2024, 0, 2, 8) / 1000, Date.UTC(2024, 0, 3, 8) / 1000, Date.UTC(2024, 0, 3, 16) / 1000, Date.UTC(2024, 0, 4, 8) / 1000],
        indicators: { quote: [{ close: [10, 11, 11.5, null] }] },
      },
      'X',
      0,
      5,
    );
    expect(s.days.map(isoFromDay)).toEqual(['2024-01-02', '2024-01-03']);
    expect(s.closes).toEqual([10, 11.5]);
    expect(s.lastPrice).toBe(12);
  });

  it('resolves an ISIN to verified listings', async () => {
    const calls: string[] = [];
    const fetchFn = async (url: string) => {
      calls.push(url);
      if (url.includes('/search')) return Response.json({ quotes: [{ symbol: 'SWDA.L', exchange: 'LSE' }, { symbol: 'EUNL.DE', exchange: 'GER' }] });
      if (url.includes('SWDA.L')) return new Response('', { status: 404 });
      return Response.json({ chart: { result: [{ meta: { currency: 'EUR', longName: 'iShares Core MSCI World', fullExchangeName: 'XETRA', regularMarketPrice: 101.5 } }] } });
    };
    const y = new YahooProvider(fetchFn, { q1: 'https://q1', q2: 'https://q2' });
    expect(await y.resolve('ie00b4l5y983')).toEqual([{ symbol: 'EUNL.DE', name: 'iShares Core MSCI World', currency: 'EUR', exchange: 'XETRA', price: 101.5 }]);
    expect(calls[0]).toContain('q=IE00B4L5Y983');
  });

  it('turns HTTP 429 into a rate-limit error', async () => {
    const y = new YahooProvider(async () => new Response('', { status: 429 }), { q1: '', q2: '' });
    await expect(y.history('X', 0)).rejects.toMatchObject({ kind: 'rate_limited' });
  });
});

describe('price store', () => {
  function setup() {
    let now = 1_000_000;
    const requests: [string, number][] = [];
    const full = flatSeries('X', '2024-01-01', '2024-03-31', 10);
    const provider: PriceProvider = {
      id: 'fake',
      resolve: async () => [],
      history: async (symbol, from) => {
        requests.push([symbol, from]);
        const i = full.days.findIndex((d) => d >= from);
        return { ...full, symbol, from, days: full.days.slice(i), closes: full.closes.slice(i).map((c) => c + 1), fetchedAt: now };
      },
    };
    const disk = new Map<string, Series>();
    const store = new PriceStore(provider, { load: async (s) => disk.get(s) ?? null, save: async (s) => void disk.set(s.symbol, s) }, 15 * 60_000, () => now);
    return { store, requests, disk, advance: (ms: number) => (now += ms) };
  }

  it('fetches once, serves from cache within maxAge, then only fetches the tail', async () => {
    const { store, requests, advance } = setup();
    const need = new Map([['X', dayFromISO('2024-01-01')]]);
    await store.refresh(need);
    await store.refresh(need);
    expect(requests).toHaveLength(1);
    advance(16 * 60_000);
    await store.refresh(need);
    expect(requests).toHaveLength(2);
    expect(isoFromDay(requests[1][1])).toBe('2024-03-22'); // last bar (Mar 29) minus 7 days
    const s = store.get('X')!;
    expect(s.days.length).toBe(new Set(s.days).size); // no duplicated overlap
    expect(isoFromDay(s.days[0])).toBe('2024-01-01');
  });

  it('re-fetches fully when an earlier start is needed, and dedupes concurrent refreshes', async () => {
    const { store, requests } = setup();
    await Promise.all([store.refresh(new Map([['X', dayFromISO('2024-02-01')]])), store.refresh(new Map([['X', dayFromISO('2024-02-01')]]))]);
    expect(requests).toHaveLength(1);
    await store.refresh(new Map([['X', dayFromISO('2024-01-15')]]));
    expect(isoFromDay(requests[1][1])).toBe('2024-01-15');
  });

  it('keeps stale data usable when the network fails', async () => {
    const disk = new Map([['X', flatSeries('X', '2024-01-01', '2024-01-31', 7)]]);
    const broken = new PriceStore(
      { id: 'down', resolve: async () => [], history: async () => Promise.reject(new Error('offline')) },
      { load: async (s) => disk.get(s) ?? null, save: async () => {} },
    );
    const errors = await broken.refresh(new Map([['X', dayFromISO('2024-01-01')]]), true);
    expect(errors.get('X')?.message).toBe('offline');
    expect(broken.get('X')?.closes[0]).toBe(7);
  });
});
