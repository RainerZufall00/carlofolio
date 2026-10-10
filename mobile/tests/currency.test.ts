// Depot currencies other than EUR: conversion, required FX symbols, share codes, defaults.
import { describe, expect, it } from 'vitest';
import { decodeShare, encodeDepot } from '../src/core/codec';
import { dayFromISO } from '../src/core/dates';
import { computeDepot, fxFor, requiredSymbols } from '../src/core/engine';
import type { Depot, Series } from '../src/core/types';
import { rankQuotes } from '../src/core/yahoo';
import { toEodSymbol } from '../src/core/eodhd';
import { currencyForRegion } from '../src/currency';

function flat(symbol: string, price: number): Series {
  const days: number[] = [];
  for (let d = dayFromISO('2024-01-01'); d <= dayFromISO('2024-06-30'); d++) if (d % 7 !== 2 && d % 7 !== 3) days.push(d);
  return { symbol, days, closes: days.map(() => price), lastPrice: price, from: days[0], fetchedAt: 1 };
}

const gbpDepot: Depot = {
  id: 'uk',
  name: 'Grandma & Grandpa',
  currency: 'GBP',
  updatedAt: 1_759_750_000_000,
  children: [],
  plans: [
    { id: 'eu', isin: '', ticker: 'EUNL.DE', currency: 'EUR', name: 'World (EUR)', amount: 100, type: 'one_time', start: '2024-02-01' },
    { id: 'uk', isin: '', ticker: 'VUKE.L', currency: 'GBp', name: 'FTSE 100 (pence)', amount: 100, type: 'one_time', start: '2024-02-01' },
    { id: 'us', isin: '', ticker: 'CSPX.L', currency: 'USD', name: 'S&P 500 (USD)', amount: 100, type: 'one_time', start: '2024-02-01' },
  ],
};

describe('depot currency', () => {
  it('converts into the depot currency; pence need no FX in a GBP depot', () => {
    expect(fxFor('EUR', 'GBP')).toEqual({ symbol: 'EURGBP=X', factor: 1 });
    expect(fxFor('GBp', 'GBP')).toEqual({ symbol: null, factor: 0.01 });
    expect(fxFor('GBP', 'GBP')).toBeNull();
    expect(fxFor('GBp')).toEqual({ symbol: 'GBPEUR=X', factor: 0.01 });
    expect([...requiredSymbols([gbpDepot]).keys()].sort()).toEqual(['CSPX.L', 'EUNL.DE', 'EURGBP=X', 'USDGBP=X', 'VUKE.L']);
  });

  it('values every holding in the depot currency', () => {
    const series = new Map(
      [flat('EUNL.DE', 100), flat('VUKE.L', 800), flat('CSPX.L', 500), flat('EURGBP=X', 0.85), flat('USDGBP=X', 0.8)].map((s) => [s.symbol, s]),
    );
    const r = computeDepot(gbpDepot, (s) => series.get(s), dayFromISO('2024-06-30'));
    const price = Object.fromEntries(r.overall.assets.map((a) => [a.ticker, a.price]));
    expect(price['EUNL.DE']).toBeCloseTo(85, 10); // 100 EUR × 0.85
    expect(price['VUKE.L']).toBeCloseTo(8, 10); // 800 pence
    expect(price['CSPX.L']).toBeCloseTo(400, 10); // 500 USD × 0.8
    expect(r.overall.invested).toBe(300);
    expect(r.overall.value).toBeCloseTo(300, 8); // flat prices: worth what was paid in
  });

  it('carries the currency in share codes, with or without a shared key', async () => {
    expect((await decodeShare(await encodeDepot(gbpDepot))).depot.currency).toBe('GBP');
    const withKey = await decodeShare(await encodeDepot(gbpDepot, { id: 'eodhd', key: 'k1' }));
    expect(withKey.depot.currency).toBe('GBP');
    expect(withKey.provider).toEqual({ id: 'eodhd', key: 'k1' });
    expect((await decodeShare(await encodeDepot({ ...gbpDepot, currency: 'EUR' }))).depot.currency).toBeUndefined();
    const bad = 'j1.' + Buffer.from(JSON.stringify([1, 'x', 'n', 1, [], [], 0, 'pounds'])).toString('base64url');
    await expect(decodeShare(bad)).rejects.toThrow(/Währung/);
  });

  it('defaults to the currency of the device region', () => {
    expect(currencyForRegion('DE')).toBe('EUR');
    expect(currencyForRegion('AT')).toBe('EUR');
    expect(currencyForRegion('GB')).toBe('GBP');
    expect(currencyForRegion('CH')).toBe('CHF');
    expect(currencyForRegion('US')).toBe('USD');
    expect(currencyForRegion('TR')).toBe('EUR');
    expect(currencyForRegion(undefined)).toBe('EUR');
  });

  it('prefers venues of the depot currency when searching', () => {
    const quotes = [{ symbol: 'EUNL.DE', exchange: 'GER' }, { symbol: 'SWDA.L', exchange: 'LSE' }, { symbol: 'URTH', exchange: 'PCX' }];
    expect(rankQuotes(quotes)[0]).toBe('EUNL.DE');
    expect(rankQuotes(quotes, 'USD')[0]).toBe('URTH');
    expect(rankQuotes(quotes, 'GBP')[0]).toBe('SWDA.L');
    expect(toEodSymbol('EURGBP=X')).toBe('EURGBP.FOREX');
    expect(toEodSymbol('USDEUR=X')).toBe('EURUSD.FOREX');
  });
});
