import { Capacitor } from '@capacitor/core';
import { Share as NativeShare } from '@capacitor/share';
import { IonButton, IonIcon, IonItem, IonList, IonToggle, useIonToast } from '@ionic/react';
import { copyOutline, shareOutline } from 'ionicons/icons';
import { useEffect, useMemo, useState } from 'react';
import { encode } from 'uqr';
import { encodeDepot } from '../core/codec';
import type { Depot } from '../core/types';
import { shareLink } from '../config';
import { useStore } from '../state';
import { Page } from './Page';
import { tr } from '../i18n';

/** QR modules as one SVG path (one DOM node instead of one per module). */
function qrPath(text: string): { d: string; size: number } {
  const { data, size } = encode(text, { ecc: 'M', border: 2 });
  let d = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y][x]) d += `M${x} ${y}h1v1h-1z`;
  return { d, size };
}

export function Share({ depot }: { depot: Depot }) {
  const { state } = useStore();
  const hasKey = state.provider.id !== 'yahoo';
  // On by default (owner's decision): grandparents get prices without setting anything up.
  // The checkbox explains that the key then sits in chats, clipboards and screenshots.
  const [withKey, setWithKey] = useState(true);
  const [link, setLink] = useState('');
  const [toast] = useIonToast();

  useEffect(() => {
    void encodeDepot(depot, hasKey && withKey ? state.provider : undefined).then((p) => setLink(shareLink(p)));
  }, [depot, hasKey, withKey, state.provider]);
  // The QR code holds the same https link: scanned with the normal camera app it opens the
  // landing page, which hands over to the app; the in-app scanner reads it directly.
  const qr = useMemo(() => (link ? qrPath(link) : null), [link]);

  const message = tr(
    `Depot „${depot.name}“ für die CarloFolio-App. Zum Übernehmen antippen:\n${link}`,
    `Portfolio “${depot.name}” for the CarloFolio app. Tap to add it:\n${link}`,
  );
  const send = async () => {
    if (Capacitor.isNativePlatform()) await NativeShare.share({ title: `CarloFolio: ${depot.name}`, text: message }).catch(() => undefined);
    else if (navigator.share) await navigator.share({ title: `CarloFolio: ${depot.name}`, text: message }).catch(() => undefined);
    else await copy();
  };
  const copy = async () => {
    await navigator.clipboard.writeText(link);
    void toast({ message: tr('Link kopiert', 'Link copied'), duration: 1500, position: 'middle' });
  };

  return (
    <Page title={tr('Teilen', 'Share')} narrow>
      <div className="tile qr-tile">
        {qr && (
          // Always dark on white, also in dark mode: scanners need the contrast.
          <svg className="qr" viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" role="img" aria-label={tr('QR-Code des Depots', 'QR code of the portfolio')}>
            <rect width={qr.size} height={qr.size} fill="#fff" />
            <path d={qr.d} fill="#000" />
          </svg>
        )}
        <div className="qr-name">{depot.name}</div>
      </div>
      <div className="page-actions">
        <IonButton expand="block" onClick={send} disabled={!link}>
          <IonIcon slot="start" icon={shareOutline} />
          {tr('Link senden', 'Send link')}
        </IonButton>
        <IonButton expand="block" fill="outline" onClick={copy} disabled={!link}>
          <IonIcon slot="start" icon={copyOutline} />
          {tr('Link kopieren', 'Copy link')}
        </IonButton>
      </div>

      {hasKey && (
        <>
          <IonList inset>
            <IonItem>
              <IonToggle checked={withKey} onIonChange={(e) => setWithKey(e.detail.checked)}>
                {tr('API-Schlüssel mitgeben', 'Include API key')}
              </IonToggle>
            </IonItem>
          </IonList>
          <p className="list-footer">
            {tr(
              'Dann lädt das andere Gerät die Kurse ebenfalls über EODHD. Wer den Code oder Link hat, kann den Schlüssel nutzen; alle Geräte teilen sich sein Tageslimit. Ohne Schlüssel nutzt das andere Gerät Yahoo Finance.',
              'The other device then also loads prices from EODHD. Anyone with the code or link can use the key; all devices share its daily limit. Without the key, the other device uses Yahoo Finance.',
            )}
          </p>
        </>
      )}

      <ol className="steps">
        <li>{tr('CarloFolio auf dem Handy oder Tablet der Großeltern installieren.', 'Install CarloFolio on the grandparents’ phone or tablet.')}</li>
        <li>{tr('Diesen Code mit der Kamera scannen, oder den Link schicken und dort antippen.', 'Scan this code with the camera, or send the link and tap it there.')}</li>
        <li>{tr('Nach Änderungen einfach erneut teilen: Das Depot wird aktualisiert.', 'After changes, simply share again: the portfolio is updated.')}</li>
      </ol>
      <p className="list-footer">
        {tr(
          `Der Code enthält nur Namen und Sparpläne (${depot.plans.length}), keine Kontodaten. Die Daten stehen im Link hinter dem „#“ und werden beim Öffnen nicht an einen Server übertragen.`,
          `The code contains only names and savings plans (${depot.plans.length}), no account data. The data sits in the link after the “#” and is not sent to any server when opened.`,
        )}
      </p>
    </Page>
  );
}
