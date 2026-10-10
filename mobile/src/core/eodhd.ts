// EODHD (eodhistoricaldata.com), a paid end-of-day data provider with an API key.
// Plans always store Yahoo-style tickers (EUNL.DE, USDEUR=X); this file translates them, so a
// depot works with either provider and switching needs no re-entry.
// Not verified against the live API yet (no key available while writing): response shapes
// follow EODHD's documentation for /eod and /search.

import { dayFromISO, isoFromDay } from './dates';
import { type Listing, type PriceProvider, ProviderError } from './provider';
import type { Series } from './types';
import { tr } from '../i18n';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

// Yahoo suffix -> EODHD exchange code.
const SUFFIX_TO_EXCHANGE: Record<string, string> = {
  DE: 'XETRA', F: 'F', SG: 'STU', BE: 'BE', DU: 'DU', HM: 'HM', HA: 'HA', MU: 'MU',
  L: 'LSE', AS: 'AS', PA: 'PA', BR: 'BR', LS: 'LS', MI: 'MI', MC: 'MC', SW: 'SW',
  VI: 'VI', ST: 'ST', CO: 'CO', HE: 'HE', OL: 'OL', IR: 'IR',
};
const EXCHANGE_TO_SUFFIX = Object.fromEntries(Object.entries(SUFFIX_TO_EXCHANGE).map(([s, e]) => [e, s]));

// EUR venues first, like the Yahoo ranking.
const EXCHANGE_PRIORITY: Record<string, number> = { XETRA: 15, F: 13, STU: 8, AS: 8, PA: 8, MI: 8, VI: 8, BR: 8, MC: 8, LSE: 1 };

/** Yahoo FX "USDEUR=X" -> fetch "EURUSD.FOREX" and invert (the EUR crosses are always listed). */
const fxBase = (symbol: string) => (/^[A-Z]{3}EUR=X$/.test(symbol) ? symbol.slice(0, 3) : null);

export function toEodSymbol(yahoo: string): string {
  const fx = fxBase(yahoo);
  if (fx) return `EUR${fx}.FOREX`;
  const pair = /^([A-Z]{6})=X$/.exec(yahoo); // other crosses (non-EUR depots), e.g. EURGBP=X
  if (pair) return `${pair[1]}.FOREX`;
  const dot = yahoo.lastIndexOf('.');
  if (dot < 0) return `${yahoo}.US`;
  const suffix = yahoo.slice(dot + 1);
  return `${yahoo.slice(0, dot)}.${SUFFIX_TO_EXCHANGE[suffix] ?? suffix}`;
}

export function fromEodSymbol(code: string, exchange: string): string {
  if (exchange === 'US') return code;
  return `${code}.${EXCHANGE_TO_SUFFIX[exchange] ?? exchange}`;
}

export class EodhdProvider implements PriceProvider {
  readonly id = 'eodhd';

  constructor(
    private readonly fetchFn: Fetch,
    private readonly base: string,
    private readonly key: string,
    private readonly now: () => number = Date.now,
  ) {}

  private async getJson(path: string, query: string): Promise<any> {
    const url = `${this.base}${path}?api_token=${encodeURIComponent(this.key)}&fmt=json${query}`;
    let res: Response;
    try {
      res = await this.fetchFn(url);
    } catch (e) {
      // The key is in the URL; some HTTP stacks echo the URL in their error text.
      const detail = String((e as Error)?.message ?? '').replaceAll(this.key, '***').replaceAll(encodeURIComponent(this.key), '***');
      throw new ProviderError(`${tr('Keine Verbindung zu EODHD', 'No connection to EODHD')} (${detail})`, 'network');
    }
    if (res.status === 401 || res.status === 403) throw new ProviderError(tr('EODHD: API-Schlüssel ungültig', 'EODHD: invalid API key'), 'auth');
    if (res.status === 402) throw new ProviderError(tr('EODHD: Tageslimit des API-Schlüssels erreicht', 'EODHD: daily limit of the API key reached'), 'quota');
    if (res.status === 429) throw new ProviderError(tr('EODHD: zu viele Anfragen, bitte später erneut versuchen', 'EODHD: too many requests, please try again later'), 'rate_limited');
    if (res.status === 404) throw new ProviderError(tr('EODHD: Wertpapier nicht gefunden', 'EODHD: security not found'), 'not_found');
    if (!res.ok) throw new ProviderError(`EODHD: HTTP ${res.status}`, 'bad_response');
    try {
      return await res.json();
    } catch {
      throw new ProviderError(tr('EODHD: ungültige Antwort', 'EODHD: invalid response'), 'bad_response');
    }
  }

  async history(symbol: string, fromDay: number): Promise<Series> {
    const now = this.now();
    const rows = await this.getJson(`/eod/${encodeURIComponent(toEodSymbol(symbol))}`, `&period=d&order=a&from=${isoFromDay(fromDay)}`);
    if (!Array.isArray(rows)) throw new ProviderError(tr('EODHD: ungültige Antwort', 'EODHD: invalid response'), 'bad_response');
    const invert = fxBase(symbol) !== null;
    const days: number[] = [];
    const closes: number[] = [];
    for (const r of rows) {
      const c = Number(r?.close);
      if (typeof r?.date !== 'string' || !(c > 0)) continue;
      const d = dayFromISO(r.date);
      if (days.length && d <= days[days.length - 1]) continue;
      days.push(d);
      closes.push(invert ? 1 / c : c);
    }
    return { symbol, days, closes, lastPrice: closes.length ? closes[closes.length - 1] : null, from: fromDay, fetchedAt: now };
  }

  async resolve(query: string, currency = 'EUR'): Promise<Listing[]> {
    const q = query.trim().toUpperCase();
    if (!q) return [];
    const rows = await this.getJson(`/search/${encodeURIComponent(q)}`, '&limit=15');
    if (!Array.isArray(rows)) return [];
    const quotedIn = (r: any) => (r.Currency === 'GBX' ? 'GBP' : r.Currency) === currency;
    return rows
      .filter((r) => r?.Code && r?.Exchange)
      .map((r, i) => ({
        r,
        i,
        p: (EXCHANGE_PRIORITY[r.Exchange] ?? (r.Currency === 'EUR' ? 5 : 0)) + (currency !== 'EUR' && quotedIn(r) ? 20 : 0),
      }))
      .sort((a, b) => b.p - a.p || a.i - b.i)
      .slice(0, 6)
      .map(({ r }): Listing => ({
        symbol: fromEodSymbol(r.Code, r.Exchange),
        name: r.Name || r.Code,
        currency: r.Currency === 'GBX' ? 'GBp' : r.Currency || 'EUR',
        exchange: r.Exchange,
        price: typeof r.previousClose === 'number' ? r.previousClose : null,
      }));
  }
}
