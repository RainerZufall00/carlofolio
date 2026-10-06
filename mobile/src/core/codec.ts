// Depot <-> QR/link payload.
//
// Format v1: positional JSON arrays (no key names), dates as day numbers, then deflate-raw
// (built-in CompressionStream, no library) and base64url. Prefix "z1." = compressed,
// "j1." = uncompressed fallback for engines without CompressionStream.
// A payload arrives from a camera or a chat message, so decode validates every field.
// Optional 7th element: the sender's price provider incl. API key ([id, key]).

import { dayFromISO, isoFromDay } from './dates';
import type { Child, Depot, Plan, ProviderConfig } from './types';

export interface Shared {
  depot: Depot;
  /** Provider the sender shared along (never 'yahoo': that is the default anyway). */
  provider: Exclude<ProviderConfig, { id: 'yahoo' }> | null;
}
const VERSION = 1;

export class CodecError extends Error {}

type PlanTuple = [string, string, string, string, string, number, 0 | 1, number, number, number, number];
type DepotTuple = [number, string, string, number, [string, string][], PlanTuple[], ...[string, string][]];

function toTuple(d: Depot, provider?: ProviderConfig): DepotTuple {
  const childIdx = new Map(d.children.map((c, i) => [c.id, i]));
  const tuple: DepotTuple = [
    VERSION,
    d.id,
    d.name,
    Math.floor(d.updatedAt / 1000),
    d.children.map((c) => [c.id, c.name]),
    d.plans.map((p) => [
      p.id,
      p.isin,
      p.ticker,
      p.currency,
      p.name,
      p.amount,
      p.type === 'one_time' ? 1 : 0,
      dayFromISO(p.start),
      p.day ?? 0,
      p.end ? dayFromISO(p.end) : 0,
      p.childId != null ? (childIdx.get(p.childId) ?? -1) : -1,
    ]),
  ];
  if (provider && provider.id !== 'yahoo') tuple.push([provider.id, provider.key]);
  return tuple;
}

const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const isInt = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

const DAY_MIN = dayFromISO('1990-01-01');
const DAY_MAX = dayFromISO('2100-01-01');
/** Ids end up in route paths: letters, digits, '-' and '_' only. */
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const SYMBOL_RE = /^[A-Za-z0-9.^=\-]{1,20}$/;

function bad(what: string): never {
  throw new CodecError(`Ungültiger Code (${what})`);
}

function fromTuple(t: unknown): Shared {
  if (!Array.isArray(t)) bad('Aufbau');
  const [v, id, name, updated, children, plans, prov] = t as unknown[];
  if (typeof v === 'number' && v > VERSION) {
    throw new CodecError('Dieser Code stammt aus einer neueren App-Version. Bitte die App aktualisieren.');
  }
  if (v !== VERSION || t.length < 6) bad('Aufbau');
  if (!isStr(id, 40) || !ID_RE.test(id)) bad('ID');
  if (!isStr(name, 80)) bad('Name');
  if (!isInt(updated, 0, 4_102_444_800)) bad('Datum');
  if (!Array.isArray(children) || children.length > 20) bad('Kinder');
  if (!Array.isArray(plans) || plans.length > 100) bad('Sparpläne');

  const seen = new Set<string>();
  const unique = (id: string, what: string) => {
    if (seen.has(id)) bad(what);
    seen.add(id);
  };
  const kids: Child[] = (children as unknown[]).map((c) => {
    if (!Array.isArray(c) || !isStr(c[0], 40) || !ID_RE.test(c[0]) || !isStr(c[1], 60)) bad('Kind');
    unique(`k:${c[0]}`, 'Kind');
    return { id: c[0], name: c[1] };
  });
  const parsed: Plan[] = (plans as unknown[]).map((p) => {
    if (!Array.isArray(p) || p.length < 11) bad('Sparplan');
    const [pid, isin, ticker, currency, pname, amount, type, start, day, end, child] = p as unknown[];
    if (!isStr(pid, 40) || !ID_RE.test(pid) || !isStr(isin, 20) || !isStr(pname, 120)) bad('Sparplan');
    if (!isStr(ticker, 20) || !SYMBOL_RE.test(ticker)) bad('Ticker');
    if (!isStr(currency, 5) || !/^[A-Za-z]{3}$/.test(currency)) bad('Währung');
    if (typeof amount !== 'number' || !(amount > 0) || amount > 1e9) bad('Betrag');
    if (type !== 0 && type !== 1) bad('Typ');
    if (!isInt(start, DAY_MIN, DAY_MAX)) bad('Startdatum');
    if (!isInt(day, 0, 28)) bad('Ausführungstag');
    if (end !== 0 && !isInt(end, DAY_MIN, DAY_MAX)) bad('Enddatum');
    if (!isInt(child, -1, kids.length - 1)) bad('Kind-Zuordnung');
    unique(`p:${pid}`, 'Sparplan');
    const plan: Plan = {
      id: pid,
      isin,
      ticker,
      currency,
      name: pname,
      amount,
      type: type === 1 ? 'one_time' : 'recurring',
      start: isoFromDay(start),
    };
    if (type === 0) plan.day = day || 1;
    if (end) plan.end = isoFromDay(end as number);
    if (child >= 0) plan.childId = kids[child].id;
    return plan;
  });
  let provider: Shared['provider'] = null;
  if (prov !== undefined) {
    if (!Array.isArray(prov) || prov[0] !== 'eodhd' || !isStr(prov[1], 128) || !/^[A-Za-z0-9._-]+$/.test(prov[1])) bad('Datenquelle');
    provider = { id: 'eodhd', key: prov[1] };
  }
  return { depot: { id, name, children: kids, plans: parsed, updatedAt: updated * 1000 }, provider };
}

