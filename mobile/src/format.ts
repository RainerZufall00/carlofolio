import { dayFromISO, MS_PER_DAY } from './core/dates';
import type { Plan } from './core/types';

// Formatters are created once: constructing Intl objects is far more expensive than using them.
const eur = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const eur0 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const pct = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: 'exceptZero' });
const num4 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 4 });
const date = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const dateShort = new Intl.DateTimeFormat('de-DE', { month: 'short', year: '2-digit', timeZone: 'UTC' });
const dateTime = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export const fmtEur = (v: number) => eur.format(v);
export const fmtEur0 = (v: number) => eur0.format(v);
export const fmtPct = (v: number) => `${pct.format(v)} %`;
export const fmtShares = (v: number) => num4.format(v);
/** Day number -> "15.03.2024". */
export const fmtDay = (day: number) => date.format(day * MS_PER_DAY);
export const fmtMonth = (day: number) => dateShort.format(day * MS_PER_DAY);
export const fmtTime = (ms: number) => dateTime.format(ms);

/** "50,00 € monatlich am 1. · seit 01.03.2019 bis …" / "1.000,00 € einmalig am 15.10.2022". */
export function describePlan(p: Plan): string {
  const start = fmtDay(dayFromISO(p.start));
  if (p.type === 'one_time') return `${fmtEur(p.amount)} einmalig am ${start}`;
  return `${fmtEur(p.amount)} monatlich am ${p.day}. · seit ${start}${p.end ? ` bis ${fmtDay(dayFromISO(p.end))}` : ''}`;
}
