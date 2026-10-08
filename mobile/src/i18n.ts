// UI language: German on devices whose first language is German, English everywhere else.
// Texts stay next to where they are used: tr('Zurück', 'Back'). Two languages don't need
// more than that; iOS lists both in CFBundleLocalizations, so the per-app language setting
// in the iOS Settings app works too.

export type Lang = 'de' | 'en';

const preferred = globalThis.navigator?.languages?.[0] ?? globalThis.navigator?.language ?? '';

export let lang: Lang = /^de\b/i.test(preferred) ? 'de' : 'en';

/** Locale for numbers and dates: German, or the device's own locale (falls back to en-GB). */
export let locale = lang === 'de' ? 'de-DE' : supported(preferred) ? preferred : 'en-GB';

function supported(tag: string): boolean {
  try {
    return Intl.NumberFormat.supportedLocalesOf(tag).length > 0;
  } catch {
    return false;
  }
}

/** Tests pin the language; the app never changes it at runtime. */
export function setLang(l: Lang): void {
  lang = l;
  locale = l === 'de' ? 'de-DE' : 'en-GB';
}

export const tr = (de: string, en: string): string => (lang === 'de' ? de : en);
