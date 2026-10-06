import { IonButton, IonInput, IonItem, IonLabel, IonList, IonNote, IonSegment, IonSegmentButton, IonSpinner } from '@ionic/react';
import { useState } from 'react';
import { PRIVACY_URL, REPO_URL } from '../config';
import { hashPin, newId } from '../core/storage';
import { useNav } from '../nav';
import { providerFor } from '../services';
import { usePrices, useStore } from '../state';
import { Section } from './common';
import { Page } from './Page';

export function Settings() {
  const nav = useNav();
  const { state, update, setMode, demo, endDemo } = useStore();
  const parent = state.mode === 'parent';
  const [pinInput, setPinInput] = useState('');
  const [newPin, setNewPin] = useState('');
  const [error, setError] = useState('');

  const switchMode = async (mode: 'parent' | 'viewer') => {
    setError('');
    if (mode === 'parent' && state.pin) {
      if ((await hashPin(pinInput, state.pin.salt)) !== state.pin.hash) {
        setError('Falsche PIN');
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
    <Page title="Einstellungen" narrow>
      <Section title="Modus" />
      <IonList inset>
        <IonItem>
          <IonLabel>Aktuell</IonLabel>
          <IonNote slot="end">{parent ? 'Eltern' : 'Großeltern'}</IonNote>
        </IonItem>
        {!parent && state.pin && (
          <IonItem>
            <IonInput
              label="PIN für den Eltern-Modus"
              labelPlacement="stacked"
              type="password"
              inputmode="numeric"
              value={pinInput}
              onIonInput={(e) => setPinInput(String(e.detail.value ?? ''))}
            />
          </IonItem>
        )}
        <IonItem button detail={false} onClick={() => switchMode(parent ? 'viewer' : 'parent')}>
          <IonLabel color="primary">{parent ? 'Zum Großeltern-Modus wechseln' : 'Zum Eltern-Modus wechseln'}</IonLabel>
        </IonItem>
      </IonList>
      <p className="list-footer">
        {error ? <span className="error">{error}</span> : 'Im Eltern-Modus werden Depots angelegt, bearbeitet und geteilt. Der Großeltern-Modus zeigt nur an.'}
      </p>

      {parent && (
        <>
          <Section title="PIN" />
          <IonList inset>
            {state.pin ? (
              <IonItem button detail={false} onClick={() => update((s) => ({ ...s, pin: null }))}>
                <IonLabel color="danger">PIN entfernen</IonLabel>
              </IonItem>
            ) : (
              <IonItem>
                <IonInput
                  aria-label="Neue PIN"
                  type="password"
                  inputmode="numeric"
                  placeholder="4–8 Ziffern"
                  value={newPin}
                  onIonInput={(e) => setNewPin(String(e.detail.value ?? '').replace(/\D/g, '').slice(0, 8))}
                />
                <IonButton slot="end" fill="clear" disabled={newPin.length < 4} onClick={savePin}>
                  Setzen
                </IonButton>
              </IonItem>
            )}
          </IonList>
          <p className="list-footer">Schützt den Eltern-Modus vor versehentlichem Bearbeiten, z. B. wenn die Großeltern dieses Gerät nutzen.</p>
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
            <IonLabel color="primary">Demo beenden</IonLabel>
          </IonItem>
        )}
        <IonItem button detail href={PRIVACY_URL} target="_blank">
          <IonLabel>Datenschutz</IonLabel>
        </IonItem>
        <IonItem button detail href={REPO_URL} target="_blank">
          <IonLabel>Quellcode (Open Source)</IonLabel>
        </IonItem>
      </IonList>
      <p className="footnote">CarloFolio · Alle Daten bleiben auf diesem Gerät. Keine Anlageberatung.</p>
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
        <Section title="Kursdaten" />
        <IonList inset>
          <IonItem>
            <IonLabel>Quelle</IonLabel>
            <IonNote slot="end">Beispielkurse (Demo)</IonNote>
          </IonItem>
        </IonList>
        <p className="list-footer">Im Demo-Modus werden erfundene Kurse verwendet, ohne Internet.</p>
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
      if (!found.length) throw new Error('Testabfrage ohne Ergebnis');
      update((s) => ({ ...s, provider: { id: 'eodhd', key: k } }));
      setStatus({ ok: true, text: 'Schlüssel funktioniert und ist gespeichert.' });
    } catch (e) {
      setStatus({ ok: false, text: (e as Error).message });
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <Section title="Kursdaten" />
      <IonList inset>
        {parent ? (
          <IonItem lines="none">
            <IonSegment value={choice} onIonChange={(e) => (e.detail.value === 'yahoo' ? selectYahoo() : setChoice('eodhd'))}>
              <IonSegmentButton value="yahoo">
                <IonLabel>Yahoo (empfohlen)</IonLabel>
              </IonSegmentButton>
              <IonSegmentButton value="eodhd">
                <IonLabel>EODHD</IonLabel>
              </IonSegmentButton>
            </IonSegment>
          </IonItem>
        ) : (
          <IonItem>
            <IonLabel>Quelle</IonLabel>
            <IonNote slot="end">{state.provider.id === 'eodhd' ? 'EODHD' : 'Yahoo Finance'}</IonNote>
          </IonItem>
        )}
        {parent && choice === 'eodhd' && (
          <IonItem>
            <IonInput
              aria-label="API-Schlüssel"
              type="password"
              autocomplete="off"
              spellcheck={false}
              placeholder="API-Schlüssel"
              value={key}
              onIonInput={(e) => setKey(String(e.detail.value ?? ''))}
            />
            <IonButton slot="end" fill="clear" disabled={!key.trim() || checking} onClick={saveKey}>
              {checking ? <IonSpinner name="dots" /> : 'Prüfen'}
            </IonButton>
          </IonItem>
        )}
        <IonItem button detail={false} disabled={refreshing} onClick={() => refresh(true)}>
          <IonLabel color="primary">{refreshing ? 'Lade …' : 'Kurse jetzt aktualisieren'}</IonLabel>
        </IonItem>
      </IonList>
      <div className="list-footer">
        {status && <p className={status.ok ? 'pos' : 'error'}>{status.text}</p>}
        {choice === 'yahoo' ? (
          <>
            <p>
              <strong>Yahoo Finance ist die empfohlene Datenquelle:</strong> kostenlos, ohne Konto und ohne Schlüssel. Es gibt nichts
              einzurichten.
            </p>
            <ul>
              <li>Die App lädt einmal am Tag beim Öffnen die Schlusskurse, direkt von diesem Gerät.</li>
              <li>Yahoo bietet dafür keine offizielle Schnittstelle. Ändert Yahoo etwas, behebt das ein App-Update.</li>
              <li>Nur für den Fall, dass Yahoo dauerhaft ausfällt, gibt es EODHD mit eigenem API-Schlüssel.</li>
            </ul>
          </>
        ) : (
          <>
            <p>
              <strong>EODHD</strong> ist ein kostenpflichtiger Kursanbieter. Nur sinnvoll, wenn Yahoo nicht funktioniert.
            </p>
            <ol>
              <li>
                Auf{' '}
                <a href="https://eodhd.com" target="_blank" rel="noreferrer">
                  eodhd.com
                </a>{' '}
                registrieren.
              </li>
              <li>Einen Tarif mit europäischen Börsen und voller Historie wählen (der kostenlose Tarif reicht nicht: nur 1 Jahr Historie, 20 Abrufe pro Tag).</li>
              <li>Den API-Schlüssel aus dem Kundenbereich kopieren, oben einfügen und prüfen.</li>
              <li>Beim Teilen eines Depots wird der Schlüssel mitgegeben; die Großeltern müssen dann nichts einrichten.</li>
            </ol>
            <p>Experimentell: noch nicht mit einem echten EODHD-Schlüssel getestet.</p>
          </>
        )}
      </div>
    </>
  );
}
