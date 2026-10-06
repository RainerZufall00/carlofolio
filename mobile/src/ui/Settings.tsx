import { useState } from 'react';
import { hashPin, newId } from '../core/storage';
import { useNav, usePrices, useStore } from '../state';
import { Field, Header, Segmented } from './common';

export function Settings() {
  const nav = useNav();
  const { state, update, setMode } = useStore();
  const { refresh, refreshing } = usePrices();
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

      <section className="card">
        <h2>Kursdaten</h2>
        <Segmented label="Datenquelle" value="yahoo" onChange={() => undefined} options={[{ value: 'yahoo', label: 'Yahoo Finance' }]} />
        <p className="muted small">
          Ohne API-Schlüssel. Die Schlusskurse werden einmal am Tag beim Öffnen der App direkt von diesem Gerät geladen und hier
          gespeichert. War die App länger zu, werden die fehlenden Tage und Käufe automatisch nachgeholt.
        </p>
        <button className="btn block" disabled={refreshing} onClick={() => refresh(true)}>
          {refreshing ? 'Lade …' : 'Alle Kurse jetzt aktualisieren'}
        </button>
      </section>

      <p className="disclaimer">CarloFolio · Alle Daten bleiben auf diesem Gerät. Keine Anlageberatung.</p>
    </div>
  );
}
