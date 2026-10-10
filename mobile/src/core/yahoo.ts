// Yahoo Finance via its unofficial public endpoints (no API key). This file is the only
// place that knows Yahoo's URLs and JSON shapes.
//
// In the native app, CapacitorHttp routes fetch() through the OS HTTP stack, so there is no
// CORS. In the browser (npm run dev) the Vite dev server proxies /yq1 and /yq2 instead.

import { dayInTimezone, MS_PER_DAY } from './dates';
import { isIsin, type Listing, type PriceProvider, ProviderError } from './provider';
import type { Series } from './types';
import { tr } from '../i18n';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

// Exchanges quoting in EUR first, as the old backend did (XETRA, Frankfurt, ...).
const EXCHANGE_PRIORITY: Record<string, number> = { XET: 10, GER: 10, FRA: 9, STU: 8, AMS: 8, EBS: 8, MIL: 8, PAR: 8 };
// For other depot currencies: the home venues of that currency come first.
const HOME_EXCHANGES: Record<string, string[]> = {
  USD: ['PCX', 'NYQ', 'NMS', 'NGM', 'NCM', 'BTS', 'ASE'],
  GBP: ['LSE'],
  CHF: ['EBS'],
  CAD: ['TOR', 'NEO'],
  AUD: ['ASX'],
  JPY: ['JPX'],
  SEK: ['STO'],
  NOK: ['OSL'],
  DKK: ['CPH'],
  HKD: ['HKG'],
};

/** Yahoo search hits -> symbols, best first for a depot in `currency`. */
export function rankQuotes(quotes: { symbol?: string; exchange?: string }[], currency = 'EUR'): string[] {
  const home = currency === 'EUR' ? null : (HOME_EXCHANGES[currency] ?? []);
  return quotes
    .filter((q) => q.symbol)
    .map((q, i) => {
      const symbol = q.symbol!;
      let p = EXCHANGE_PRIORITY[q.exchange ?? ''] ?? 0;
      if (symbol.endsWith('.DE')) p += 5;
      else if (symbol.endsWith('.F')) p += 4;
      else if (q.exchange === 'LSE') p = 1;
      if (home?.includes(q.exchange ?? '')) p += 20;
      return { symbol, p, i };
    })
    .sort((a, b) => b.p - a.p || a.i - b.i)
    .map((q) => q.symbol);
}

interface ChartResult {
  meta?: {
    currency?: string;
    exchangeTimezoneName?: string;
    exchangeName?: string;
    fullExchangeName?: string;
    regularMarketPrice?: number;
    longName?: string;
    shortName?: string;
  };
  timestamp?: number[];
  indicators?: { quote?: { close?: (number | null)[] }[] };
}

/** Yahoo chart JSON -> Series. Drops null closes and keeps one (the last) bar per day. */
export function parseChart(result: ChartResult, symbol: string, fromDay: number, fetchedAt: number): Series {
  const ts = result.timestamp ?? [];
  const raw = result.indicators?.quote?.[0]?.close ?? [];
  const tz = result.meta?.exchangeTimezoneName;
  const days: number[] = [];
  const closes: number[] = [];
  for (let i = 0; i < ts.length; i++) {
    const c = raw[i];
    if (c == null || !Number.isFinite(c)) continue;
    const d = dayInTimezone(ts[i], tz);
    const n = days.length;
    if (n && d <= days[n - 1]) {
      if (d === days[n - 1]) closes[n - 1] = c;
      continue;
    }
    days.push(d);
    closes.push(c);
  }
  const rmp = result.meta?.regularMarketPrice;
  return {
    symbol,
    days,
    closes,
    lastPrice: typeof rmp === 'number' && rmp > 0 ? rmp : closes.length ? closes[closes.length - 1] : null,
    from: fromDay,
    fetchedAt,
  };
}

export class YahooProvider implements PriceProvider {
  readonly id = 'yahoo';

