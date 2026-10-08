// Demo mode: a sample depot and an offline price source, so the app can be tried (and
// reviewed by Apple/Google) without a QR code, an account or a network connection.

import { dayFromISO, dayFromMs } from './dates';
import type { Listing, PriceProvider } from './provider';
import { ProviderError } from './provider';
import type { Depot, Series } from './types';
import { tr } from '../i18n';

const CATALOG: Record<string, { isin: string; name: string; currency: string; p0: number; drift: number; vol: number }> = {
  'EUNL.DE': { isin: 'IE00B4L5Y983', name: 'iShares Core MSCI World UCITS ETF', currency: 'EUR', p0: 42, drift: 0.00042, vol: 0.009 },
  'IS3N.DE': { isin: 'IE00BKM4GZ66', name: 'iShares Core MSCI EM IMI UCITS ETF', currency: 'EUR', p0: 24, drift: 0.00018, vol: 0.011 },
  'VWCE.DE': { isin: 'IE00BK5BQT80', name: 'Vanguard FTSE All-World UCITS ETF', currency: 'EUR', p0: 70, drift: 0.0004, vol: 0.009 },
  'CSPX.L': { isin: 'IE00B5BMR087', name: 'iShares Core S&P 500 UCITS ETF', currency: 'USD', p0: 270, drift: 0.0005, vol: 0.01 },
  'USDEUR=X': { isin: '', name: 'USD/EUR', currency: 'EUR', p0: 0.89, drift: 0, vol: 0.003 },
};
const START = dayFromISO('2016-01-04');

/** Deterministic random walk per symbol (same numbers on every device and every launch). */
function walk(symbol: string, until: number): { days: number[]; closes: number[] } {
  const c = CATALOG[symbol];
  let seed = [...symbol].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const days: number[] = [];
  const closes: number[] = [];
  let p = c.p0;
  for (let d = START; d <= until; d++) {
    if (d % 7 === 2 || d % 7 === 3) continue; // weekend (day 0 was a Thursday)
    p *= 1 + c.drift + (rnd() + rnd() + rnd() - 1.5) * 2 * c.vol;
    days.push(d);
    closes.push(Math.round(p * 1e4) / 1e4);
  }
  return { days, closes };
}

export class DemoProvider implements PriceProvider {
  readonly id = 'demo';
  constructor(private readonly now: () => number = Date.now) {}

  async history(symbol: string, fromDay: number): Promise<Series> {
    if (!CATALOG[symbol]) throw new ProviderError(tr('Im Demo-Modus gibt es nur die Beispiel-ETFs.', 'Demo mode only has the sample ETFs.'), 'not_found');
    const now = this.now();
    const all = walk(symbol, dayFromMs(now));
    const i = all.days.findIndex((d) => d >= fromDay);
    const days = i < 0 ? [] : all.days.slice(i);
    const closes = i < 0 ? [] : all.closes.slice(i);
    return { symbol, days, closes, lastPrice: closes.at(-1) ?? null, from: fromDay, fetchedAt: now };
  }

  async resolve(query: string): Promise<Listing[]> {
    const q = query.trim().toUpperCase();
    const until = dayFromMs(this.now());
    return Object.entries(CATALOG)
      .filter(([sym, c]) => c.isin && (c.isin === q || sym === q || c.name.toUpperCase().includes(q)))
      .map(([sym, c]) => ({ symbol: sym, name: c.name, currency: c.currency, exchange: 'Demo', price: walk(sym, until).closes.at(-1) ?? null }));
  }
}

/** ISINs the demo can resolve (shown as a hint in the plan form). */
export const DEMO_ISINS = Object.values(CATALOG).flatMap((c) => (c.isin ? [c.isin] : []));

export function demoDepot(): Depot {
  const p = (id: string, ticker: keyof typeof CATALOG, rest: Partial<Depot['plans'][number]>) => ({
    id,
    isin: CATALOG[ticker].isin,
    ticker,
    currency: CATALOG[ticker].currency,
    name: CATALOG[ticker].name,
    amount: 50,
    type: 'recurring' as const,
    start: '2019-01-01',
    day: 1,
    ...rest,
  });
  return {
    id: 'demo',
    name: tr('Oma & Opa (Beispiel)', 'Grandma & Grandpa (sample)'),
    updatedAt: Date.now(),
    children: [
      { id: 'mia', name: 'Mia' },
      { id: 'ben', name: 'Ben' },
    ],
    plans: [
      p('p1', 'EUNL.DE', { childId: 'mia', start: '2019-03-01', amount: 50 }),
      p('p2', 'IS3N.DE', { childId: 'mia', start: '2021-06-01', day: 15, amount: 25 }),
      p('p3', 'CSPX.L', { childId: 'ben', start: '2021-09-01', day: 5, amount: 40 }),
      p('p4', 'VWCE.DE', { childId: 'ben', type: 'one_time', start: '2023-12-24', amount: 1000, day: undefined }),
    ],
  };
}
