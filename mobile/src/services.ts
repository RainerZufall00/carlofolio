// The active price source. Swapped when the parent changes the data source in the settings,
// or for the demo; components read services.prices / services.provider at call time.

import { Capacitor } from '@capacitor/core';
import { DemoProvider } from './core/demo';
import { EodhdProvider } from './core/eodhd';
import { PriceStore } from './core/priceStore';
import type { PriceProvider } from './core/provider';
import { fileSeriesStorage, memorySeriesStorage } from './core/storage';
import type { ProviderConfig } from './core/types';
import { YahooProvider } from './core/yahoo';

const native = Capacitor.isNativePlatform();
const fetchFn = (url: string, init?: RequestInit) => fetch(url, init);

export type ServiceConfig = ProviderConfig | { id: 'demo' };

function build(cfg: ServiceConfig): { provider: PriceProvider; prices: PriceStore } {
  let provider: PriceProvider;
  switch (cfg.id) {
    case 'demo':
      provider = new DemoProvider();
      return { provider, prices: new PriceStore(provider, memorySeriesStorage()) };
    case 'eodhd':
      provider = new EodhdProvider(fetchFn, native ? 'https://eodhd.com/api' : '/eod/api', cfg.key);
      return { provider, prices: new PriceStore(provider, fileSeriesStorage('prices-eodhd')) };
    case 'yahoo':
      provider = new YahooProvider(
        fetchFn,
        native
          ? { q1: 'https://query1.finance.yahoo.com', q2: 'https://query2.finance.yahoo.com' }
          : { q1: '/yq1', q2: '/yq2' }, // Vite dev proxy (vite.config.ts)
        native ? { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' } : {},
      );
      return { provider, prices: new PriceStore(provider, fileSeriesStorage('prices')) };
  }
}

export const configKey = (cfg: ServiceConfig) => (cfg.id === 'eodhd' ? `eodhd:${cfg.key}` : cfg.id);

let current = 'yahoo';
export const services = build({ id: 'yahoo' });

/** Switches the price source (no-op if unchanged). */
export function configure(cfg: ServiceConfig): void {
  const key = configKey(cfg);
  if (key === current) return;
  current = key;
  Object.assign(services, build(cfg));
}

/** A throwaway provider, e.g. to test a key before saving it. */
export const providerFor = (cfg: ProviderConfig) => build(cfg).provider;