  constructor(
    private readonly fetchFn: Fetch,
    private readonly base: { q1: string; q2: string },
    private readonly headers: Record<string, string> = {},
    private readonly now: () => number = Date.now,
  ) {}

  private async getJson(url: string): Promise<any> {
    let res: Response;
    try {
      res = await this.fetchFn(url, { headers: this.headers });
    } catch (e) {
      throw new ProviderError(`${tr('Keine Verbindung zu Yahoo', 'No connection to Yahoo')} (${(e as Error).message})`, 'network');
    }
    if (res.status === 429) throw new ProviderError(tr('Yahoo: zu viele Anfragen, bitte später erneut versuchen', 'Yahoo: too many requests, please try again later'), 'rate_limited');
    if (res.status === 404) throw new ProviderError(tr('Yahoo: Wertpapier nicht gefunden', 'Yahoo: security not found'), 'not_found');
    if (!res.ok) throw new ProviderError(`Yahoo: HTTP ${res.status}`, 'bad_response');
    try {
      return await res.json();
    } catch {
      throw new ProviderError(tr('Yahoo: ungültige Antwort', 'Yahoo: invalid response'), 'bad_response');
    }
  }

  private async chart(symbol: string, query: string): Promise<ChartResult> {
    const json = await this.getJson(`${this.base.q1}/v8/finance/chart/${encodeURIComponent(symbol)}?${query}`);
    const result = json?.chart?.result?.[0];
    if (!result) throw new ProviderError(`${tr('Yahoo: keine Kursdaten für', 'Yahoo: no price data for')} ${symbol}`, 'not_found');
    return result;
  }

  async history(symbol: string, fromDay: number): Promise<Series> {
    const now = this.now();
    const p1 = (fromDay * MS_PER_DAY) / 1000;
    const p2 = Math.floor(now / 1000);
    const result = await this.chart(symbol, `period1=${p1}&period2=${p2}&interval=1d&events=`);
    return parseChart(result, symbol, fromDay, now);
  }

  async resolve(query: string, currency = 'EUR'): Promise<Listing[]> {
    const q = query.trim().toUpperCase();
    if (!q) return [];
    const json = await this.getJson(
      `${this.base.q2}/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0&listsCount=0`,
    );
    const symbols = rankQuotes(json?.quotes ?? [], currency);
    if (!symbols.length && !isIsin(q)) symbols.push(q); // plain ticker typed in
    // Verify the best few in parallel: confirms there is price data and yields currency and name.
    const checked = await Promise.allSettled(
      symbols.slice(0, 4).map(async (symbol) => {
        const result = await this.chart(symbol, 'range=1mo&interval=1d');
        const { meta = {} } = result;
        const listing: Listing = {
          symbol,
          name: meta.longName || meta.shortName || symbol,
          currency: meta.currency || 'EUR',
          exchange: meta.fullExchangeName || meta.exchangeName || '',
          price: meta.regularMarketPrice ?? null,
        };
        return { listing, closes: parseChart(result, symbol, 0, 0).days.length };
      }),
    );
    const found = checked.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    // Some listings (e.g. Stuttgart "IE00….SG" fund entries) have a live price but no daily
    // closes, so no purchase could ever be booked. Prefer any listing with a history.
    const withHistory = found.filter((f) => f.closes > 0);
    // Listings quoting in the depot currency need no conversion: they go first (stable sort).
    const inCurrency = (l: Listing) => (l.currency === 'GBp' ? 'GBP' : l.currency) === currency;
    const listings = (withHistory.length ? withHistory : found)
      .map((f) => f.listing)
      .sort((a, b) => Number(inCurrency(b)) - Number(inCurrency(a)));
    if (!listings.length && checked.length) {
      const err = checked.find((r) => r.status === 'rejected') as PromiseRejectedResult;
      if (err.reason instanceof ProviderError && err.reason.kind !== 'not_found') throw err.reason;
    }
    return listings;
  }
}
