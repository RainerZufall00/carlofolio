import { Capacitor } from '@capacitor/core';
import { PriceStore } from './core/priceStore';
import { fileSeriesStorage } from './core/storage';
import { YahooProvider } from './core/yahoo';

const native = Capacitor.isNativePlatform();

export const provider = new YahooProvider(
  (url, init) => fetch(url, init),
  native
    ? { q1: 'https://query1.finance.yahoo.com', q2: 'https://query2.finance.yahoo.com' }
    : { q1: '/yq1', q2: '/yq2' }, // Vite dev proxy (vite.config.ts)
  native ? { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' } : {},
);

export const prices = new PriceStore(provider, fileSeriesStorage);
