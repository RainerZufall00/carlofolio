import { BarcodeFormat, BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { Capacitor } from '@capacitor/core';
import { ScanLine } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNav } from '../state';
import { Field, Header } from './common';

export function Scan() {
  const nav = useNav();
  const native = Capacitor.isNativePlatform();
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const started = useRef(false);

  const scan = useCallback(async () => {
    setStatus('');
    try {
      if (Capacitor.getPlatform() === 'android') {
        // Android uses the Google code scanner (Play Services): no camera permission needed.
        const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
        if (!available) {
          setStatus('Scanner wird einmalig installiert, bitte kurz warten …');
          await BarcodeScanner.installGoogleBarcodeScannerModule();
          return;
        }
      } else {
        const { camera } = await BarcodeScanner.requestPermissions();
        if (camera !== 'granted' && camera !== 'limited') {
          setStatus('Bitte in den Einstellungen den Kamerazugriff für CarloFolio erlauben.');
          return;
        }
      }
      const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
      const value = barcodes[0]?.rawValue;
      if (value) nav.replace({ name: 'import', code: value });
    } catch (e) {
      const msg = (e as Error).message ?? '';
      if (!/cancel/i.test(msg)) setStatus(`Scannen nicht möglich: ${msg}`);
    }
  }, [nav]);

  useEffect(() => {
    if (native && !started.current) {
      started.current = true;
      void scan();
    }
  }, [native, scan]);

  return (
    <div className="screen narrow">
      <Header title="QR-Code scannen" />
      {native && (
        <section className="card center">
          <button className="btn primary block big" onClick={scan}>
            <ScanLine size={24} /> Kamera öffnen
          </button>
          {status && <p className="small">{status}</p>}
        </section>
      )}
      <section className="card">
        <Field label={native ? 'Oder Code einfügen' : 'Code einfügen'} hint="Den kopierten Text aus „Depot teilen“ hier einfügen.">
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="carlofolio://import?d=…" />
        </Field>
        <button className="btn block" disabled={!text.trim()} onClick={() => nav.replace({ name: 'import', code: text })}>
          Weiter
        </button>
      </section>
    </div>
  );
}
