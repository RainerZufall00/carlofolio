import { BarcodeFormat, BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { Capacitor } from '@capacitor/core';
import { IonButton, IonIcon, IonItem, IonList, IonTextarea } from '@ionic/react';
import { cameraOutline } from 'ionicons/icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SHARE_URL } from '../config';
import { useNav } from '../nav';
import { Page } from './Page';
import { tr } from '../i18n';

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
          setStatus(tr('Der Scanner wird einmalig geladen. Danach bitte erneut auf „QR-Code scannen“ tippen.', 'The scanner is being installed once. Then tap “Scan QR code” again.'));
          return;
        }
      } else {
        const { camera } = await BarcodeScanner.requestPermissions();
        if (camera !== 'granted' && camera !== 'limited') {
          setStatus(tr('Bitte in den Einstellungen den Kamerazugriff für CarloFolio erlauben.', 'Please allow camera access for CarloFolio in Settings.'));
          return;
        }
      }
      const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
      const value = barcodes[0]?.rawValue;
      if (value) nav.replace({ name: 'import', code: value });
    } catch (e) {
      const msg = (e as Error).message ?? '';
      if (!/cancel/i.test(msg)) setStatus(`${tr('Scannen nicht möglich', 'Cannot scan')}: ${msg}`);
    }
  }, [nav]);

  useEffect(() => {
    if (native && !started.current) {
      started.current = true;
      void scan();
    }
  }, [native, scan]);

  return (
    <Page title={tr('Depot übernehmen', 'Add portfolio')} narrow>
      {noScanner && (
        <div className="notice">
          {tr(
            'Auf diesem Gerät gibt es keinen QR-Scanner (z. B. Tablets ohne Google-Dienste). Lass dir den Link schicken, etwa per E-Mail oder Messenger, und füge ihn unten ein.',
            'This device has no QR scanner (e.g. tablets without Google services). Have the link sent to you, by email or messenger, and paste it below.',
          )}
        </div>
      )}
      {native && !noScanner && (
        <div className="page-actions">
          <IonButton expand="block" size="large" onClick={scan}>
            <IonIcon slot="start" icon={cameraOutline} />
            {tr('QR-Code scannen', 'Scan QR code')}
          </IonButton>
          {status && <p className="list-footer">{status}</p>}
        </div>
      )}
      <IonList inset>
        <IonItem>
          <IonTextarea
            label={native && !noScanner ? tr('Oder Link einfügen', 'Or paste link') : tr('Link einfügen', 'Paste link')}
            labelPlacement="stacked"
            autoGrow
            rows={3}
            value={text}
            placeholder={`${SHARE_URL}#…`}
            onIonInput={(e) => setText(String(e.detail.value ?? ''))}
          />
        </IonItem>
      </IonList>
      <p className="list-footer">{tr('Den Link aus „Teilen“ (Nachricht, E-Mail) hier einfügen.', 'Paste the link from “Share” (message, email) here.')}</p>
      <div className="page-actions">
        <IonButton expand="block" fill="outline" disabled={!text.trim()} onClick={() => nav.replace({ name: 'import', code: text })}>
          {tr('Weiter', 'Continue')}
        </IonButton>
      </div>
    </Page>
  );
}
