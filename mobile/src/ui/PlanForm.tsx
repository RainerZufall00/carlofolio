// Add or edit one savings plan / one-off purchase. The ISIN is resolved to a listing here,
// once, so viewer devices never need the search endpoint.

import { Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { isoFromDay, today } from '../core/dates';
import { DEMO_ISINS } from '../core/demo';
import { isIsin, type Listing } from '../core/provider';
import { newId } from '../core/storage';
import type { Depot, Plan, PlanType } from '../core/types';
import { fmtEur } from '../format';
import { services } from '../services';
import { useNav, useStore } from '../state';
import { Field, Header, Segmented } from './common';

// Local calendar day: toISOString() would be UTC and prefill yesterday after midnight.
const isoToday = () => isoFromDay(today());

export function PlanForm({ depot, plan }: { depot: Depot; plan: Plan | null }) {
  const nav = useNav();
  const { saveDepot, demo } = useStore();

  const [query, setQuery] = useState(plan?.isin || plan?.ticker || '');
  const [listings, setListings] = useState<Listing[]>([]);
  const [listing, setListing] = useState<Listing | null>(
    plan ? { symbol: plan.ticker, name: plan.name, currency: plan.currency, exchange: '', price: null } : null,
  );
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const [name, setName] = useState(plan?.name ?? '');
  const [amount, setAmount] = useState(plan ? String(plan.amount).replace('.', ',') : '50');
  const [type, setType] = useState<PlanType>(plan?.type ?? 'recurring');
  const [start, setStart] = useState(plan?.start ?? isoToday());
  const [day, setDay] = useState(plan?.day ?? 1);
  const [end, setEnd] = useState(plan?.end ?? '');
  const [childId, setChildId] = useState(plan?.childId ?? '');

  const search = async () => {
    setSearching(true);
    setSearchError('');
    try {
      const found = await services.provider.resolve(query);
      setListings(found);
      if (found.length) pick(found[0]);
      else setSearchError('Nichts gefunden. Bitte ISIN oder Börsenkürzel prüfen.');
    } catch (e) {
      setSearchError((e as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const pick = (l: Listing) => {
    setListing(l);
    if (!plan || !name || name === listing?.name) setName(l.name);
  };

  // "1.000,50" (German) and "12.5" both work.
  const amountNum = Number(amount.includes(',') ? amount.replace(/\./g, '').replace(',', '.') : amount);
  const valid = listing && amountNum > 0 && amountNum <= 1e9 && /^\d{4}-\d{2}-\d{2}$/.test(start) && (!end || end >= start);

  const save = () => {
    if (!valid) return;
    const next: Plan = {
      id: plan?.id ?? newId(6),
      isin: isIsin(query.trim().toUpperCase()) ? query.trim().toUpperCase() : (plan?.isin ?? ''),
      ticker: listing.symbol,
      currency: listing.currency,
      name: name.trim() || listing.name,
      amount: Math.round(amountNum * 100) / 100,
      type,
      start,
    };
    if (type === 'recurring') {
      next.day = day;
      if (end) next.end = end;
    }
    if (childId) next.childId = childId;
    const plans = plan ? depot.plans.map((p) => (p.id === plan.id ? next : p)) : [...depot.plans, next];
    saveDepot({ ...depot, plans });
    nav.back();
  };

  const remove = () => {
    if (!plan || !confirm(`„${plan.name}“ löschen?`)) return;
    saveDepot({ ...depot, plans: depot.plans.filter((p) => p.id !== plan.id) });
    nav.back();
  };

  return (
    <div className="screen narrow">
      <Header title={plan ? 'Sparplan bearbeiten' : 'Neuer Sparplan'} />

      <section className="card">
        <Field label="ISIN oder Börsenkürzel" hint={demo ? `Demo: ${DEMO_ISINS.join(', ')}` : 'z. B. IE00B4L5Y983'}>
          <div className="inline">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && search()}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              placeholder="ISIN"
            />
            <button className="btn" onClick={search} disabled={searching || !query.trim()} aria-label="Suchen">
              <Search size={18} /> {searching ? '…' : 'Suchen'}
            </button>
          </div>
        </Field>
        {searchError && <div className="error small">{searchError}</div>}
        {listings.length > 1 && (
          <ul className="list options" role="radiogroup" aria-label="Börse">
            {listings.map((l) => (
              <li key={l.symbol}>
                <button className={`row ${listing?.symbol === l.symbol ? 'selected' : ''}`} role="radio" aria-checked={listing?.symbol === l.symbol} onClick={() => pick(l)}>
                  <div className="row-main">
                    <div className="row-title">{l.exchange || l.symbol}</div>
                    <div className="row-sub">
                      {l.symbol} · {l.currency}
                    </div>
                  </div>
                  {l.price != null && <div className="row-end row-sub">{l.price.toLocaleString('de-DE')} {l.currency}</div>}
                </button>
              </li>
            ))}
          </ul>
        )}
        {listing && (
          <div className="resolved">
            <strong>{listing.symbol}</strong> · {listing.currency}
            {listing.currency !== 'EUR' && ' (wird in Euro umgerechnet)'}
          </div>
        )}
        <Field label="Anzeigename">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Weltweit (MSCI World)" maxLength={120} />
        </Field>
      </section>

      <section className="card">
        <Segmented<PlanType>
          label="Art"
          value={type}
          onChange={setType}
          options={[
            { value: 'recurring', label: 'Monatlicher Sparplan' },
            { value: 'one_time', label: 'Einmalkauf' },
          ]}
        />
        <Field label={type === 'recurring' ? 'Betrag pro Monat (€)' : 'Betrag (€)'}>
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label={type === 'recurring' ? 'Erste Ausführung ab' : 'Kaufdatum'} hint={type === 'one_time' ? 'Fällt der Tag aufs Wochenende, zählt der nächste Handelstag.' : undefined}>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        {type === 'recurring' && (
          <>
            <Field label="Ausführungstag im Monat" hint="1.–28.; an Wochenenden/Feiertagen der nächste Handelstag">
              <select value={day} onChange={(e) => setDay(+e.target.value)}>
                {Array.from({ length: 28 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1}.
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Beendet am (optional)">
              <input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          </>
        )}
        {depot.children.length > 0 && (
          <Field label="Für">
            <select value={childId} onChange={(e) => setChildId(e.target.value)}>
              <option value="">— kein bestimmtes Kind —</option>
              {depot.children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        )}
      </section>

      <button className="btn primary block" onClick={save} disabled={!valid}>
        {plan ? 'Speichern' : `Hinzufügen${amountNum > 0 ? ` (${fmtEur(amountNum)}${type === 'recurring' ? '/Monat' : ''})` : ''}`}
      </button>
      {!listing && <p className="muted small center">Zuerst das Wertpapier über die ISIN suchen.</p>}
      {plan && (
        <button className="btn danger block" onClick={remove}>
          <Trash2 size={18} /> Löschen
        </button>
      )}
    </div>
  );
}
