// In-memory + persisted cache of price series. Network use per refresh is one request per
// symbol, shared by every depot that holds it, and only for the days not cached yet.
// Prices are refreshed at most once per calendar day: the app shows daily closes, not
// live quotes. After weeks offline, one request per symbol fetches all missed days.

import type { PriceProvider } from './provider';
import type { Series } from './types';

export interface SeriesStorage {
  load(symbol: string): Promise<Series | null>;
  save(series: Series): Promise<void>;
}

/** Days re-fetched before the last cached bar: picks up late corrections of recent closes. */
const OVERLAP_DAYS = 7;
const MAX_PARALLEL = 4;
/** A manual refresh within this time of the last fetch is a no-op (no hammering Yahoo). */
const MIN_FORCE_GAP_MS = 10 * 60_000;
/**
 * If a re-fetched close differs from the cached one by more than this, history was restated
 * (e.g. a split, which Yahoo back-adjusts): the cached part is stale, so fetch everything again.
 */
const RESTATEMENT_TOLERANCE = 0.02;

const localDay = (ms: number) => {
  const d = new Date(ms);
  return d.getFullYear() * 10_000 + d.getMonth() * 100 + d.getDate();
};

export class PriceStore {
  private mem = new Map<string, Series>();
  private inflight = new Map<string, Promise<Series>>();

  constructor(
    private readonly provider: PriceProvider,
    private readonly storage: SeriesStorage,
    private readonly now: () => number = Date.now,
  ) {}

  /** Synchronous lookup for the engine (only what is loaded already). */
  readonly get = (symbol: string): Series | undefined => this.mem.get(symbol);

  /** Loads cached series from disk without touching the network. */
  async loadCached(symbols: Iterable<string>): Promise<void> {
    await Promise.all(
      [...symbols].filter((s) => !this.mem.has(s)).map(async (s) => {
        const cached = await this.storage.load(s).catch(() => null);
        if (cached && !this.mem.has(s)) this.mem.set(s, cached);
      }),
    );
  }

  /**
   * Makes sure every symbol is cached from its required day on and was fetched today (with
   * force: in the last few minutes). Returns the symbols that failed; their stale data stays usable.
   */
  async refresh(need: Map<string, number>, force = false): Promise<Map<string, Error>> {
    await this.loadCached(need.keys());
    const now = this.now();
    const due = [...need].filter(([symbol, from]) => {
      const s = this.mem.get(symbol);
      if (!s || s.from > from) return true;
      return force ? now - s.fetchedAt > MIN_FORCE_GAP_MS : localDay(s.fetchedAt) !== localDay(now);
    });
    const errors = new Map<string, Error>();
    let next = 0;
    const worker = async () => {
      while (next < due.length) {
        const [symbol, from] = due[next++];
        try {
          await this.update(symbol, from);
        } catch (e) {
          errors.set(symbol, e as Error);
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(MAX_PARALLEL, due.length) }, worker));
    return errors;
  }

  private update(symbol: string, from: number): Promise<Series> {
    let p = this.inflight.get(symbol);
    if (!p) {
      p = this.fetchMerged(symbol, from).finally(() => this.inflight.delete(symbol));
      this.inflight.set(symbol, p);
    }
    return p;
  }

  private async fetchMerged(symbol: string, from: number): Promise<Series> {
    const cached = this.mem.get(symbol);
    let series: Series;
    if (cached && cached.from <= from && cached.days.length) {
      // Incremental: only the tail.
      const tailFrom = Math.max(cached.from, cached.days[cached.days.length - 1] - OVERLAP_DAYS);
      const tail = await this.provider.history(symbol, tailFrom);
      let keep = cached.days.length;
      if (tail.days.length) while (keep > 0 && cached.days[keep - 1] >= tail.days[0]) keep--;
      if (restated(cached, keep, tail)) {
        series = await this.provider.history(symbol, Math.min(from, cached.from));
      } else {
        series = {
          ...tail,
          from: cached.from,
          days: cached.days.slice(0, keep).concat(tail.days),
          closes: cached.closes.slice(0, keep).concat(tail.closes),
          lastPrice: tail.lastPrice ?? cached.lastPrice,
        };
      }
    } else {
      series = await this.provider.history(symbol, Math.min(from, cached?.from ?? from));
    }
    this.mem.set(symbol, series);
    await this.storage.save(series).catch(() => undefined); // cache only: losing it costs a re-fetch
    return series;
  }
}

/**
 * Do the overlapping days (cached from index `keep` on) disagree with the fresh tail? The last
 * cached day is skipped: it may have been an intraday price, not a close.
 */
function restated(cached: Series, keep: number, tail: Series): boolean {
  for (let i = keep, j = 0; i < cached.days.length - 1 && j < tail.days.length; ) {
    if (cached.days[i] < tail.days[j]) i++;
    else if (cached.days[i] > tail.days[j]) j++;
    else {
      if (Math.abs(tail.closes[j] / cached.closes[i] - 1) > RESTATEMENT_TOLERANCE) return true;
      i++;
      j++;
    }
  }
  return false;
}
