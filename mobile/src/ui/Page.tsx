// Page scaffold: navigation bar with back button and actions, iOS large title that collapses
// into the bar on scroll, optional pull-to-refresh, demo notice. Ionic renders the iOS or
// the Material variant depending on the platform.

import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import type { ReactNode } from 'react';
import { useNav } from '../nav';
import { useStore } from '../state';
import { tr } from '../i18n';

interface Props {
  title: string;
  /** Lines directly under the (large) title, above everything else. */
  subtitle?: ReactNode;
  back?: boolean;
  /** Buttons at the end of the navigation bar. */
  actions?: ReactNode;
  /** Pull-to-refresh handler; the spinner stays until it resolves. */
  onRefresh?: () => Promise<unknown>;
  /** Narrow, centered column for forms on tablets. */
  narrow?: boolean;
  children: ReactNode;
}

export function Page({ title, subtitle, back = true, actions, onRefresh, narrow, children }: Props) {
  const { demo, endDemo } = useStore();
  const nav = useNav();
  return (
    <IonPage>
      <IonHeader translucent>
        <IonToolbar>
          {back && (
            <IonButtons slot="start">
              <IonBackButton defaultHref="/" />
            </IonButtons>
          )}
          <IonTitle>{title}</IonTitle>
          {actions && <IonButtons slot="end">{actions}</IonButtons>}
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen color="light">
        <IonHeader collapse="condense">
          <IonToolbar color="light">
            <IonTitle size="large">{title}</IonTitle>
          </IonToolbar>
        </IonHeader>
        {onRefresh && (
          <IonRefresher slot="fixed" onIonRefresh={(e) => void onRefresh().finally(() => e.detail.complete())}>
            <IonRefresherContent />
          </IonRefresher>
        )}
        <div className={narrow ? 'page narrow' : 'page'}>
          {subtitle}
          {demo && (
            <div className="notice demo-notice">
              <span>{tr('Demo mit Beispieldaten, nichts wird gespeichert.', 'Demo with sample data, nothing is saved.')}</span>
              <IonButton
                size="small"
                fill="clear"
                onClick={() => {
                  endDemo();
                  nav.reset({ name: 'home' });
                }}
              >
                {tr('Beenden', 'End')}
              </IonButton>
            </div>
          )}
          {children}
        </div>
      </IonContent>
    </IonPage>
  );
}
