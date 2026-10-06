import { BarcodeFormat, BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { Capacitor } from '@capacitor/core';
import { ScanLine } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SHARE_URL } from '../config';
import { useNav } from '../state';
import { Field, Header } from './common';

export function Scan() {
  const nav = useNav();
  const native = Capacitor.isNativePlatform();
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const [noScanner, setNoScanner] = useState(false);
  const started = useRef(false);

  const scan = useCallback(async () => {
    setStatus('');
    try {
      if (Capacitor.getPlatform() === 'android') {
        // Android uses the Google code scanner (Play Services): no camera permission needed.
        // Devices without Google services (e.g. Amazon Fire tablets) have none: paste instead.
        let available = false;
        try {
          ({ available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable());
          if (!available) await BarcodeScanner.installGoogleBarcodeScannerModule();
        } catch {
          setNoScanner(true);
          return;
        }
        if (!available) {
          setStatus('Der Scanner wird einmalig geladen. Danach bitte erneut auf „Kamera öffnen“ tippen.');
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
      {noScanner && (
        <div className="banner">
          Auf diesem Gerät gibt es keinen QR-Scanner (z. B. Tablets ohne Google-Dienste). Lass dir den Code als Text schicken,
          etwa per E-Mail oder Messenger, und füge ihn unten ein.
        </div>
      )}
      {native && !noScanner && (
        <section className="card center">
          <button className="btn primary block big" onClick={scan}>
            <ScanLine size={24} /> Kamera öffnen
          </button>
          {status && <p className="small">{status}</p>}
        </section>
      )}
      <section className="card">
        <Field label={native && !noScanner ? 'Oder Code einfügen' : 'Code einfügen'} hint="Den kopierten Text aus „Depot teilen“ hier einfügen.">
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={`${SHARE_URL}#…`} />
        </Field>
        <button className="btn block" disabled={!text.trim()} onClick={() => nav.replace({ name: 'import', code: text })}>
          Weiter
        </button>
      </section>
    </div>
  );
}
