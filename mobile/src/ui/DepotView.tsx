import { Pencil, QrCode, RefreshCw, Settings } from 'lucide-react';
import { useMemo, useState } from 'react';
import { lowerBound, today } from '../core/dates';
import { computeDepot } from '../core/engine';
import type { Depot, PortfolioResult } from '../core/types';
import { fmtDay, fmtEur, fmtShares, fmtTime } from '../format';
import { services } from '../services';
import { useNav, usePrices, useStore } from '../state';
import { Chart } from './Chart';
import { Delta, Header, Segmented } from './common';
import { haptic, useAnimatedNumber } from './motion';
import { PullToRefresh } from './PullToRefresh';

type Range = '1M' | '6M' | '1J' | 'MAX';
const RANGE_DAYS: Record<Range, number> = { '1M': 31, '6M': 183, '1J': 366, MAX: Infinity };

export function DepotView({ depot }: { depot: Depot }) {
  const nav = useNav();
  const { state, demo } = useStore();
  const { version, refreshing, failed, refresh } = usePrices();
  const parent = state.mode === 'parent';

  // `version` changes whenever the price store gets new data.
  const result = useMemo(() => computeDepot(depot, services.prices.get, today()), [depot, version]);

  // Views worth a tab: overall plus children that actually hold something.
  const views = useMemo(() => {
    const kids = result.children.filter((c) => c.txns.length);
    const onlyKid = kids.length === 1 && kids[0].txns.length === result.overall.txns.length;
    return onlyKid ? kids : [result.overall, ...kids];
  }, [result]);
  const [viewId, setViewId] = useState<string | null>(null);
  const view = views.find((v) => v.childId === viewId) ?? views[0];

  const [ticker, setTicker] = useState<string | null>(null);
  const [range, setRange] = useState<Range>('MAX');
  const asset = ticker ? view.assets.find((a) => a.ticker === ticker) : undefined;
  const stats = asset ?? view;

  const chart = useMemo(() => sliceChart(view, asset?.ticker ?? null, range), [view, asset, range]);
  const stale = failed.length > 0;
  const shownValue = useAnimatedNumber(stats.value);

  return (
    <PullToRefresh onRefresh={() => refresh(true)}>
      <Header
        title={depot.name || 'Depot'}
        back={parent}
        subtitle={
          <button className="link-btn" onClick={() => refresh(true)} disabled={refreshing} aria-label="Kurse aktualisieren">
            <RefreshCw size={14} className={refreshing ? 'spin' : ''} />
            {refreshing ? 'Aktualisiere …' : result.asOf ? `Stand ${fmtTime(result.asOf)}` : 'Kurse laden'}
          </button>
        }
        actions={
          parent ? (
            <>
              <button className="icon-btn" onClick={() => nav.push({ name: 'share', id: depot.id })} aria-label="QR-Code teilen">
                <QrCode size={22} />
              </button>
              <button className="icon-btn" onClick={() => nav.push({ name: 'edit', id: depot.id })} aria-label="Bearbeiten">
                <Pencil size={20} />
              </button>
            </>
          ) : (
            <button className="icon-btn" onClick={() => nav.push({ name: 'settings' })} aria-label="Einstellungen">
              <Settings size={22} />
            </button>
          )
        }
      />

      {stale && !refreshing && (
        <div className="banner">Kurse konnten nicht aktualisiert werden. Angezeigt wird der letzte bekannte Stand.</div>
      )}
      {result.missing.length > 0 && (
        <div className="banner">Für {result.missing.join(', ')} liegen noch keine Kurse vor.</div>
      )}
      {result.unpriced.map((u) => (
        <div key={u.plan} className="banner">
          „{u.plan}“: Für {u.count === 1 ? '1 Kauf' : `${u.count} Käufe`} gibt es keine Kurse zum Kaufdatum (z. B. vor dem
          Börsenstart des ETFs). {u.count === 1 ? 'Er ist' : 'Sie sind'} nicht eingerechnet.
        </div>
      ))}

      {!depot.plans.length ? (
        <div className="card empty">
          <p>Dieses Depot hat noch keine Sparpläne.</p>
          {parent && (
            <button className="btn primary" onClick={() => nav.push({ name: 'plan', depotId: depot.id, planId: null })}>
              Sparplan hinzufügen
            </button>
          )}
        </div>
      ) : (
        <>
          {views.length > 1 && (
            <div className="chips" role="tablist" aria-label="Depot">
              {views.map((v) => (
                <button key={v.childId ?? 'all'} role="tab" aria-selected={v === view} className={v === view ? 'chip active' : 'chip'} onClick={() => { if (v !== view) haptic.tap(); setViewId(v.childId); setTicker(null); }}>
                  {v.childId ? v.title : 'Alle'}
                </button>
              ))}
            </div>
          )}

          <div className="split">
            <div className="split-main">
              <section className="card hero">
                <div className="hero-label">{asset ? asset.name : 'Aktueller Wert'}</div>
                <div className="hero-value">{fmtEur(shownValue)}</div>
                <div className="hero-row">
                  <span>Eingezahlt {fmtEur(stats.invested)}</span>
                  <Delta abs={stats.returnAbs} pct={stats.returnPct} fmt={fmtEur} />
                </div>
              </section>

              <section className="card">
                <div className="card-head">
                  <h2>Verlauf</h2>
                  <Segmented<Range> label="Zeitraum" value={range} onChange={setRange} options={(['1M', '6M', '1J', 'MAX'] as Range[]).map((r) => ({ value: r, label: r === 'MAX' ? 'Max' : r }))} />
                </div>
                <Chart days={chart.days} values={chart.values} label={asset?.name ?? 'Depotwert'} />
              </section>
            </div>
            <div className="split-side">
              <section className="card">
                <h2>Anlagen</h2>
                <ul className="list">
                  {view.assets.map((a) => (
                    <li key={a.ticker}>
                      <button className={`row ${ticker === a.ticker ? 'selected' : ''}`} onClick={() => { haptic.tap(); setTicker(ticker === a.ticker ? null : a.ticker); }} aria-pressed={ticker === a.ticker}>
                        <div className="row-main">
                          <div className="row-title">{a.name}</div>
                          <div className="row-sub">
                            {fmtShares(a.shares)} Anteile · {fmtEur(a.price)}
                          </div>
                        </div>
                        <div className="row-end">
                          <div className="row-title">{fmtEur(a.value)}</div>
                          <div className="row-sub">
                            <Delta abs={a.returnAbs} pct={a.returnPct} fmt={fmtEur} compact />
                          </div>
                        </div>
                      </button>
                      <div className="bar" aria-hidden>
                        <div style={{ width: `${view.value > 0 ? (a.value / view.value) * 100 : 0}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="card">
                <h2>Letzte Käufe</h2>
                <ul className="list">
                  {view.txns
                    .slice(-10)
                    .reverse()
                    .map((t) => (
                      <li key={`${t.planId}-${t.day}`} className="row static">
                        <div className="row-main">
                          <div className="row-title">{view.assets.find((a) => a.ticker === t.ticker)?.name ?? t.ticker}</div>
                          <div className="row-sub">
                            {fmtDay(t.day)} · {fmtShares(t.shares)} zu {fmtEur(t.price)}
                          </div>
                        </div>
                        <div className="row-end row-title">{fmtEur(t.amount)}</div>
                      </li>
                    ))}
                </ul>
              </section>
            </div>
          </div>
          <p className="disclaimer">
            Kurse: {demo ? 'erfundene Beispielkurse' : state.provider.id === 'eodhd' ? 'EODHD' : 'Yahoo Finance'}, ohne Gewähr. Keine
            Anlageberatung.
          </p>
        </>
      )}
    </PullToRefresh>
  );
}

function sliceChart(view: PortfolioResult, ticker: string | null, range: Range): { days: number[]; values: Float64Array } {
  const c = view.chart;
  if (!c || !c.days.length) return { days: [], values: new Float64Array() };
  const values = ticker ? c.byTicker.get(ticker) ?? c.total : c.total;
  const from = c.days[c.days.length - 1] - RANGE_DAYS[range];
  const i = range === 'MAX' ? 0 : lowerBound(c.days, from);
  return { days: c.days.slice(i), values: values.subarray(i) };
}
