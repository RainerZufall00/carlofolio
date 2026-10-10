export type PlanType = 'recurring' | 'one_time';

/** Where prices come from. Yahoo needs no key; keyed providers can travel along in a share code. */
export type ProviderConfig = { id: 'yahoo' } | { id: 'eodhd'; key: string };

/** One savings plan or one-off purchase. Ticker, currency and name are resolved once, when the plan is created. */
export interface Plan {
  id: string;
  isin: string;
  ticker: string;
  currency: string;
  name: string;
  amount: number;
  type: PlanType;
  /** ISO date. One-off: purchase date. Recurring: first possible execution. */
  start: string;
  /** Execution day of month 1-28 (recurring only). */
  day?: number;
  /** ISO date after which a recurring plan stops (optional). */
  end?: string;
  childId?: string;
}

export interface Child {
  id: string;
  name: string;
}

/** Everything that is stored and shared via QR code. Prices and transactions are always derived. */
export interface Depot {
  id: string;
  /** e.g. "Oma & Opa" */
  name: string;
  /** ISO 4217 code the plans are paid in; all values are shown in it. Absent = EUR. */
  currency?: string;
  children: Child[];
  plans: Plan[];
  /** Epoch ms of the last edit: tells an import whether a code is newer than what is stored. */
  updatedAt: number;
}

/** Daily closes of one symbol, in the symbol's own currency. */
export interface Series {
  symbol: string;
  /** Ascending day numbers (see dates.ts). */
  days: number[];
  closes: number[];
  /** Latest (possibly intraday) price. */
  lastPrice: number | null;
  /** First day the series was requested from: tells whether it covers an earlier start. */
  from: number;
  /** Epoch ms of the last successful fetch. */
  fetchedAt: number;
}

export interface Txn {
  planId: string;
  ticker: string;
  day: number;
  amount: number;
  shares: number;
  /** Per share, in the depot currency. */
  price: number;
}

export interface AssetStat {
  ticker: string;
  name: string;
  invested: number;
  value: number;
  shares: number;
  /** Current price in the depot currency. */
  price: number;
  returnAbs: number;
  returnPct: number;
}

/** Column-oriented chart data: one array per series instead of one object per day. */
export interface ChartData {
  days: number[];
  total: Float64Array;
  byTicker: Map<string, Float64Array>;
}

export interface PortfolioResult {
  childId: string | null;
  title: string;
  invested: number;
  value: number;
  returnAbs: number;
  returnPct: number;
  assets: AssetStat[];
  txns: Txn[];
  chart: ChartData | null;
}

export interface DepotResult {
  overall: PortfolioResult;
  children: PortfolioResult[];
  /** Oldest fetch time among the series used (epoch ms), 0 if none. */
  asOf: number;
  /** Plans whose prices could not be loaded. */
  missing: string[];
  /** Plans with scheduled purchases that have no price near their date (not counted). */
  unpriced: { plan: string; count: number }[];
}
