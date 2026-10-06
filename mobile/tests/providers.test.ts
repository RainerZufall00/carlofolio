import { describe, expect, it } from 'vitest';
import { dayFromISO, isoFromDay } from '../src/core/dates';
import { DemoProvider, demoDepot } from '../src/core/demo';
import { computeDepot, requiredSymbols } from '../src/core/engine';
import { EodhdProvider, fromEodSymbol, toEodSymbol } from '../src/core/eodhd';
import { PriceStore } from '../src/core/priceStore';
import { memorySeriesStorage } from '../src/core/storage';
import { YahooProvider } from '../src/core/yahoo';

describe('EODHD', () => {
  it('maps Yahoo tickers to EODHD symbols and back', () => {
    expect(toEodSymbol('EUNL.DE')).toBe('EUNL.XETRA');
    expect(toEodSymbol('CSPX.L')).toBe('CSPX.LSE');
    expect(toEodSymbol('SPY')).toBe('SPY.US');
    expect(toEodSymbol('USDEUR=X')).toBe('EURUSD.FOREX');
    expect(fromEodSymbol('EUNL', 'XETRA')).toBe('EUNL.DE');
    expect(fromEodSymbol('SPY', 'US')).toBe('SPY');
  });

  const calls: string[] = [];
  const api = new EodhdProvider(
    async (url) => {
      calls.push(url);
      if (url.includes('/search/')) {
        return Response.json([
          { Code: 'SWDA', Exchange: 'LSE', Name: 'iShares Core MSCI World', Currency: 'GBX', previousClose: 8000 },
          { Code: 'EUNL', Exchange: 'XETRA', Name: 'iShares Core MSCI World', Currency: 'EUR', previousClose: 101.5 },
        ]);
      }
      if (url.includes('EURUSD.FOREX')) return Response.json([{ date: '2024-01-02', close: 1.1 }, { date: '2024-01-03', close: 1.0 }]);
      if (url.includes('BAD')) return new Response('', { status: 402 });
      return Response.json([{ date: '2024-01-02', close: 10 }, { date: '2024-01-03', close: null }, { date: '2024-01-04', close: 11 }]);
    },
    'https://eodhd.com/api',
    'KEY',
  );

  it('resolves an ISIN, EUR listing first, pence as GBp', async () => {
    const r = await api.resolve('ie00b4l5y983');
    expect(r.map((l) => [l.symbol, l.currency])).toEqual([['EUNL.DE', 'EUR'], ['SWDA.L', 'GBp']]);
    expect(calls.at(-1)).toBe('https://eodhd.com/api/search/IE00B4L5Y983?api_token=KEY&fmt=json&limit=15');
  });

  it('loads history, skips empty closes, inverts EUR crosses for FX', async () => {
    const s = await api.history('EUNL.DE', dayFromISO('2024-01-01'));
    expect(calls.at(-1)).toContain('/eod/EUNL.XETRA?api_token=KEY&fmt=json&period=d&order=a&from=2024-01-01');
    expect(s.days.map(isoFromDay)).toEqual(['2024-01-02', '2024-01-04']);
    expect(s.lastPrice).toBe(11);
    const fx = await api.history('USDEUR=X', dayFromISO('2024-01-01'));
    expect(fx.closes[0]).toBeCloseTo(1 / 1.1, 12);
  });

  it('never shows the key in a network error', async () => {
    const leaky = new EodhdProvider(async (url) => Promise.reject(new Error(`failed to fetch ${url}`)), 'https://eodhd.com/api', 'SECRET.KEY');
    const err = (await leaky.history('EUNL.DE', 0).catch((e: Error) => e)) as Error;
    expect(err.message).toContain('***');
    expect(err.message).not.toContain('SECRET');
  });

  it('explains an exhausted key', async () => {
    await expect(api.history('BAD.DE', 0)).rejects.toMatchObject({ kind: 'quota' });
  });
});

describe('demo', () => {
  it('shows a complete sample depot without network', async () => {
    const now = Date.UTC(2026, 9, 6, 12);
    const provider = new DemoProvider(() => now);
    const store = new PriceStore(provider, memorySeriesStorage(), () => now);
    const depot = demoDepot();
    const errors = await store.refresh(requiredSymbols([depot]));
    expect(errors.size).toBe(0);
    const r = computeDepot(depot, store.get, Math.floor(now / 86_400_000));
    expect(r.missing).toEqual([]);
    expect(r.unpriced).toEqual([]);
    expect(r.children.map((c) => c.title)).toEqual(['Mia', 'Ben']);
    expect(r.overall.value).toBeGreaterThan(0);
    expect(r.overall.txns.length).toBeGreaterThan(100);
    // Same numbers on every launch.
    const again = computeDepot(depot, store.get, Math.floor(now / 86_400_000));
    expect(again.overall.value).toBe(r.overall.value);
  });

  it('resolves only its sample ETFs', async () => {
    const p = new DemoProvider();
    expect((await p.resolve('IE00B4L5Y983'))[0].symbol).toBe('EUNL.DE');
    expect(await p.resolve('US0378331005')).toEqual([]);
  });
});

describe('Yahoo', () => {
  it('skips listings that have a live price but no daily closes', async () => {
    // Real case (IE00BK5BQT80): the Stuttgart fund entry ranks first but has no history.
    const api = new YahooProvider(
      async (url) => {
        if (url.includes('/search')) {
          return Response.json({ quotes: [{ symbol: 'VWRA.L', exchange: 'LSE' }, { symbol: 'IE00BK5BQT80.SG', exchange: 'STU' }] });
        }
        const sg = url.includes('IE00BK5BQT80.SG');
        return Response.json({
          chart: {
            result: [
              {
                meta: { currency: sg ? 'EUR' : 'USD', regularMarketPrice: 173.6, longName: 'Vanguard FTSE All-World', exchangeTimezoneName: 'Europe/London' },
                ...(sg ? {} : { timestamp: [1790838000], indicators: { quote: [{ close: [200.5] }] } }),
              },
            ],
          },
        });
      },
      { q1: 'q1', q2: 'q2' },
    );
    expect((await api.resolve('IE00BK5BQT80')).map((l) => l.symbol)).toEqual(['VWRA.L']);
  });
});
