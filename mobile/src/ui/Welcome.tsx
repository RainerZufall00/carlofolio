import { IonButton, IonContent, IonIcon } from '@ionic/react';
import { peopleOutline, playCircleOutline, scanOutline } from 'ionicons/icons';
import { useNav } from '../nav';
import { useStore } from '../state';
import { tr } from '../i18n';
import { PageFrame } from './Page';

export function Welcome() {
  const nav = useNav();
  const { setMode, startDemo } = useStore();
  return (
    <PageFrame>
      <IonContent fullscreen color="light">
        <div className="welcome page narrow">
          <div className="brand">
            <img src="/icon.svg" alt="" width={96} height={96} />
            <h1>CarloFolio</h1>
            <p>{tr('Das Depot für die Enkel, einfach im Blick.', 'Your grandchildren’s savings, at a glance.')}</p>
          </div>
          <IonButton expand="block" size="large" onClick={() => nav.push({ name: 'scan' })}>
            <IonIcon slot="start" icon={scanOutline} />
            {tr('Ich habe einen QR-Code', 'I have a QR code')}
          </IonButton>
          <IonButton expand="block" size="large" fill="outline" onClick={() => setMode('parent')}>
            <IonIcon slot="start" icon={peopleOutline} />
            {tr('Ich richte Depots ein', 'I set up portfolios')}
          </IonButton>
          <IonButton expand="block" fill="clear" onClick={startDemo}>
            <IonIcon slot="start" icon={playCircleOutline} />
            {tr('Erst einmal ausprobieren (Demo)', 'Try it first (demo)')}
          </IonButton>
          <p className="footnote">{tr('Alle Daten bleiben auf diesem Gerät. Kein Konto, keine Anmeldung.', 'All data stays on this device. No account, no sign-up.')}</p>
        </div>
      </IonContent>
    </PageFrame>
  );
}
