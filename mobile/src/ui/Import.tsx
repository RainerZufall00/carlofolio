import { useEffect, useState } from 'react';
import { decodeShare, type Shared } from '../core/codec';
import type { Depot } from '../core/types';
import { describePlan, fmtEur, fmtTime } from '../format';
import { IonButton, IonItem, IonLabel, IonList, IonToggle } from '@ionic/react';
import { useNav } from '../nav';
import { useStore } from '../state';
import { Section } from './common';
import { Page } from './Page';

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
    <Page title="Depot übernehmen" narrow>
      {error && (
        <>
          <div className="notice error-notice">{error}</div>
          <div className="page-actions">
            <IonButton expand="block" fill="outline" onClick={() => nav.replace({ name: 'scan' })}>
              Erneut versuchen
            </IonButton>
          </div>
        </>
      )}
      {depot && demo && (
        <>
          <div className="notice">Im Demo-Modus können keine echten Depots übernommen werden. Danach den Code erneut scannen oder den Link erneut öffnen.</div>
          <div className="page-actions">
            <IonButton
              expand="block"
              onClick={() => {
                endDemo();
                nav.reset({ name: 'home' });
              }}
            >
              Demo beenden
            </IonButton>
          </div>
        </>
      )}
      {depot && !demo && (
        <>
          <Section title={depot.name || 'Depot'} />
          <IonList inset>
            {depot.plans.map((p) => (
              <IonItem key={p.id}>
                <IonLabel className="ion-text-wrap">
                  <h3>{p.name}</h3>
                  <p>{describePlan(p)}</p>
                </IonLabel>
              </IonItem>
            ))}
          </IonList>
          {depot.children.length > 0 && <p className="list-footer">Für {depot.children.map((c) => c.name).join(', ')}</p>}
          {existing && (
            <div className="notice">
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
            <>
              <IonList inset>
                <IonItem>
                  <IonToggle checked={takeProvider} onIonChange={(e) => setTakeProvider(e.detail.checked)}>
                    Datenquelle übernehmen (EODHD)
                  </IonToggle>
                </IonItem>
              </IonList>
              <p className="list-footer">
                Der Code enthält einen API-Schlüssel. Die Kurse werden dann über das EODHD-Konto des Absenders geladen. Kennst du den
                Absender nicht, ausschalten: Dann bleibt es bei Yahoo Finance.
              </p>
            </>
          )}
          {keepOwnProvider && <div className="notice">Der API-Schlüssel im Code wird ignoriert: Dieses Gerät hat schon einen eigenen.</div>}
          <div className="page-actions">
            <IonButton expand="block" size="large" onClick={accept}>
              {existing ? 'Depot aktualisieren' : 'Depot übernehmen'}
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
