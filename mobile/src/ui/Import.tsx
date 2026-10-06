import { useEffect, useState } from 'react';
import { decodeShare, type Shared } from '../core/codec';
import { dayFromISO } from '../core/dates';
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
  // A shared API key is adopted only if this device still uses the default source.
  const adoptProvider = shared?.provider && state.provider.id === 'yahoo' ? shared.provider : null;
  const keepOwnProvider = shared?.provider && state.provider.id !== 'yahoo' && !adoptProvider;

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
                : 'Das vorhandene Depot wird durch diesen neueren Stand ersetzt.'}
            </div>
          )}
          {adoptProvider && (
            <div className="banner">Kurse kommen künftig über EODHD mit dem API-Schlüssel aus dem Code (änderbar in den Einstellungen).</div>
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
