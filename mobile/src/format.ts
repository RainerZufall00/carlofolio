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
export const fmtSignedEur = (v: number) => (v > 0 ? '+' : '') + eur.format(v);
export const fmtPct = (v: number) => `${pct.format(v)} %`;
export const fmtShares = (v: number) => num4.format(v);
/** Day number -> "15.03.2024". */
export const fmtDay = (day: number) => date.format(day * 86_400_000);
export const fmtMonth = (day: number) => dateShort.format(day * 86_400_000);
export const fmtTime = (ms: number) => dateTime.format(ms);
