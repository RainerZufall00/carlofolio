// Persistence. App state (depots, mode, PIN) is a few KB of JSON in Preferences, which iOS
// and Android include in the device backup. Price series go to the cache directory: they
// are re-downloadable, so they stay out of backups.

import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import type { SeriesStorage } from './priceStore';
import type { Depot, ProviderConfig, Series } from './types';

export type Mode = 'parent' | 'viewer';

export interface AppState {
  v: 1;
  mode: Mode | null;
  depots: Depot[];
  /** SHA-256 of salt+PIN guarding the parent mode on a grandparent's phone (not a security boundary). */
  pin: { salt: string; hash: string; /** Digits; missing for PINs from older versions (4–8). */ len?: number } | null;
  /** Price source; a key is stored here in app storage (it is a market-data key, not a secret of the user). */
  provider: ProviderConfig;
}

const STATE_KEY = 'state';
export const EMPTY_STATE: AppState = { v: 1, mode: null, depots: [], pin: null, provider: { id: 'yahoo' } };

export async function loadState(): Promise<AppState> {
  const { value } = await Preferences.get({ key: STATE_KEY });
  if (!value) return EMPTY_STATE;
  try {
    const s = JSON.parse(value) as AppState;
    return s?.v === 1 ? { ...EMPTY_STATE, ...s } : EMPTY_STATE;
  } catch {
    return EMPTY_STATE;
  }
}

export const saveState = (s: AppState) => Preferences.set({ key: STATE_KEY, value: JSON.stringify(s) });

/** Price series as JSON files in the cache directory, one folder per provider. */
export function fileSeriesStorage(dir: string): SeriesStorage {
  let dirReady: Promise<unknown> | undefined;
  const path = (symbol: string) => `${dir}/${encodeURIComponent(symbol)}.json`;
  return {
    async load(symbol) {
      try {
        const { data } = await Filesystem.readFile({ path: path(symbol), directory: Directory.Cache, encoding: Encoding.UTF8 });
        const s = JSON.parse(data as string) as Series;
        return Array.isArray(s.days) && s.days.length === s.closes.length ? s : null;
      } catch {
        return null;
      }
    },
    async save(series) {
      // Create the folder once: parallel writeFile({recursive}) calls race on creating it.
      dirReady ??= Filesystem.mkdir({ path: dir, directory: Directory.Cache, recursive: true }).catch(() => undefined);
      await dirReady;
      await Filesystem.writeFile({ path: path(series.symbol), directory: Directory.Cache, encoding: Encoding.UTF8, data: JSON.stringify(series) });
    },
  };
}

export function memorySeriesStorage(): SeriesStorage {
  const m = new Map<string, Series>();
  return { load: async (s) => m.get(s) ?? null, save: async (s) => void m.set(s.symbol, s) };
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pin));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Short random id (base36, uniform: bytes >= 252 are redrawn to avoid modulo bias). */
export function newId(len = 10): string {
  let id = '';
  while (id.length < len) {
    for (const b of crypto.getRandomValues(new Uint8Array(len))) if (b < 252 && id.length < len) id += (b % 36).toString(36);
  }
  return id;
}
