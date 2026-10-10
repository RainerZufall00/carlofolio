import { IonButton, IonInput, IonItem, IonLabel, IonList, IonNote, IonSegment, IonSegmentButton, IonSpinner } from '@ionic/react';
import { useState } from 'react';
import { PRIVACY_URL, REPO_URL } from '../config';
import { hashPin, newId } from '../core/storage';
import { useNav } from '../nav';
import { providerFor } from '../services';
import { usePrices, useStore } from '../state';
import { Section } from './common';
import { Page } from './Page';
import { tr } from '../i18n';

export function Settings() {
  const nav = useNav();
  const { state, update, setMode, demo, endDemo } = useStore();
  const parent = state.mode === 'parent';
  const [pinInput, setPinInput] = useState('');
  const [newPin, setNewPin] = useState('');
  const [error, setError] = useState('');
  // Without a PIN a grandparent device could never return to parent mode.
  const lockable = !parent || !!state.pin || demo;

  const switchMode = async (mode: 'parent' | 'viewer') => {
    setError('');
    if (mode === 'parent' && state.pin) {
      if ((await hashPin(pinInput, state.pin.salt)) !== state.pin.hash) {
        setError(tr('Falsche PIN', 'Wrong PIN'));
        return;
      }
    }
    setMode(mode);
    setPinInput('');
    nav.reset({ name: 'home' });
  };

  const savePin = async () => {
    const salt = newId(12);
    const hash = await hashPin(newPin, salt);
    update((s) => ({ ...s, pin: { salt, hash } }));
    setNewPin('');
  };

  return (
    <Page title={tr('Einstellungen', 'Settings')} narrow>
      {/* A device that got its depots by QR code belongs to the grandparents: it only displays.
          Back to parent mode only where the parents set the device up and locked it with a PIN.
          The demo saves nothing, so it may switch freely. */}
      {(parent || state.pin || demo) && (
        <>
          <Section title={tr('Modus', 'Mode')} />
          <IonList inset>
            <IonItem>
              <IonLabel>{tr('Aktuell', 'Current')}</IonLabel>
              <IonNote slot="end">{parent ? tr('Eltern', 'Parents') : tr('Großeltern', 'Grandparents')}</IonNote>
            </IonItem>
            {!parent && state.pin && (
              <IonItem>
                <IonInput
                  label={tr('PIN für den Eltern-Modus', 'PIN for parent mode')}
                  labelPlacement="stacked"
                  type="password"
                  inputmode="numeric"
                  value={pinInput}
                  onIonInput={(e) => setPinInput(String(e.detail.value ?? ''))}
                />
              </IonItem>
            )}
            <IonItem button detail={false} disabled={!lockable} onClick={() => switchMode(parent ? 'viewer' : 'parent')}>
              <IonLabel color="primary">{parent ? tr('Zum Großeltern-Modus wechseln', 'Switch to grandparent mode') : tr('Zum Eltern-Modus wechseln', 'Switch to parent mode')}</IonLabel>
            </IonItem>
          </IonList>
          <p className="list-footer">
            {error ? (
              <span className="error">{error}</span>
            ) : !lockable ? (
              tr(
                'Der Großeltern-Modus zeigt nur an. Setze vorher eine PIN, sonst gibt es auf diesem Gerät keinen Weg zurück in den Eltern-Modus.',
                'Grandparent mode only displays. Set a PIN first, otherwise there is no way back to parent mode on this device.',
              )
            ) : (
              tr(
                'Im Eltern-Modus werden Depots angelegt, bearbeitet und geteilt. Der Großeltern-Modus zeigt nur an.',
                'Parent mode creates, edits and shares portfolios. Grandparent mode only displays them.',
              )
            )}
          </p>
        </>
      )}

      {parent && (
        <>
          <Section title="PIN" />
          <IonList inset>
            {state.pin ? (
              <IonItem button detail={false} onClick={() => update((s) => ({ ...s, pin: null }))}>
                <IonLabel color="danger">{tr('PIN entfernen', 'Remove PIN')}</IonLabel>
              </IonItem>
            ) : (
              <IonItem>
                <IonInput
                  aria-label={tr('Neue PIN', 'New PIN')}
                  type="password"
                  inputmode="numeric"
                  placeholder={tr('4–8 Ziffern', '4–8 digits')}
                  value={newPin}
                  onIonInput={(e) => setNewPin(String(e.detail.value ?? '').replace(/\D/g, '').slice(0, 8))}
                />
                <IonButton slot="end" fill="clear" disabled={newPin.length < 4} onClick={savePin}>
                  {tr('Setzen', 'Set')}
                </IonButton>
              </IonItem>
            )}
          </IonList>
          <p className="list-footer">
            {tr(
              'Schützt den Eltern-Modus vor versehentlichem Bearbeiten, z. B. wenn die Großeltern dieses Gerät nutzen.',
              'Protects parent mode from accidental edits, e.g. when the grandparents use this device.',
            )}
          </p>
        </>
      )}

      <DataSource />

      <IonList inset>
        {demo && (
          <IonItem
            button
            detail={false}
            onClick={() => {
              endDemo();
              nav.reset({ name: 'home' });
            }}
          >
            <IonLabel color="primary">{tr('Demo beenden', 'End demo')}</IonLabel>
          </IonItem>
        )}
        <IonItem button detail href={PRIVACY_URL} target="_blank">
          <IonLabel>{tr('Datenschutz', 'Privacy')}</IonLabel>
        </IonItem>
        <IonItem button detail href={REPO_URL} target="_blank">
          <IonLabel>{tr('Quellcode (Open Source)', 'Source code (open source)')}</IonLabel>
        </IonItem>
      </IonList>
      <p className="footnote">
        CarloFolio · {tr('Alle Daten bleiben auf diesem Gerät. Keine Anlageberatung.', 'All data stays on this device. Not investment advice.')}
      </p>
    </Page>
  );
}

