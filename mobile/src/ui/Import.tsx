import { useEffect, useState } from 'react';
import { decodeShare, type Shared } from '../core/codec';
import type { Depot } from '../core/types';
import { baseOf } from '../core/engine';
import { currencyName } from '../currency';
import { describePlan, fmtMoney, fmtTime } from '../format';
import { IonButton, IonItem, IonLabel, IonList, IonToggle } from '@ionic/react';
import { useNav } from '../nav';
import { useStore } from '../state';
import { Section } from './common';
import { Page } from './Page';
import { tr } from '../i18n';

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
  // A shared API key is offered only if this device still uses the default source. It is
  // pre-ticked so a code from the parents just works; the checkbox keeps it visible and
  // lets the user refuse a key from a sender they don't know.
  const offeredProvider = shared?.provider && state.provider.id === 'yahoo' ? shared.provider : null;
  const keepOwnProvider = shared?.provider && state.provider.id !== 'yahoo';
  const [takeProvider, setTakeProvider] = useState(true);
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
    // With several depots (or as parent) open the imported one on top of the list.
    if (state.mode === 'parent' || state.depots.length > (existing ? 1 : 0)) setTimeout(() => nav.push({ name: 'depot', id: depot.id }), 0);
  };

  return (
    <Page title={tr('Depot übernehmen', 'Add portfolio')} narrow>
      {error && (
        <>
          <div className="notice error-notice">{error}</div>
          <div className="page-actions">
            <IonButton expand="block" fill="outline" onClick={() => nav.replace({ name: 'scan' })}>
              {tr('Erneut versuchen', 'Try again')}
            </IonButton>
          </div>
        </>
      )}
      {depot && demo && (
        <>
          <div className="notice">
            {tr(
              'Im Demo-Modus können keine echten Depots übernommen werden. Danach den Code erneut scannen oder den Link erneut öffnen.',
              'Real portfolios cannot be added in demo mode. End the demo, then scan the code or open the link again.',
            )}
          </div>
          <div className="page-actions">
            <IonButton
              expand="block"
              onClick={() => {
                endDemo();
                nav.reset({ name: 'home' });
              }}
            >
              {tr('Demo beenden', 'End demo')}
            </IonButton>
          </div>
        </>
      )}
      {depot && !demo && (
        <>
          <Section title={depot.name || tr('Depot', 'Portfolio')} />
          <IonList inset>
            {depot.plans.map((p) => (
              <IonItem key={p.id}>
                <IonLabel className="ion-text-wrap">
                  <h3>{p.name}</h3>
                  <p>{describePlan(p, baseOf(depot))}</p>
                </IonLabel>
              </IonItem>
            ))}
          </IonList>
          {depot.children.length > 0 && <p className="list-footer">
              {tr('Für', 'For')} {depot.children.map((c) => c.name).join(', ')}
            </p>}
          {existing && (
            <div className="notice">
              {existing.updatedAt > depot.updatedAt
                ? tr(
                    `Achtung: Dieser Code (${fmtTime(depot.updatedAt)}) ist älter als das gespeicherte Depot (${fmtTime(existing.updatedAt)}).`,
                    `Note: this code (${fmtTime(depot.updatedAt)}) is older than the saved portfolio (${fmtTime(existing.updatedAt)}).`,
                  )
                : tr('Das vorhandene Depot wird durch diesen Stand ersetzt.', 'The existing portfolio will be replaced by this version.')}
              {changes.length > 0 ? (
                <ul className="changes">
                  {changes.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              ) : (
                tr(' An den Sparplänen ändert sich nichts.', ' The savings plans stay the same.')
              )}
            </div>
          )}
          {offeredProvider && (
            <>
              <IonList inset>
                <IonItem>
                  <IonToggle checked={takeProvider} onIonChange={(e) => setTakeProvider(e.detail.checked)}>
                    {tr('Datenquelle übernehmen (EODHD)', 'Use data source (EODHD)')}
                  </IonToggle>
                </IonItem>
              </IonList>
              <p className="list-footer">
                {tr(
                  'Der Code enthält einen API-Schlüssel. Die Kurse werden dann über das EODHD-Konto des Absenders geladen. Kennst du den Absender nicht, ausschalten: Dann bleibt es bei Yahoo Finance.',
                  'The code contains an API key. Prices are then loaded through the sender’s EODHD account. If you don’t know the sender, turn this off to keep using Yahoo Finance.',
                )}
              </p>
            </>
          )}
          {keepOwnProvider && (
            <div className="notice">
              {tr('Der API-Schlüssel im Code wird ignoriert: Dieses Gerät hat schon einen eigenen.', 'The API key in the code is ignored: this device already has its own.')}
            </div>
          )}
          <div className="page-actions">
            <IonButton expand="block" size="large" onClick={accept}>
              {existing ? tr('Depot aktualisieren', 'Update portfolio') : tr('Depot übernehmen', 'Add portfolio')}
            </IonButton>
          </div>
        </>
      )}
    </Page>
  );
}

/** What an update changes, one line per affected plan (shown before replacing a stored depot). */
function diffPlans(before: Depot, after: Depot): string[] {
  const out: string[] = [];
  const cur = baseOf(after);
  if (baseOf(before) !== cur) out.push(`${tr('Währung', 'Currency')}: ${currencyName(baseOf(before))} → ${currencyName(cur)}`);
  const old = new Map(before.plans.map((p) => [p.id, p]));
  for (const p of after.plans) {
    const o = old.get(p.id);
    old.delete(p.id);
    if (!o) out.push(`${tr('Neu', 'New')}: ${p.name} (${fmtMoney(p.amount, cur)})`);
    else if (o.amount !== p.amount) out.push(`${p.name}: ${fmtMoney(o.amount, baseOf(before))} → ${fmtMoney(p.amount, cur)}`);
    else if (o.ticker !== p.ticker || o.type !== p.type || o.start !== p.start || o.day !== p.day || o.end !== p.end || o.childId !== p.childId || o.name !== p.name) {
      out.push(`${tr('Geändert', 'Changed')}: ${p.name}`);
    }
  }
  for (const o of old.values()) out.push(`${tr('Entfernt', 'Removed')}: ${o.name}`);
  return out;
}
