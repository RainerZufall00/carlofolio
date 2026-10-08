import { dayFromISO, MS_PER_DAY } from './core/dates';
import type { Plan } from './core/types';
import { locale, tr } from './i18n';

// Formatters are created once: constructing Intl objects is far more expensive than using them.
const eur = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
const eur0 = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const pct = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: 'exceptZero' });
const num4 = new Intl.NumberFormat(locale, { maximumFractionDigits: 4 });
const date = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const dateShort = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' });
const dateTime = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export const fmtEur = (v: number) => eur.format(v);
export const fmtEur0 = (v: number) => eur0.format(v);
export const fmtPct = (v: number) => pct.format(v / 100);
export const fmtShares = (v: number) => num4.format(v);
export const fmtNum = (v: number) => v.toLocaleString(locale);
/** Day number -> "15.03.2024" (German) / "15/03/2024" (en-GB). */
export const fmtDay = (day: number) => date.format(day * MS_PER_DAY);
export const fmtMonth = (day: number) => dateShort.format(day * MS_PER_DAY);
export const fmtTime = (ms: number) => dateTime.format(ms);

/** "50,00 € monatlich am 1. · seit 01.03.2019 bis …" / "1.000,00 € einmalig am 15.10.2022" (and English). */
export function describePlan(p: Plan): string {
  const start = fmtDay(dayFromISO(p.start));
  if (p.type === 'one_time') return tr(`${fmtEur(p.amount)} einmalig am ${start}`, `${fmtEur(p.amount)} once on ${start}`);
  const end = p.end ? fmtDay(dayFromISO(p.end)) : '';
  return tr(
    `${fmtEur(p.amount)} monatlich am ${p.day}. · seit ${start}${end ? ` bis ${end}` : ''}`,
    `${fmtEur(p.amount)} monthly on day ${p.day} · since ${start}${end ? ` until ${end}` : ''}`,
  );
}