/** Price source: Yahoo (recommended, no key) or EODHD with an API key. */
function DataSource() {
  const { state, update, demo } = useStore();
  const { refresh, refreshing } = usePrices();
  const parent = state.mode === 'parent';
  const [choice, setChoice] = useState<'yahoo' | 'eodhd'>(state.provider.id);
  const [key, setKey] = useState(state.provider.id === 'eodhd' ? state.provider.key : '');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [checking, setChecking] = useState(false);

  if (demo) {
    return (
      <>
        <Section title={tr('Kursdaten', 'Price data')} />
        <IonList inset>
          <IonItem>
            <IonLabel>{tr('Quelle', 'Source')}</IonLabel>
            <IonNote slot="end">{tr('Beispielkurse (Demo)', 'Sample prices (demo)')}</IonNote>
          </IonItem>
        </IonList>
        <p className="list-footer">{tr('Im Demo-Modus werden erfundene Kurse verwendet, ohne Internet.', 'Demo mode uses made-up prices, without internet.')}</p>
      </>
    );
  }

  const selectYahoo = () => {
    setChoice('yahoo');
    setStatus(null);
    if (state.provider.id !== 'yahoo') update((s) => ({ ...s, provider: { id: 'yahoo' } }));
  };

  const saveKey = async () => {
    const k = key.trim();
    setChecking(true);
    setStatus(null);
    try {
      // One search request proves the key works before anything depends on it.
      const found = await providerFor({ id: 'eodhd', key: k }).resolve('IE00B4L5Y983');
      if (!found.length) throw new Error(tr('Testabfrage ohne Ergebnis', 'Test query returned nothing'));
      update((s) => ({ ...s, provider: { id: 'eodhd', key: k } }));
      setStatus({ ok: true, text: tr('Schlüssel funktioniert und ist gespeichert.', 'Key works and is saved.') });
    } catch (e) {
      setStatus({ ok: false, text: (e as Error).message });
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <Section title={tr('Kursdaten', 'Price data')} />
      <IonList inset>
        {parent ? (
          <IonItem lines="none">
            <IonSegment value={choice} onIonChange={(e) => (e.detail.value === 'yahoo' ? selectYahoo() : setChoice('eodhd'))}>
              <IonSegmentButton value="yahoo">
                <IonLabel>{tr('Yahoo (empfohlen)', 'Yahoo (recommended)')}</IonLabel>
              </IonSegmentButton>
              <IonSegmentButton value="eodhd">
                <IonLabel>EODHD</IonLabel>
              </IonSegmentButton>
            </IonSegment>
          </IonItem>
        ) : (
          <IonItem>
            <IonLabel>{tr('Quelle', 'Source')}</IonLabel>
            <IonNote slot="end">{state.provider.id === 'eodhd' ? 'EODHD' : 'Yahoo Finance'}</IonNote>
          </IonItem>
        )}
        {parent && choice === 'eodhd' && (
          <IonItem>
            <IonInput
              aria-label={tr('API-Schlüssel', 'API key')}
              type="password"
              autocomplete="off"
              spellcheck={false}
              placeholder={tr('API-Schlüssel', 'API key')}
              value={key}
              onIonInput={(e) => setKey(String(e.detail.value ?? ''))}
            />
            <IonButton slot="end" fill="clear" disabled={!key.trim() || checking} onClick={saveKey}>
              {checking ? <IonSpinner name="dots" /> : tr('Prüfen', 'Check')}
            </IonButton>
          </IonItem>
        )}
        <IonItem button detail={false} disabled={refreshing} onClick={() => refresh(true)}>
          <IonLabel color="primary">{refreshing ? tr('Lade …', 'Loading …') : tr('Kurse jetzt aktualisieren', 'Update prices now')}</IonLabel>
        </IonItem>
      </IonList>
      <div className="list-footer">
        {status && <p className={status.ok ? 'pos' : 'error'}>{status.text}</p>}
        {choice === 'yahoo' ? (
          <>
            <p>
              <strong>{tr('Yahoo Finance ist die empfohlene Datenquelle:', 'Yahoo Finance is the recommended data source:')}</strong>{' '}
              {tr('kostenlos, ohne Konto und ohne Schlüssel. Es gibt nichts einzurichten.', 'free, no account and no key. Nothing to set up.')}
            </p>
            <ul>
              <li>{tr('Die App lädt einmal am Tag beim Öffnen die Schlusskurse, direkt von diesem Gerät.', 'Once a day, on opening, the app loads closing prices directly from this device.')}</li>
              <li>{tr('Yahoo bietet dafür keine offizielle Schnittstelle. Ändert Yahoo etwas, behebt das ein App-Update.', 'Yahoo has no official interface for this. If Yahoo changes something, an app update fixes it.')}</li>
              <li>{tr('Nur für den Fall, dass Yahoo dauerhaft ausfällt, gibt es EODHD mit eigenem API-Schlüssel.', 'Only in case Yahoo fails for good, there is EODHD with your own API key.')}</li>
            </ul>
          </>
        ) : (
          <>
            <p>
              <strong>EODHD</strong>{' '}
              {tr('ist ein kostenpflichtiger Kursanbieter. Nur sinnvoll, wenn Yahoo nicht funktioniert.', 'is a paid price provider. Only useful if Yahoo does not work.')}
            </p>
            <ol>
              <li>
                {tr('Auf', 'Sign up at')}{' '}
                <a href="https://eodhd.com" target="_blank" rel="noreferrer">
                  eodhd.com
                </a>
                {tr(' registrieren.', '.')}
              </li>
              <li>
                {tr(
                  'Einen Tarif mit europäischen Börsen und voller Historie wählen (der kostenlose Tarif reicht nicht: nur 1 Jahr Historie, 20 Abrufe pro Tag).',
                  'Choose a plan with European exchanges and full history (the free plan is not enough: only 1 year of history, 20 requests per day).',
                )}
              </li>
              <li>{tr('Den API-Schlüssel aus dem Kundenbereich kopieren, oben einfügen und prüfen.', 'Copy the API key from your account, paste it above and check it.')}</li>
              <li>
                {tr(
                  'Beim Teilen eines Depots wird der Schlüssel mitgegeben; die Großeltern müssen dann nichts einrichten.',
                  'When you share a portfolio, the key goes along; the grandparents then need to set up nothing.',
                )}
              </li>
            </ol>
            <p>{tr('Experimentell: noch nicht mit einem echten EODHD-Schlüssel getestet.', 'Experimental: not yet tested with a real EODHD key.')}</p>
          </>
        )}
      </div>
    </>
  );
}
