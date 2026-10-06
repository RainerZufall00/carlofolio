import type { Series } from './types';

/** A listing an ISIN/ticker search resolved to, verified to have price data. */
export interface Listing {
  symbol: string;
  name: string;
  currency: string;
  exchange: string;
  price: number | null;
}

/** Source of prices. Only yahoo.ts exists today; a keyed provider (e.g. EODHD) plugs in here. */
export interface PriceProvider {
  readonly id: string;
  /** ISIN or ticker -> best listings first (EUR exchanges preferred). */
  resolve(query: string): Promise<Listing[]>;
  /** Daily closes of `symbol` from `fromDay` (inclusive) until today. */
  history(symbol: string, fromDay: number): Promise<Series>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly kind: 'network' | 'rate_limited' | 'not_found' | 'bad_response',
  ) {
    super(message);
  }
}
