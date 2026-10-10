import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonNote, IonSegment, IonSegmentButton, IonText } from '@ionic/react';
import { checkmark, createOutline, qrCodeOutline, settingsOutline } from 'ionicons/icons';
import { useMemo, useState } from 'react';
import { lowerBound, today } from '../core/dates';
import { baseOf, computeDepot } from '../core/engine';
import type { Depot, PortfolioResult } from '../core/types';
import { fmtDay, fmtMoney, fmtShares, fmtTime } from '../format';
import { useNav } from '../nav';
import { services } from '../services';
import { usePrices, useStore } from '../state';
import { Chart } from './Chart';
import { Delta, Section } from './common';
import { Page } from './Page';
import { tr } from '../i18n';

type Range = '1M' | '6M' | '1Y' | 'MAX';
const RANGE_DAYS: Record<Range, number> = { '1M': 31, '6M': 183, '1Y': 366, MAX: Infinity };

export function DepotView({ depot, root = false }: { depot: Depot; root?: boolean }) {
  const nav = useNav();
  const { state, demo } = useStore();
  const { version, refreshing, failed, refresh } = usePrices();
  const parent = state.mode === 'parent';

  // `version` changes whenever the price store gets new data.
  const result = useMemo(() => computeDepot(depot, services.prices.get, today()), [depot, version]);
  const currency = baseOf(depot);
  const money = (v: number) => fmtMoney(v, currency);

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
  const title = view.childId ? view.title : kids.length ? joinNames(kids) : grandparents || tr('Depot', 'Portfolio');
  const subtitle = title !== grandparents ? grandparents : '';

  return (
    <Page
      title={title}
      subtitle={
        <>
          {subtitle && <p className="title-sub">{subtitle}</p>}
          <p className="caption">
            {refreshing
              ? tr('Kurse werden aktualisiert …', 'Updating prices …')
              : result.asOf
                ? `${tr('Stand', 'As of')} ${fmtTime(result.asOf)}`
                : tr('Kurse werden geladen …', 'Loading prices …')}
          </p>
        </>
      }
      back={!root}
      onRefresh={() => refresh(true)}
      actions={
        parent ? (
          <>
            <IonButton onClick={() => nav.push({ name: 'share', id: depot.id })} aria-label={tr('Teilen', 'Share')}>
              <IonIcon slot="icon-only" icon={qrCodeOutline} />
            </IonButton>
            <IonButton onClick={() => nav.push({ name: 'edit', id: depot.id })} aria-label={tr('Bearbeiten', 'Edit')}>
              <IonIcon slot="icon-only" icon={createOutline} />
            </IonButton>
          </>
        ) : (
          <IonButton onClick={() => nav.push({ name: 'settings' })} aria-label={tr('Einstellungen', 'Settings')}>
            <IonIcon slot="icon-only" icon={settingsOutline} />
          </IonButton>
        )
      }
    >

      {failed.length > 0 && !refreshing && (
        <div className="notice">
          {tr('Kurse konnten nicht aktualisiert werden. Angezeigt wird der letzte bekannte Stand.', 'Prices could not be updated. Showing the last known values.')}
        </div>
      )}
      {result.missing.length > 0 && (
        <div className="notice">{tr(`Für ${result.missing.join(', ')} liegen noch keine Kurse vor.`, `No prices yet for ${result.missing.join(', ')}.`)}</div>
      )}
      {result.unpriced.map((u) => (
        <div key={u.plan} className="notice">
          {tr(
            `„${u.plan}“: Für ${u.count === 1 ? '1 Kauf' : `${u.count} Käufe`} gibt es keine Kurse zum Kaufdatum (z. B. vor dem Börsenstart des ETFs). ${u.count === 1 ? 'Er ist' : 'Sie sind'} nicht eingerechnet.`,
            `“${u.plan}”: ${u.count === 1 ? '1 purchase has' : `${u.count} purchases have`} no price on the purchase date (e.g. before the ETF was listed) and ${u.count === 1 ? 'is' : 'are'} not included.`,
          )}
        </div>
      ))}

      {!depot.plans.length ? (
        <IonList inset>
          <IonItem lines="none">
            <IonLabel className="ion-text-wrap">{tr('Dieses Depot hat noch keine Sparpläne.', 'This portfolio has no savings plans yet.')}</IonLabel>
          </IonItem>
          {parent && (
            <IonItem button detail onClick={() => nav.push({ name: 'plan', depotId: depot.id, planId: null })}>
              <IonLabel color="primary">{tr('Sparplan hinzufügen', 'Add savings plan')}</IonLabel>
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
                  <IonLabel>{v.childId ? v.title : tr('Alle', 'All')}</IonLabel>
                </IonSegmentButton>
              ))}
            </IonSegment>
          )}

          <div className="split">
            <div className="split-main">
              <section className="tile hero">
                <div className="hero-label">{asset ? asset.name : tr('Aktueller Wert', 'Current value')}</div>
                <div className="hero-value">{money(stats.value)}</div>
                <div className="hero-row">
                  <span>
                    {tr('Eingezahlt', 'Invested')} {money(stats.invested)}
                  </span>
                  <Delta abs={stats.returnAbs} pct={stats.returnPct} fmt={money} />
                </div>
              </section>

              <section className="tile">
                <IonSegment value={range} onIonChange={(e) => setRange(e.detail.value as Range)} aria-label={tr('Zeitraum', 'Period')}>
                  {(['1M', '6M', '1Y', 'MAX'] as Range[]).map((r) => (
                    <IonSegmentButton key={r} value={r}>
                      <IonLabel>{r === 'MAX' ? 'Max' : r === '1Y' ? tr('1J', '1Y') : r}</IonLabel>
                    </IonSegmentButton>
                  ))}
                </IonSegment>
                <Chart days={chart.days} values={chart.values} label={asset?.name ?? tr('Depotwert', 'Portfolio value')} currency={currency} />
              </section>
            </div>

            <div className="split-side">
              <Section title={tr('Anlagen', 'Holdings')} />
              <IonList inset>
                {view.assets.map((a) => (
                  <IonItem key={a.ticker} button detail={false} onClick={() => setTicker(ticker === a.ticker ? null : a.ticker)}>
                    {ticker === a.ticker && <IonIcon slot="start" icon={checkmark} color="primary" />}
                    <IonLabel className="ion-text-wrap">
                      <h3>{a.name}</h3>
                      <p>
                        {fmtShares(a.shares)} {tr('Anteile', 'shares')} · {money(a.price)}
                      </p>
                      <div className="bar" aria-hidden>
                        <div style={{ width: `${view.value > 0 ? (a.value / view.value) * 100 : 0}%` }} />
                      </div>
                    </IonLabel>
                    <div slot="end" className="end">
                      <strong>{money(a.value)}</strong>
                      <Delta abs={a.returnAbs} pct={a.returnPct} fmt={money} compact />
                    </div>
                  </IonItem>
                ))}
              </IonList>

              <Section title={tr('Letzte Käufe', 'Recent purchases')} />
              <IonList inset>
                {view.txns
                  .slice(-10)
                  .reverse()
                  .map((t) => (
                    <IonItem key={`${t.planId}-${t.day}`}>
                      <IonLabel className="ion-text-wrap">
                        <h3>{view.assets.find((a) => a.ticker === t.ticker)?.name ?? t.ticker}</h3>
                        <p>
                          {fmtDay(t.day)} · {fmtShares(t.shares)} {tr('zu', 'at')} {money(t.price)}
                        </p>
                      </IonLabel>
                      <IonNote slot="end" color="dark">
                        {money(t.amount)}
                      </IonNote>
                    </IonItem>
                  ))}
              </IonList>
            </div>
          </div>
          <IonText color="medium">
            <p className="footnote">
              {tr('Kurse', 'Prices')}: {demo ? tr('erfundene Beispielkurse', 'made-up sample prices') : state.provider.id === 'eodhd' ? 'EODHD' : 'Yahoo Finance'}
              {tr(', ohne Gewähr. Keine Anlageberatung.', ', without guarantee. Not investment advice.')}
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
