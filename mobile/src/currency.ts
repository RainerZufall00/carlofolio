// Depot currencies: the ones offered in the editor, the default for a new depot (from the
// device region) and their display names. Yahoo has FX pairs between all of them.

import { locale } from './i18n';

export const CURRENCIES = [
  'EUR', 'USD', 'GBP', 'CHF', 'CAD', 'AUD', 'NZD', 'JPY', 'SEK', 'NOK',
  'DKK', 'PLN', 'CZK', 'HUF', 'SGD', 'HKD', 'ZAR', 'INR', 'MXN', 'BRL',
];

const EURO_AREA = 'AT BE HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES AD MC SM VA ME XK'.split(' ');
const BY_REGION: Record<string, string> = {
  US: 'USD', GB: 'GBP', CH: 'CHF', LI: 'CHF', CA: 'CAD', AU: 'AUD', NZ: 'NZD', JP: 'JPY', SE: 'SEK',
  NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', SG: 'SGD', HK: 'HKD', ZA: 'ZAR', IN: 'INR',
  MX: 'MXN', BR: 'BRL',
};

/** Currency for a region code ("DE" -> EUR, "GB" -> GBP); EUR for regions not in the list. */
export function currencyForRegion(region: string | undefined): string {
  const r = (region ?? '').toUpperCase();
  return EURO_AREA.includes(r) ? 'EUR' : (BY_REGION[r] ?? 'EUR');
}

/** Region of the device's preferred locale ("en-GB" -> GB, "de" -> DE via likely subtags). */
function deviceRegion(): string | undefined {
  const tag = globalThis.navigator?.languages?.[0] ?? globalThis.navigator?.language;
  if (!tag) return undefined;
  try {
    return new Intl.Locale(tag).maximize().region;
  } catch {
    return undefined;
  }
}

/** Currency of a new depot: the one of the device region. */
export const defaultCurrency = () => currencyForRegion(deviceRegion());

const names = (() => {
  try {
    return new Intl.DisplayNames(locale, { type: 'currency' });
  } catch {
    return null;
  }
})();

/** "Euro", "US-Dollar" / "British Pound" (falls back to the code). */
export const currencyName = (code: string) => names?.of(code) ?? code;

/** Short symbol for labels: "€", "$", "£", "CHF". */
export function currencySymbol(code: string): string {
  try {
    const parts = new Intl.NumberFormat(locale, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? code;
  } catch {
    return code;
  }
}
