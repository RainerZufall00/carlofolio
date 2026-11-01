import { IonButton, IonIcon, IonItem, IonLabel, IonList } from '@ionic/react';
import { addCircleOutline, scanOutline, settingsOutline } from 'ionicons/icons';
import { useMemo } from 'react';
import { today } from '../core/dates';
import { baseOf, computeDepot } from '../core/engine';
import { newId } from '../core/storage';
import { defaultCurrency } from '../currency';
import { fmtMoney } from '../format';
import { useNav } from '../nav';
import { services } from '../services';
import { usePrices, useStore } from '../state';
import { Delta, depotNames } from './common';
import { DepotView } from './DepotView';
import { Page } from './Page';
import { tr } from '../i18n';

export function Home() {
  const { state } = useStore();
  if (state.mode === 'viewer' && state.depots.length === 1) return <DepotView depot={state.depots[0]} root />;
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
  // A total only makes sense when all depots share one currency.
  const currencies = new Set(state.depots.map(baseOf));
  const total = [...summaries.values()].reduce((s, p) => s + p.value, 0);

  const addDepot = () => {
    const id = newId();
    saveDepot({ id, name: '', currency: defaultCurrency(), children: [], plans: [], updatedAt: Date.now() });
    nav.push({ name: 'edit', id });
  };

  return (
    <Page
      title={parent ? tr('Familien-Depots', 'Family portfolios') : tr('Depots', 'Portfolios')}
      back={false}
      narrow
      onRefresh={() => refresh(true)}
      actions={
        <IonButton onClick={() => nav.push({ name: 'settings' })} aria-label={tr('Einstellungen', 'Settings')}>
          <IonIcon slot="icon-only" icon={settingsOutline} />
        </IonButton>
      }
    >
      {state.depots.length > 1 && currencies.size === 1 && (
        <p className="caption">
          {tr('Zusammen', 'Total')} {fmtMoney(total, baseOf(state.depots[0]))}
        </p>
      )}
      <IonList inset>
        {state.depots.length === 0 && (
          <IonItem lines="none">
            <IonLabel className="ion-text-wrap" color="medium">
              {parent
                ? tr('Lege ein Depot für ein Großelternpaar an.', 'Create a portfolio for a pair of grandparents.')
                : tr('Noch kein Depot vorhanden. Scanne den QR-Code, den du bekommen hast.', 'No portfolio yet. Scan the QR code you received.')}
            </IonLabel>
          </IonItem>
        )}
        {state.depots.map((d) => {
          const p = summaries.get(d.id)!;
          const money = (v: number) => fmtMoney(v, baseOf(d));
          const { title, subtitle } = depotNames(d);
          return (
            <IonItem key={d.id} button detail onClick={() => nav.push({ name: 'depot', id: d.id })}>
              <IonLabel className="ion-text-wrap">
                <h2 className="depot-title">{title || tr('Unbenanntes Depot', 'Untitled portfolio')}</h2>
                {subtitle && <p className="depot-sub">{subtitle}</p>}
                <p>
                  {d.plans.length} {d.plans.length === 1 ? tr('Sparplan', 'savings plan') : tr('Sparpläne', 'savings plans')}
                </p>
              </IonLabel>
              <div slot="end" className="end">
                <strong>{money(p.value)}</strong>
                {p.invested > 0 && <Delta abs={p.returnAbs} pct={p.returnPct} fmt={money} compact />}
              </div>
            </IonItem>
          );
        })}
      </IonList>
      <IonList inset>
        {parent && (
          <IonItem button detail={false} onClick={addDepot}>
            <IonIcon slot="start" icon={addCircleOutline} color="primary" />
            <IonLabel color="primary">{tr('Neues Depot', 'New portfolio')}</IonLabel>
          </IonItem>
        )}
        <IonItem button detail={false} onClick={() => nav.push({ name: 'scan' })}>
          <IonIcon slot="start" icon={scanOutline} color="primary" />
          <IonLabel color="primary">{tr('QR-Code scannen', 'Scan QR code')}</IonLabel>
        </IonItem>
      </IonList>
    </Page>
  );
}
