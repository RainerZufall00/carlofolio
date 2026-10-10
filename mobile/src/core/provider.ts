import type { Series } from './types';

export const isIsin = (s: string) => /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(s);

/** A listing an ISIN/ticker search resolved to, verified to have price data. */
export interface Listing {
  symbol: string;
  name: string;
  currency: string;
  exchange: string;
  price: number | null;
}

/** Source of prices: yahoo.ts (no key, default), eodhd.ts (API key), demo.ts (offline sample data). */
export interface PriceProvider {
  readonly id: string;
  /** ISIN or ticker -> best listings first, preferring venues that quote in `currency` (default EUR). */
  resolve(query: string, currency?: string): Promise<Listing[]>;
  /** Daily closes of `symbol` from `fromDay` (inclusive) until today. */
  history(symbol: string, fromDay: number): Promise<Series>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly kind: 'network' | 'rate_limited' | 'not_found' | 'bad_response' | 'auth' | 'quota',
  ) {
    super(message);
  }
}
