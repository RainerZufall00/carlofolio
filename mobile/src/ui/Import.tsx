import { useEffect, useState } from 'react';
import { decodeDepot } from '../core/codec';
import { dayFromISO } from '../core/dates';
import type { Depot } from '../core/types';
import { fmtDay, fmtEur, fmtTime } from '../format';
import { useNav, useStore } from '../state';
import { Header } from './common';

export function Import({ code }: { code: string }) {
  const nav = useNav();
  const { state, update } = useStore();
  const [depot, setDepot] = useState<Depot | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    decodeDepot(code).then(setDepot, (e) => setError((e as Error).message));
  }, [code]);

  const existing = depot && state.depots.find((d) => d.id === depot.id);

  const accept = () => {
    if (!depot) return;
    // Keep the code's updatedAt: it identifies which version this device holds.
    update((s) => ({
      ...s,
      mode: s.mode ?? 'viewer',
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
      {depot && (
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
          <button className="btn primary block big" onClick={accept}>
            {existing ? 'Depot aktualisieren' : 'Depot übernehmen'}
          </button>
        </>
      )}
    </div>
  );
}
