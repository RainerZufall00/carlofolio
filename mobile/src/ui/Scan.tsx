import { BarcodeFormat, BarcodeScanner, type ScanOptions } from '@capacitor-mlkit/barcode-scanning';
import { Capacitor } from '@capacitor/core';
import { IonButton, IonIcon, IonItem, IonList, IonTextarea } from '@ionic/react';
import { cameraOutline, settingsOutline } from 'ionicons/icons';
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
  const [denied, setDenied] = useState(false);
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
        // iOS asks only once: after a "Don't Allow" this returns at once, without a dialog.
        // Changing the switch in Settings restarts the app, so there is nothing to wait for.
        const { camera } = await BarcodeScanner.requestPermissions();
        const allowed = camera === 'granted' || camera === 'limited';
        setDenied(!allowed);
        if (!allowed) return;
      }
      // Multitasking: otherwise the camera stays black next to another app (iPad, iPhone Duo).
      // The native scan() reads this too; the plugin only declares it for startScan().
      const options = { formats: [BarcodeFormat.QrCode], enableMultitaskingCameraAccess: true } as ScanOptions;
      const { barcodes } = await BarcodeScanner.scan(options);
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
      {denied && (
        <div className="notice">
          {tr(
            'CarloFolio darf die Kamera noch nicht benutzen. Tippe auf „Kamera erlauben“ und schalte in den Einstellungen die Kamera ein.',
            'CarloFolio isn’t allowed to use the camera yet. Tap “Allow camera” and turn on Camera in Settings.',
          )}
        </div>
      )}
      {native && !noScanner && (
        <div className="page-actions">
          {denied ? (
            <IonButton expand="block" size="large" onClick={() => void BarcodeScanner.openSettings()}>
              <IonIcon slot="start" icon={settingsOutline} />
              {tr('Kamera erlauben', 'Allow camera')}
            </IonButton>
          ) : (
            <IonButton expand="block" size="large" onClick={scan}>
              <IonIcon slot="start" icon={cameraOutline} />
              {tr('QR-Code scannen', 'Scan QR code')}
            </IonButton>
          )}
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
