import { BarcodeFormat, BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { Capacitor } from '@capacitor/core';
import { IonButton, IonIcon, IonItem, IonList, IonTextarea } from '@ionic/react';
import { cameraOutline } from 'ionicons/icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SHARE_URL } from '../config';
import { useNav } from '../nav';
import { Page } from './Page';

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
    <Page title="Depot übernehmen" narrow>
      {noScanner && (
        <div className="notice">
          Auf diesem Gerät gibt es keinen QR-Scanner (z. B. Tablets ohne Google-Dienste). Lass dir den Link schicken, etwa per E-Mail oder
          Messenger, und füge ihn unten ein.
        </div>
      )}
      {native && !noScanner && (
        <div className="page-actions">
          <IonButton expand="block" size="large" onClick={scan}>
            <IonIcon slot="start" icon={cameraOutline} />
            QR-Code scannen
          </IonButton>
          {status && <p className="list-footer">{status}</p>}
        </div>
      )}
      <IonList inset>
        <IonItem>
          <IonTextarea
            label={native && !noScanner ? 'Oder Link einfügen' : 'Link einfügen'}
            labelPlacement="stacked"
            autoGrow
            rows={3}
            value={text}
            placeholder={`${SHARE_URL}#…`}
            onIonInput={(e) => setText(String(e.detail.value ?? ''))}
          />
        </IonItem>
      </IonList>
      <p className="list-footer">Den Link aus „Teilen“ (Nachricht, E-Mail) hier einfügen.</p>
      <div className="page-actions">
        <IonButton expand="block" fill="outline" disabled={!text.trim()} onClick={() => nav.replace({ name: 'import', code: text })}>
          Weiter
        </IonButton>
      </div>
    </Page>
  );
}
