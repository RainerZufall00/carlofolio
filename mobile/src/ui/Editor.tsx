// Depot editor (parent mode). Every change is saved immediately.

import {
  IonButton,
  IonIcon,
  IonInput,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonNote,
  IonSelect,
  IonSelectOption,
  useIonAlert,
} from '@ionic/react';
import { addCircleOutline, trashOutline } from 'ionicons/icons';
import { useState } from 'react';
import { baseOf } from '../core/engine';
import { newId } from '../core/storage';
import type { Depot } from '../core/types';
import { CURRENCIES, currencyName } from '../currency';
import { describePlan } from '../format';
import { useNav } from '../nav';
import { useStore } from '../state';
import { Section } from './common';
import { Page } from './Page';
import { tr } from '../i18n';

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
      header: tr('Kind entfernen?', 'Remove child?'),
      message: tr(
        `${used} Sparplan/-pläne gehören zu diesem Kind. Sie bleiben im Depot, aber ohne Zuordnung.`,
        `${used} savings plan(s) belong to this child. They stay in the portfolio, unassigned.`,
      ),
      buttons: [
        { text: tr('Abbrechen', 'Cancel'), role: 'cancel' },
        { text: tr('Entfernen', 'Remove'), role: 'destructive', handler: doIt },
      ],
    });
  };

  const removeDepot = () =>
    void alert({
      header: tr('Depot löschen?', 'Delete portfolio?'),
      message: tr(
        `„${depot.name || 'Unbenannt'}“ mit allen Sparplänen wird von diesem Gerät gelöscht.`,
        `“${depot.name || 'Untitled'}” and all its savings plans will be deleted from this device.`,
      ),
      buttons: [
        { text: tr('Abbrechen', 'Cancel'), role: 'cancel' },
        {
          text: tr('Löschen', 'Delete'),
          role: 'destructive',
          handler: () => {
            nav.reset({ name: 'home' });
            deleteDepot(depot.id);
          },
        },
      ],
    });

  const childOf = (id?: string) => depot.children.find((c) => c.id === id)?.name;
  const currency = baseOf(depot);
  const currencies = CURRENCIES.includes(currency) ? CURRENCIES : [currency, ...CURRENCIES];

  return (
    <Page title={tr('Bearbeiten', 'Edit')} narrow>
      <IonList inset>
        <IonItem>
          <IonInput
            label="Name"
            labelPlacement="stacked"
            value={depot.name}
            placeholder={tr('z. B. Oma & Opa Müller', 'e.g. Grandma & Grandpa Smith')}
            maxlength={80}
            autoFocus={!depot.name}
            onIonInput={(e) => save({ name: String(e.detail.value ?? '') })}
          />
        </IonItem>
        <IonItem>
          <IonSelect
            label={tr('Währung', 'Currency')}
            value={currency}
            interface="action-sheet"
            cancelText={tr('Abbrechen', 'Cancel')}
            onIonChange={(e) => save({ currency: String(e.detail.value) })}
          >
            {currencies.map((c) => (
              <IonSelectOption key={c} value={c}>
                {`${c} · ${currencyName(c)}`}
              </IonSelectOption>
            ))}
          </IonSelect>
        </IonItem>
      </IonList>
      <p className="list-footer">
        {tr(
          'In dieser Währung wird eingezahlt. Beträge, Werte und Kurse werden darin angezeigt; Wertpapiere in anderen Währungen werden umgerechnet.',
          'The currency the plans are paid in. Amounts, values and prices are shown in it; securities in other currencies are converted.',
        )}
      </p>

      <Section title={tr('Kinder', 'Children')} />
      <IonList inset>
        {depot.children.map((c) => (
          <IonItemSliding key={c.id}>
            <IonItem>
              <IonLabel>{c.name}</IonLabel>
              <IonButton slot="end" fill="clear" color="danger" onClick={() => removeChild(c.id)} aria-label={tr(`${c.name} entfernen`, `Remove ${c.name}`)}>
                <IonIcon slot="icon-only" icon={trashOutline} />
              </IonButton>
            </IonItem>
            <IonItemOptions side="end">
              <IonItemOption color="danger" onClick={() => removeChild(c.id)}>
                {tr('Entfernen', 'Remove')}
              </IonItemOption>
            </IonItemOptions>
          </IonItemSliding>
        ))}
        <IonItem>
          <IonInput
            aria-label={tr('Name des Kindes', 'Child’s name')}
            placeholder={tr('Kind hinzufügen', 'Add child')}
            value={childName}
            maxlength={60}
            onIonInput={(e) => setChildName(String(e.detail.value ?? ''))}
            onKeyDown={(e) => e.key === 'Enter' && addChild()}
          />
          <IonButton slot="end" fill="clear" disabled={!childName.trim()} onClick={addChild} aria-label={tr('Kind hinzufügen', 'Add child')}>
            <IonIcon slot="icon-only" icon={addCircleOutline} />
          </IonButton>
        </IonItem>
      </IonList>
      <p className="list-footer">
        {tr(
          'Sparpläne können einem Kind zugeordnet werden. Dann gibt es pro Kind eine eigene Ansicht.',
          'Savings plans can be assigned to a child. Each child then gets their own view.',
        )}
      </p>

      <Section title={tr('Sparpläne & Käufe', 'Savings plans & purchases')} />
      <IonList inset>
        {depot.plans.map((p) => (
          <IonItem key={p.id} button detail onClick={() => nav.push({ name: 'plan', depotId: depot.id, planId: p.id })}>
            <IonLabel className="ion-text-wrap">
              <h3>{p.name}</h3>
              <p>{describePlan(p, currency)}</p>
            </IonLabel>
            {childOf(p.childId) && <IonNote slot="end">{childOf(p.childId)}</IonNote>}
          </IonItem>
        ))}
        <IonItem button detail={false} onClick={() => nav.push({ name: 'plan', depotId: depot.id, planId: null })}>
          <IonIcon slot="start" icon={addCircleOutline} color="primary" />
          <IonLabel color="primary">{tr('Sparplan oder Kauf hinzufügen', 'Add savings plan or purchase')}</IonLabel>
        </IonItem>
      </IonList>

      <IonList inset>
        <IonItem button detail={false} onClick={removeDepot}>
          <IonLabel color="danger">{tr('Depot löschen', 'Delete portfolio')}</IonLabel>
        </IonItem>
      </IonList>
    </Page>
  );
}
