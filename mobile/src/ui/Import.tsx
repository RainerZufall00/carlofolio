import { useEffect, useState } from 'react';
import { decodeShare, type Shared } from '../core/codec';
import { dayFromISO } from '../core/dates';
import type { Depot } from '../core/types';
import { fmtDay, fmtEur, fmtTime } from '../format';
import { useNav, useStore } from '../state';
import { Header } from './common';

export function Import({ code }: { code: string }) {
  const nav = useNav();
  const { state, update, demo, endDemo } = useStore();
  const [shared, setShared] = useState<Shared | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    decodeShare(code).then(setShared, (e) => setError((e as Error).message));
  }, [code]);

  const depot = shared?.depot;
  const existing = depot && state.depots.find((d) => d.id === depot.id);
  // A shared API key is offered only if this device still uses the default source, and only
  // adopted when ticked: a crafted link must not silently reroute this device's price requests.
  const offeredProvider = shared?.provider && state.provider.id === 'yahoo' ? shared.provider : null;
  const keepOwnProvider = shared?.provider && state.provider.id !== 'yahoo';
  const [takeProvider, setTakeProvider] = useState(false);
  const adoptProvider = takeProvider ? offeredProvider : null;
  const changes = existing && depot ? diffPlans(existing, depot) : [];

  const accept = () => {
    if (!depot) return;
    // Keep the code's updatedAt: it identifies which version this device holds.
    update((s) => ({
      ...s,
      mode: s.mode ?? 'viewer',
      provider: adoptProvider ?? s.provider,
      depots: existing ? s.depots.map((d) => (d.id === depot.id ? depot : d)) : [...s.depots, depot],
    }));
    nav.reset({ name: 'home' });
    if (state.mode === 'parent' || state.depots.length > (existing ? 1 : 0)) nav.push({ name: 'depot', id: depot.id });
  };

  return (
    <div className="screen narrow">
      <Header title="Depot übernehmen" />
      {error && (
        <section className="card">
          <p className="error">{error}</p>
          <button className="btn block" onClick={() => nav.replace({ name: 'scan' })}>
            Erneut scannen
          </button>
        </section>
      )}
      {depot && demo && (
        <section className="card">
          <p>Im Demo-Modus können keine echten Depots übernommen werden.</p>
          <button className="btn primary block" onClick={endDemo}>
            Demo beenden
          </button>
          <p className="muted small">Danach den Code erneut scannen oder den Link erneut öffnen.</p>
        </section>
      )}
      {depot && !demo && (
        <>
          <section className="card">
            <h2>{depot.name || 'Depot'}</h2>
            {depot.children.length > 0 && <p className="muted">Für {depot.children.map((c) => c.name).join(', ')}</p>}
            <ul className="list">
              {depot.plans.map((p) => (
                <li key={p.id} className="row static">
                  <div className="row-main">
                    <div className="row-title">{p.name}</div>
                    <div className="row-sub">
                      {p.type === 'recurring' ? `${fmtEur(p.amount)} monatlich seit ${fmtDay(dayFromISO(p.start))}` : `${fmtEur(p.amount)} am ${fmtDay(dayFromISO(p.start))}`}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          {existing && (
            <div className="banner">
              {existing.updatedAt > depot.updatedAt
                ? `Achtung: Dieser Code (${fmtTime(depot.updatedAt)}) ist älter als das gespeicherte Depot (${fmtTime(existing.updatedAt)}).`
                : 'Das vorhandene Depot wird durch diesen Stand ersetzt.'}
              {changes.length > 0 ? (
                <ul className="changes">
                  {changes.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              ) : (
                ' An den Sparplänen ändert sich nichts.'
              )}
            </div>
          )}
          {offeredProvider && (
            <section className="card">
              <label className="check">
                <input type="checkbox" checked={takeProvider} onChange={(e) => setTakeProvider(e.target.checked)} />
                <span>
                  <strong>Datenquelle übernehmen (EODHD-Schlüssel)</strong>
                  <span className="muted small block">
                    Der Code enthält einen API-Schlüssel. Nur ankreuzen, wenn du den Absender kennst: Die Kurse würden dann über sein
                    EODHD-Konto geladen. Ohne Haken bleibt es bei Yahoo Finance.
                  </span>
                </span>
              </label>
            </section>
          )}
          {keepOwnProvider && <div className="banner">Der API-Schlüssel im Code wird ignoriert: Dieses Gerät hat schon einen eigenen.</div>}
          <button className="btn primary block big" onClick={accept}>
            {existing ? 'Depot aktualisieren' : 'Depot übernehmen'}
          </button>
        </>
      )}
    </div>
  );
}

/** What an update changes, one line per affected plan (shown before replacing a stored depot). */
function diffPlans(before: Depot, after: Depot): string[] {
  const out: string[] = [];
  const old = new Map(before.plans.map((p) => [p.id, p]));
  for (const p of after.plans) {
    const o = old.get(p.id);
    old.delete(p.id);
    if (!o) out.push(`Neu: ${p.name} (${fmtEur(p.amount)})`);
    else if (o.amount !== p.amount) out.push(`${p.name}: ${fmtEur(o.amount)} → ${fmtEur(p.amount)}`);
    else if (o.ticker !== p.ticker || o.type !== p.type || o.start !== p.start || o.day !== p.day || o.end !== p.end || o.childId !== p.childId || o.name !== p.name) {
      out.push(`Geändert: ${p.name}`);
    }
  }
  for (const o of old.values()) out.push(`Entfernt: ${o.name}`);
  return out;
}
