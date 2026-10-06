import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonNote, IonSegment, IonSegmentButton, IonText } from '@ionic/react';
import { checkmark, createOutline, qrCodeOutline, settingsOutline } from 'ionicons/icons';
import { useMemo, useState } from 'react';
import { lowerBound, today } from '../core/dates';
import { computeDepot } from '../core/engine';
import type { Depot, PortfolioResult } from '../core/types';
import { fmtDay, fmtEur, fmtShares, fmtTime } from '../format';
import { useNav } from '../nav';
import { services } from '../services';
import { usePrices, useStore } from '../state';
import { Chart } from './Chart';
import { Delta, Section } from './common';
import { Page } from './Page';

type Range = '1M' | '6M' | '1J' | 'MAX';
const RANGE_DAYS: Record<Range, number> = { '1M': 31, '6M': 183, '1J': 366, MAX: Infinity };

export function DepotView({ depot, root = false }: { depot: Depot; root?: boolean }) {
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

  // The grandchild is who the depot is for: their name on top, the grandparents below it.
  const grandparents = depot.name.trim();
  const kids = depot.children.map((c) => c.name.trim()).filter(Boolean);
  const title = view.childId ? view.title : kids.length ? joinNames(kids) : grandparents || 'Depot';
  const subtitle = title !== grandparents ? grandparents : '';

  return (
    <Page
      title={title}
      subtitle={
        <>
          {subtitle && <p className="title-sub">{subtitle}</p>}
          <p className="caption">
            {refreshing ? 'Kurse werden aktualisiert …' : result.asOf ? `Stand ${fmtTime(result.asOf)}` : 'Kurse werden geladen …'}
          </p>
        </>
      }
      back={!root}
      onRefresh={() => refresh(true)}
      actions={
        parent ? (
          <>
            <IonButton onClick={() => nav.push({ name: 'share', id: depot.id })} aria-label="Teilen">
              <IonIcon slot="icon-only" icon={qrCodeOutline} />
            </IonButton>
            <IonButton onClick={() => nav.push({ name: 'edit', id: depot.id })} aria-label="Bearbeiten">
              <IonIcon slot="icon-only" icon={createOutline} />
            </IonButton>
          </>
        ) : (
          <IonButton onClick={() => nav.push({ name: 'settings' })} aria-label="Einstellungen">
            <IonIcon slot="icon-only" icon={settingsOutline} />
          </IonButton>
        )
      }
    >

      {failed.length > 0 && !refreshing && (
        <div className="notice">Kurse konnten nicht aktualisiert werden. Angezeigt wird der letzte bekannte Stand.</div>
      )}
      {result.missing.length > 0 && <div className="notice">Für {result.missing.join(', ')} liegen noch keine Kurse vor.</div>}
      {result.unpriced.map((u) => (
        <div key={u.plan} className="notice">
          „{u.plan}“: Für {u.count === 1 ? '1 Kauf' : `${u.count} Käufe`} gibt es keine Kurse zum Kaufdatum (z. B. vor dem Börsenstart
          des ETFs). {u.count === 1 ? 'Er ist' : 'Sie sind'} nicht eingerechnet.
        </div>
      ))}

      {!depot.plans.length ? (
        <IonList inset>
          <IonItem lines="none">
            <IonLabel className="ion-text-wrap">Dieses Depot hat noch keine Sparpläne.</IonLabel>
          </IonItem>
          {parent && (
            <IonItem button detail onClick={() => nav.push({ name: 'plan', depotId: depot.id, planId: null })}>
              <IonLabel color="primary">Sparplan hinzufügen</IonLabel>
            </IonItem>
          )}
        </IonList>
      ) : (
        <>
          {views.length > 1 && (
            <IonSegment
              scrollable
              className="inset-segment"
              value={view.childId ?? 'all'}
              onIonChange={(e) => {
                setViewId(e.detail.value === 'all' ? null : String(e.detail.value));
                setTicker(null);
              }}
            >
              {views.map((v) => (
                <IonSegmentButton key={v.childId ?? 'all'} value={v.childId ?? 'all'}>
                  <IonLabel>{v.childId ? v.title : 'Alle'}</IonLabel>
                </IonSegmentButton>
              ))}
            </IonSegment>
          )}

          <div className="split">
            <div className="split-main">
              <section className="tile hero">
                <div className="hero-label">{asset ? asset.name : 'Aktueller Wert'}</div>
                <div className="hero-value">{fmtEur(stats.value)}</div>
                <div className="hero-row">
                  <span>Eingezahlt {fmtEur(stats.invested)}</span>
                  <Delta abs={stats.returnAbs} pct={stats.returnPct} fmt={fmtEur} />
                </div>
              </section>

              <section className="tile">
                <IonSegment value={range} onIonChange={(e) => setRange(e.detail.value as Range)} aria-label="Zeitraum">
                  {(['1M', '6M', '1J', 'MAX'] as Range[]).map((r) => (
                    <IonSegmentButton key={r} value={r}>
                      <IonLabel>{r === 'MAX' ? 'Max' : r}</IonLabel>
                    </IonSegmentButton>
                  ))}
                </IonSegment>
                <Chart days={chart.days} values={chart.values} label={asset?.name ?? 'Depotwert'} />
              </section>
            </div>

            <div className="split-side">
              <Section title="Anlagen" />
              <IonList inset>
                {view.assets.map((a) => (
                  <IonItem key={a.ticker} button detail={false} onClick={() => setTicker(ticker === a.ticker ? null : a.ticker)}>
                    {ticker === a.ticker && <IonIcon slot="start" icon={checkmark} color="primary" />}
                    <IonLabel className="ion-text-wrap">
                      <h3>{a.name}</h3>
                      <p>
                        {fmtShares(a.shares)} Anteile · {fmtEur(a.price)}
                      </p>
                      <div className="bar" aria-hidden>
                        <div style={{ width: `${view.value > 0 ? (a.value / view.value) * 100 : 0}%` }} />
                      </div>
                    </IonLabel>
                    <div slot="end" className="end">
                      <strong>{fmtEur(a.value)}</strong>
                      <Delta abs={a.returnAbs} pct={a.returnPct} fmt={fmtEur} compact />
                    </div>
                  </IonItem>
                ))}
              </IonList>

              <Section title="Letzte Käufe" />
              <IonList inset>
                {view.txns
                  .slice(-10)
                  .reverse()
                  .map((t) => (
                    <IonItem key={`${t.planId}-${t.day}`}>
                      <IonLabel className="ion-text-wrap">
                        <h3>{view.assets.find((a) => a.ticker === t.ticker)?.name ?? t.ticker}</h3>
                        <p>
                          {fmtDay(t.day)} · {fmtShares(t.shares)} zu {fmtEur(t.price)}
                        </p>
                      </IonLabel>
                      <IonNote slot="end" color="dark">
                        {fmtEur(t.amount)}
                      </IonNote>
                    </IonItem>
                  ))}
              </IonList>
            </div>
          </div>
          <IonText color="medium">
            <p className="footnote">
              Kurse: {demo ? 'erfundene Beispielkurse' : state.provider.id === 'eodhd' ? 'EODHD' : 'Yahoo Finance'}, ohne Gewähr. Keine
              Anlageberatung.
            </p>
          </IonText>
        </>
      )}
    </Page>
  );
}

/** "Mia", "Mia & Ben", "Mia, Ben & Lea" */
function joinNames(names: string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}` : names[0];
}

function sliceChart(view: PortfolioResult, ticker: string | null, range: Range): { days: number[]; values: Float64Array } {
  const c = view.chart;
  if (!c || !c.days.length) return { days: [], values: new Float64Array() };
  const values = ticker ? (c.byTicker.get(ticker) ?? c.total) : c.total;
  const from = c.days[c.days.length - 1] - RANGE_DAYS[range];
  const i = range === 'MAX' ? 0 : lowerBound(c.days, from);
  return { days: c.days.slice(i), values: values.subarray(i) };
}
