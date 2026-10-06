import { useState } from 'react';
import { hashPin, newId } from '../core/storage';
import { PRIVACY_URL, REPO_URL } from '../config';
import { providerFor } from '../services';
import { useNav, usePrices, useStore } from '../state';
import { Field, Header, Segmented } from './common';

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
    <div className="screen narrow">
      <Header title="Einstellungen" />

      <section className="card">
        <h2>Modus</h2>
        <p className="muted small">
          Im Eltern-Modus werden Depots angelegt, bearbeitet und per QR-Code geteilt. Der Großeltern-Modus zeigt nur an.
        </p>
        {parent ? (
          <button className="btn block" onClick={() => switchMode('viewer')}>
            Zum Großeltern-Modus wechseln
          </button>
        ) : (
          <>
            {state.pin && (
              <Field label="PIN für den Eltern-Modus">
                <input type="password" inputMode="numeric" value={pinInput} onChange={(e) => setPinInput(e.target.value)} />
              </Field>
            )}
            <button className="btn block" onClick={() => switchMode('parent')}>
              Zum Eltern-Modus wechseln
            </button>
          </>
        )}
        {error && <p className="error small">{error}</p>}
      </section>

      {parent && (
        <section className="card">
          <h2>PIN</h2>
          <p className="muted small">
            Schützt den Eltern-Modus vor versehentlichem Bearbeiten, z. B. wenn die Großeltern dieses Gerät nutzen.
          </p>
          {state.pin ? (
            <button className="btn block" onClick={() => update((s) => ({ ...s, pin: null }))}>
              PIN entfernen
            </button>
          ) : (
            <div className="inline">
              <input type="password" inputMode="numeric" placeholder="4–8 Ziffern" value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 8))} />
              <button className="btn" disabled={newPin.length < 4} onClick={savePin}>
                Setzen
              </button>
            </div>
          )}
        </section>
      )}

      <DataSource />
      {demo && (
        <button className="btn block" onClick={endDemo}>
          Demo beenden
        </button>
      )}
      <p className="disclaimer">
        CarloFolio · Alle Daten bleiben auf diesem Gerät. Keine Anlageberatung.
        <br />
        <a href={PRIVACY_URL} target="_blank" rel="noreferrer">
          Datenschutz
        </a>
        {' · '}
        <a href={REPO_URL} target="_blank" rel="noreferrer">
          Quellcode (Open Source)
        </a>
      </p>
    </div>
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
      <section className="card">
        <h2>Kursdaten</h2>
        <p className="muted small">Im Demo-Modus werden erfundene Beispielkurse verwendet, ohne Internet.</p>
      </section>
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
    <section className="card">
      <h2>Kursdaten</h2>
      {parent && (
        <Segmented<'yahoo' | 'eodhd'>
          label="Datenquelle"
          value={choice}
          onChange={(v) => (v === 'yahoo' ? selectYahoo() : setChoice('eodhd'))}
          options={[
            { value: 'yahoo', label: 'Yahoo (empfohlen)' },
            { value: 'eodhd', label: 'EODHD' },
          ]}
        />
      )}
      {choice === 'yahoo' ? (
        <div className="small">
          <p>
            <strong>Yahoo Finance ist die empfohlene Datenquelle:</strong> kostenlos, ohne Konto und ohne Schlüssel. Es gibt nichts
            einzurichten.
          </p>
          <ul className="muted">
            <li>Die App lädt einmal am Tag beim Öffnen die Schlusskurse, direkt von diesem Gerät.</li>
            <li>Yahoo bietet dafür keine offizielle Schnittstelle. Ändert Yahoo etwas, behebt das ein App-Update.</li>
            <li>Nur für den Fall, dass Yahoo dauerhaft ausfällt, gibt es EODHD mit eigenem API-Schlüssel.</li>
          </ul>
        </div>
      ) : (
        <div className="small">
          <p>
            <strong>EODHD</strong> ist ein kostenpflichtiger Kursanbieter. Nur sinnvoll, wenn Yahoo nicht funktioniert.
          </p>
          <ol className="muted">
            <li>
              Auf{' '}
              <a href="https://eodhd.com" target="_blank" rel="noreferrer">
                eodhd.com
              </a>{' '}
              registrieren.
            </li>
            <li>Einen Tarif mit europäischen Börsen und voller Historie wählen (der kostenlose Tarif reicht nicht: nur 1 Jahr Historie, 20 Abrufe pro Tag).</li>
            <li>Den API-Schlüssel aus dem Kundenbereich kopieren und hier einfügen.</li>
            <li>Beim Teilen eines Depots kann der Schlüssel mitgegeben werden; die Großeltern müssen dann nichts einrichten.</li>
          </ol>
          {parent && (
            <div className="inline">
              <input type="password" autoComplete="off" spellCheck={false} placeholder="API-Schlüssel" value={key} onChange={(e) => setKey(e.target.value)} />
              <button className="btn" disabled={!key.trim() || checking} onClick={saveKey}>
                {checking ? 'Prüfe …' : 'Prüfen'}
              </button>
            </div>
          )}
          {status && <p className={status.ok ? 'pos' : 'error'}>{status.text}</p>}
          <p className="muted">Experimentell: noch nicht mit einem echten EODHD-Schlüssel getestet.</p>
        </div>
      )}
      <button className="btn block" disabled={refreshing} onClick={() => refresh(true)}>
        {refreshing ? 'Lade …' : 'Kurse jetzt aktualisieren'}
      </button>
    </section>
  );
}
