import { dayFromISO, MS_PER_DAY } from './core/dates';
import type { Plan } from './core/types';
import { locale, tr } from './i18n';

// Formatters are created once: constructing Intl objects is far more expensive than using them.
const pct = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: 'exceptZero' });
const num4 = new Intl.NumberFormat(locale, { maximumFractionDigits: 4 });
const date = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const dateShort = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' });
const dateTime = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

// One pair of money formatters per currency, created on first use.
const money = new Map<string, { full: Intl.NumberFormat; whole: Intl.NumberFormat }>();
function moneyFor(currency = 'EUR') {
  let m = money.get(currency);
  if (!m) {
    m = {
      full: new Intl.NumberFormat(locale, { style: 'currency', currency }),
      whole: new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }),
    };
    money.set(currency, m);
  }
  return m;
}

/** "1.234,56 €" / "£1,234.56" in the given currency (default EUR). */
export const fmtMoney = (v: number, currency?: string) => moneyFor(currency).full.format(v);
export const fmtMoney0 = (v: number, currency?: string) => moneyFor(currency).whole.format(v);
export const fmtPct = (v: number) => pct.format(v / 100);
export const fmtShares = (v: number) => num4.format(v);
export const fmtNum = (v: number) => v.toLocaleString(locale);
/** Day number -> "15.03.2024" (German) / "15/03/2024" (en-GB). */
export const fmtDay = (day: number) => date.format(day * MS_PER_DAY);
export const fmtMonth = (day: number) => dateShort.format(day * MS_PER_DAY);
export const fmtTime = (ms: number) => dateTime.format(ms);

/** "50,00 € monatlich am 1. · seit 01.03.2019 bis …" / "1.000,00 € einmalig am 15.10.2022" (and English). */
export function describePlan(p: Plan, currency?: string): string {
  const start = fmtDay(dayFromISO(p.start));
  const amount = fmtMoney(p.amount, currency);
  if (p.type === 'one_time') return tr(`${amount} einmalig am ${start}`, `${amount} once on ${start}`);
  const end = p.end ? fmtDay(dayFromISO(p.end)) : '';
  return tr(
    `${amount} monatlich am ${p.day}. · seit ${start}${end ? ` bis ${end}` : ''}`,
    `${amount} monthly on day ${p.day} · since ${start}${end ? ` until ${end}` : ''}`,
  );
}
