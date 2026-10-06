// Depot editor (parent mode). Every change is saved immediately.

import { IonButton, IonIcon, IonInput, IonItem, IonItemOption, IonItemOptions, IonItemSliding, IonLabel, IonList, IonNote, useIonAlert } from '@ionic/react';
import { addCircleOutline, trashOutline } from 'ionicons/icons';
import { useState } from 'react';
import { newId } from '../core/storage';
import type { Depot } from '../core/types';
import { describePlan } from '../format';
import { useNav } from '../nav';
import { useStore } from '../state';
import { Section } from './common';
import { Page } from './Page';

export function Editor({ depot }: { depot: Depot }) {
  const nav = useNav();
  const [alert] = useIonAlert();
  const { saveDepot, deleteDepot } = useStore();
  const [childName, setChildName] = useState('');
  const save = (patch: Partial<Depot>) => saveDepot({ ...depot, ...patch });

  const addChild = () => {
    const name = childName.trim();
    if (!name) return;
    save({ children: [...depot.children, { id: newId(6), name }] });
    setChildName('');
  };

  const removeChild = (id: string) => {
    const doIt = () =>
      save({ children: depot.children.filter((c) => c.id !== id), plans: depot.plans.map((p) => (p.childId === id ? { ...p, childId: undefined } : p)) });
    const used = depot.plans.filter((p) => p.childId === id).length;
    if (!used) return doIt();
    void alert({
      header: 'Kind entfernen?',
      message: `${used} Sparplan/-pläne gehören zu diesem Kind. Sie bleiben im Depot, aber ohne Zuordnung.`,
      buttons: [{ text: 'Abbrechen', role: 'cancel' }, { text: 'Entfernen', role: 'destructive', handler: doIt }],
    });
  };

  const removeDepot = () =>
    void alert({
      header: 'Depot löschen?',
      message: `„${depot.name || 'Unbenannt'}“ mit allen Sparplänen wird von diesem Gerät gelöscht.`,
      buttons: [
        { text: 'Abbrechen', role: 'cancel' },
        {
          text: 'Löschen',
          role: 'destructive',
          handler: () => {
            nav.reset({ name: 'home' });
            deleteDepot(depot.id);
          },
        },
      ],
    });

  const childOf = (id?: string) => depot.children.find((c) => c.id === id)?.name;

  return (
    <Page title="Bearbeiten" narrow>
      <IonList inset>
        <IonItem>
          <IonInput
            label="Name"
            labelPlacement="stacked"
            value={depot.name}
            placeholder="z. B. Oma & Opa Müller"
            maxlength={80}
            autoFocus={!depot.name}
            onIonInput={(e) => save({ name: String(e.detail.value ?? '') })}
          />
        </IonItem>
      </IonList>

      <Section title="Kinder" />
      <IonList inset>
        {depot.children.map((c) => (
          <IonItemSliding key={c.id}>
            <IonItem>
              <IonLabel>{c.name}</IonLabel>
              <IonButton slot="end" fill="clear" color="danger" onClick={() => removeChild(c.id)} aria-label={`${c.name} entfernen`}>
                <IonIcon slot="icon-only" icon={trashOutline} />
              </IonButton>
            </IonItem>
            <IonItemOptions side="end">
              <IonItemOption color="danger" onClick={() => removeChild(c.id)}>
                Entfernen
              </IonItemOption>
            </IonItemOptions>
          </IonItemSliding>
        ))}
        <IonItem>
          <IonInput
            aria-label="Name des Kindes"
            placeholder="Kind hinzufügen"
            value={childName}
            maxlength={60}
            onIonInput={(e) => setChildName(String(e.detail.value ?? ''))}
            onKeyDown={(e) => e.key === 'Enter' && addChild()}
          />
          <IonButton slot="end" fill="clear" disabled={!childName.trim()} onClick={addChild} aria-label="Kind hinzufügen">
            <IonIcon slot="icon-only" icon={addCircleOutline} />
          </IonButton>
        </IonItem>
      </IonList>
      <p className="list-footer">Sparpläne können einem Kind zugeordnet werden. Dann gibt es pro Kind eine eigene Ansicht.</p>

      <Section title="Sparpläne & Käufe" />
      <IonList inset>
        {depot.plans.map((p) => (
          <IonItem key={p.id} button detail onClick={() => nav.push({ name: 'plan', depotId: depot.id, planId: p.id })}>
            <IonLabel className="ion-text-wrap">
              <h3>{p.name}</h3>
              <p>{describePlan(p)}</p>
            </IonLabel>
            {childOf(p.childId) && <IonNote slot="end">{childOf(p.childId)}</IonNote>}
          </IonItem>
        ))}
        <IonItem button detail={false} onClick={() => nav.push({ name: 'plan', depotId: depot.id, planId: null })}>
          <IonIcon slot="start" icon={addCircleOutline} color="primary" />
          <IonLabel color="primary">Sparplan oder Kauf hinzufügen</IonLabel>
        </IonItem>
      </IonList>

      <IonList inset>
        <IonItem button detail={false} onClick={removeDepot}>
          <IonLabel color="danger">Depot löschen</IonLabel>
        </IonItem>
      </IonList>
    </Page>
  );
}
