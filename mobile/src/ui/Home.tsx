import { ChevronRight, Plus, ScanLine, Settings } from 'lucide-react';
import { useMemo } from 'react';
import { today } from '../core/dates';
import { computeDepot } from '../core/engine';
import { newId } from '../core/storage';
import { fmtEur } from '../format';
import { services } from '../services';
import { useNav, usePrices, useStore } from '../state';
import { Delta, Header } from './common';
import { DepotView } from './DepotView';
import { PullToRefresh } from './PullToRefresh';

export function Home() {
  const { state } = useStore();
  if (state.mode === 'viewer' && state.depots.length === 1) return <DepotView depot={state.depots[0]} />;
  return <DepotList />;
}

function DepotList() {
  const nav = useNav();
  const { state, saveDepot } = useStore();
  const { version, refresh } = usePrices();
  const parent = state.mode === 'parent';

  // Totals only (no charts): cheap even for many depots.
  // `version` changes whenever the price store gets new data.
  const summaries = useMemo(() => {
    const t = today();
    return new Map(state.depots.map((d) => [d.id, computeDepot(d, services.prices.get, t, false).overall]));
  }, [state.depots, version]);

  const total = [...summaries.values()].reduce((s, p) => s + p.value, 0);

  const addDepot = () => {
    const id = newId();
    saveDepot({ id, name: '', children: [], plans: [], updatedAt: Date.now() });
    nav.push({ name: 'edit', id });
  };

  return (
    <PullToRefresh onRefresh={() => refresh(true)}>
      <Header
        title={parent ? 'Familien-Depots' : 'Depots'}
        subtitle={state.depots.length > 1 ? `Zusammen ${fmtEur(total)}` : undefined}
        actions={
          <button className="icon-btn" onClick={() => nav.push({ name: 'settings' })} aria-label="Einstellungen">
            <Settings size={22} />
          </button>
        }
      />
      {state.depots.length === 0 && (
        <div className="card empty">
          <p>{parent ? 'Lege ein Depot für ein Großelternpaar an.' : 'Noch kein Depot vorhanden. Scanne den QR-Code, den du bekommen hast.'}</p>
        </div>
      )}
      <ul className="list cards">
        {state.depots.map((d) => {
          const p = summaries.get(d.id)!;
          return (
            <li key={d.id}>
              <button className="card row" onClick={() => nav.push({ name: 'depot', id: d.id })}>
                <div className="row-main">
                  <div className="row-title">{d.name || 'Unbenanntes Depot'}</div>
                  <div className="row-sub">
                    {d.plans.length} {d.plans.length === 1 ? 'Sparplan' : 'Sparpläne'}
                    {d.children.length > 0 && ` · ${d.children.map((c) => c.name).join(', ')}`}
                  </div>
                </div>
                <div className="row-end">
                  <div className="row-title">{fmtEur(p.value)}</div>
                  {p.invested > 0 && (
                    <div className="row-sub">
                      <Delta abs={p.returnAbs} pct={p.returnPct} fmt={fmtEur} compact />
                    </div>
                  )}
                </div>
                <ChevronRight size={20} className="muted" />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="actions">
        {parent && (
          <button className="btn primary" onClick={addDepot}>
            <Plus size={20} /> Neues Depot
          </button>
        )}
        <button className="btn" onClick={() => nav.push({ name: 'scan' })}>
          <ScanLine size={20} /> QR-Code scannen
        </button>
      </div>
    </PullToRefresh>
  );
}
