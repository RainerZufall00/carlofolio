import { IonButton, IonContent, IonIcon, IonPage } from '@ionic/react';
import { peopleOutline, playCircleOutline, scanOutline } from 'ionicons/icons';
import { useNav } from '../nav';
import { useStore } from '../state';

export function Welcome() {
  const nav = useNav();
  const { setMode, startDemo } = useStore();
  return (
    <IonPage>
      <IonContent fullscreen color="light">
        <div className="welcome page narrow">
          <div className="brand">
            <img src="/icon.svg" alt="" width={96} height={96} />
            <h1>CarloFolio</h1>
            <p>Das Depot für die Enkel, einfach im Blick.</p>
          </div>
          <IonButton expand="block" size="large" onClick={() => nav.push({ name: 'scan' })}>
            <IonIcon slot="start" icon={scanOutline} />
            Ich habe einen QR-Code
          </IonButton>
          <IonButton expand="block" size="large" fill="outline" onClick={() => setMode('parent')}>
            <IonIcon slot="start" icon={peopleOutline} />
            Ich richte Depots ein
          </IonButton>
          <IonButton expand="block" fill="clear" onClick={startDemo}>
            <IonIcon slot="start" icon={playCircleOutline} />
            Erst einmal ausprobieren (Demo)
          </IonButton>
          <p className="footnote">Alle Daten bleiben auf diesem Gerät. Kein Konto, keine Anmeldung.</p>
        </div>
      </IonContent>
    </IonPage>
  );
}