// --- base64url ---------------------------------------------------------------------------

function toB64url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const MAX_PAYLOAD = 64 * 1024; // decompressed; a real depot is < 5 KB
/** Encoded length limit, checked before decoding anything (a real link is < 1 KB). */
const MAX_CODE_CHARS = 16_000;

/** Runs bytes through a (de)compression stream, aborting once the output exceeds `limit`. */
async function pipe(bytes: Uint8Array, stream: GenericTransformStream, limit = Infinity): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(stream as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)
    .getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      // A decompression bomb: stop inflating instead of materializing it.
      await reader.cancel().catch(() => undefined);
      throw new CodecError('Der Code ist zu groß.');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

// --- public API ----------------------------------------------------------------------------

/** Compact payload ("z1.…"), optionally carrying the sender's provider config. */
export async function encodeDepot(depot: Depot, provider?: ProviderConfig): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(toTuple(depot, provider)));
  if (typeof CompressionStream !== 'undefined') {
    return 'z1.' + toB64url(await pipe(json, new CompressionStream('deflate-raw')));
  }
  return 'j1.' + toB64url(json);
}

/** Accepts a bare payload, a carlofolio:// or https://…#payload link, or text containing one. */
export async function decodeShare(input: string): Promise<Shared> {
  const m = /(?:^|[?&]d=|#|\s)([zj]1\.[A-Za-z0-9_-]+)/.exec(input.trim());
  if (!m) throw new CodecError('Das ist kein CarloFolio-Code.');
  const [kind, data] = [m[1][0], m[1].slice(3)];
  if (data.length > MAX_CODE_CHARS) throw new CodecError('Der Code ist zu groß.');
  let bytes: Uint8Array;
  try {
    bytes = fromB64url(data);
    if (kind === 'z') {
      if (typeof DecompressionStream === 'undefined') {
        throw new CodecError('Dieses Gerät kann den Code nicht lesen. Bitte das Betriebssystem aktualisieren.');
      }
      bytes = await pipe(bytes, new DecompressionStream('deflate-raw'), MAX_PAYLOAD);
    }
  } catch (e) {
    if (e instanceof CodecError) throw e;
    throw new CodecError('Der Code ist beschädigt oder unvollständig.');
  }
  if (bytes.length > MAX_PAYLOAD) throw new CodecError('Der Code ist zu groß.');
  let tuple: unknown;
  try {
    tuple = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new CodecError('Der Code ist beschädigt oder unvollständig.');
  }
  return fromTuple(tuple);
}
