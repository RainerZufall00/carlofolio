// Calendar days are plain integers (days since 1970-01-01). Every date comparison in the
// engine is an integer compare, and there is no time-of-day or timezone left to get wrong.

export const MS_PER_DAY = 86_400_000;
const SEC_PER_DAY = MS_PER_DAY / 1000;

export const dayFromYMD = (y: number, m: number, d: number): number => Date.UTC(y, m - 1, d) / MS_PER_DAY;

/** "2024-03-15" -> day number. */
export function dayFromISO(iso: string): number {
  return dayFromYMD(+iso.slice(0, 4), +iso.slice(5, 7), +iso.slice(8, 10));
}

export function isoFromDay(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

/** UTC calendar day of an epoch-ms timestamp. */
export const dayFromMs = (ms: number) => Math.floor(ms / MS_PER_DAY);

/** Today in the device's local calendar. */
export function today(): number {
  const n = new Date();
  return dayFromYMD(n.getFullYear(), n.getMonth() + 1, n.getDate());
}

const tzFormatters = new Map<string, Intl.DateTimeFormat>();

/**
 * Exchange-local calendar day of a Unix timestamp. Yahoo stamps daily bars with the session
 * open (XETRA ~07:00 UTC, FX 23:00/00:00 UTC), so the UTC date can be off by one.
 */
export function dayInTimezone(unixSeconds: number, timeZone: string | undefined): number {
  if (timeZone) {
    let fmt = tzFormatters.get(timeZone);
    if (!fmt) {
      try {
        fmt = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
      } catch {
        fmt = undefined;
      }
      if (fmt) tzFormatters.set(timeZone, fmt);
    }
    if (fmt) {
      // formatToParts instead of format(): locale date patterns differ between ICU versions.
      let y = 0, m = 0, d = 0;
      for (const p of fmt.formatToParts(unixSeconds * 1000)) {
        if (p.type === 'year') y = +p.value;
        else if (p.type === 'month') m = +p.value;
        else if (p.type === 'day') d = +p.value;
      }
      return dayFromYMD(y, m, d);
    }
  }
  return Math.floor(unixSeconds / SEC_PER_DAY);
}

/** Index of the first element >= x in an ascending array (arr.length if none). */
export function lowerBound(arr: ArrayLike<number>, x: number, lo = 0): number {
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

