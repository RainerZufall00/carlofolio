// Add or edit one savings plan / one-off purchase. The ISIN is resolved to a listing here,
// once, so viewer devices never need the search endpoint.

import {
  IonButton,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
 
  IonNote,
  IonRadio,
  IonRadioGroup,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  useIonAlert,
} from '@ionic/react';
import { useState } from 'react';
import { isoFromDay, today } from '../core/dates';
import { DEMO_ISINS } from '../core/demo';
import { isIsin, type Listing } from '../core/provider';
import { newId } from '../core/storage';
import type { Depot, Plan, PlanType } from '../core/types';
import { fmtEur } from '../format';
import { services } from '../services';
import { useNav } from '../nav';
import { useStore } from '../state';
import { Section } from './common';
import { Page } from './Page';

// Local calendar day: toISOString() would be UTC and prefill yesterday after midnight.
const isoToday = () => isoFromDay(today());

export function PlanForm({ depot, plan }: { depot: Depot; plan: Plan | null }) {
  const nav = useNav();
  const [alert] = useIonAlert();
  const { saveDepot, demo } = useStore();

  const [query, setQuery] = useState(plan?.isin || plan?.ticker || '');
  const [listings, setListings] = useState<Listing[]>([]);
  const [listing, setListing] = useState<Listing | null>(
    plan ? { symbol: plan.ticker, name: plan.name, currency: plan.currency, exchange: '', price: null } : null,
  );
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const [name, setName] = useState(plan?.name ?? '');
  const [amount, setAmount] = useState(plan ? String(plan.amount).replace('.', ',') : '50');
  const [type, setType] = useState<PlanType>(plan?.type ?? 'recurring');
  const [start, setStart] = useState(plan?.start ?? isoToday());
  const [day, setDay] = useState(plan?.day ?? 1);
  const [end, setEnd] = useState(plan?.end ?? '');
  const [childId, setChildId] = useState(plan?.childId ?? '');

  const search = async () => {
    setSearching(true);
    setSearchError('');
    try {
      const found = await services.provider.resolve(query);
      setListings(found);
      if (found.length) pick(found[0]);
      else setSearchError('Nichts gefunden. Bitte ISIN oder Börsenkürzel prüfen.');
    } catch (e) {
      setSearchError((e as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const pick = (l: Listing) => {
    setListing(l);
    if (!plan || !name || name === listing?.name) setName(l.name);
  };

  // "1.000,50" (German) and "12.5" both work.
  const amountNum = Number(amount.includes(',') ? amount.replace(/\./g, '').replace(',', '.') : amount);
  const valid = listing && amountNum > 0 && amountNum <= 1e9 && /^\d{4}-\d{2}-\d{2}$/.test(start) && (!end || end >= start);

  const save = () => {
    if (!valid) return;
    const next: Plan = {
      id: plan?.id ?? newId(6),
      isin: isIsin(query.trim().toUpperCase()) ? query.trim().toUpperCase() : (plan?.isin ?? ''),
      ticker: listing.symbol,
      currency: listing.currency,
      name: name.trim() || listing.name,
      amount: Math.round(amountNum * 100) / 100,
      type,
      start,
    };
    if (type === 'recurring') {
      next.day = day;
      if (end) next.end = end;
    }
    if (childId) next.childId = childId;
    const plans = plan ? depot.plans.map((p) => (p.id === plan.id ? next : p)) : [...depot.plans, next];
    saveDepot({ ...depot, plans });
    nav.back();
  };

  const remove = () => {
    if (!plan) return;
    void alert({
      header: 'Löschen?',
      message: `„${plan.name}“ wird aus dem Depot entfernt.`,
      buttons: [
        { text: 'Abbrechen', role: 'cancel' },
        {
          text: 'Löschen',
          role: 'destructive',
          handler: () => {
            nav.back();
            saveDepot({ ...depot, plans: depot.plans.filter((p) => p.id !== plan.id) });
          },
        },
      ],
    });
  };

  return (
    <Page
      title={plan ? 'Sparplan' : 'Neuer Sparplan'}
      narrow
      actions={
        <IonButton strong disabled={!valid} onClick={save}>
          Sichern
        </IonButton>
      }
    >
      <Section title="Wertpapier" />
      <IonList inset>
        <IonItem>
          <IonInput
            label="ISIN oder Kürzel"
            labelPlacement="stacked"
            value={query}
            placeholder="z. B. IE00B4L5Y983"
            autocapitalize="characters"
            autocorrect={false}
            spellcheck={false}
            onIonInput={(e) => setQuery(String(e.detail.value ?? ''))}
            onKeyDown={(e) => e.key === 'Enter' && search()}
          />
          <IonButton slot="end" fill="clear" disabled={searching || !query.trim()} onClick={search}>
            {searching ? <IonSpinner name="dots" /> : 'Suchen'}
          </IonButton>
        </IonItem>
        {listings.length > 1 && (
          <IonRadioGroup value={listing?.symbol} onIonChange={(e) => pick(listings.find((l) => l.symbol === e.detail.value)!)}>
            {listings.map((l) => (
              <IonItem key={l.symbol}>
                <IonRadio value={l.symbol} justify="space-between">
                  <IonLabel className="ion-text-wrap">
                    <h3>{l.exchange || l.symbol}</h3>
                    <p>
                      {l.symbol} · {l.currency}
                      {l.price != null && ` · ${l.price.toLocaleString('de-DE')} ${l.currency}`}
                    </p>
                  </IonLabel>
                </IonRadio>
              </IonItem>
            ))}
          </IonRadioGroup>
        )}
        {listing && (
          <IonItem>
            <IonLabel>Börsenkürzel</IonLabel>
            <IonNote slot="end">
              {listing.symbol} · {listing.currency}
            </IonNote>
          </IonItem>
        )}
        <IonItem>
          <IonInput
            label="Anzeigename"
            labelPlacement="stacked"
            value={name}
            placeholder="z. B. Weltweit (MSCI World)"
            maxlength={120}
            onIonInput={(e) => setName(String(e.detail.value ?? ''))}
          />
        </IonItem>
      </IonList>
      <p className="list-footer">
        {searchError ? (
          <span className="error">{searchError}</span>
        ) : !listing ? (
          demo ? `Demo: ${DEMO_ISINS.join(', ')}` : 'Zuerst das Wertpapier über die ISIN suchen.'
        ) : listing.currency !== 'EUR' ? (
          'Kurse in Fremdwährung werden in Euro umgerechnet.'
        ) : null}
      </p>

      <IonSegment className="inset-segment" value={type} onIonChange={(e) => setType(e.detail.value as PlanType)}>
        <IonSegmentButton value="recurring">
          <IonLabel>Monatlich</IonLabel>
        </IonSegmentButton>
        <IonSegmentButton value="one_time">
          <IonLabel>Einmalkauf</IonLabel>
        </IonSegmentButton>
      </IonSegment>

      <IonList inset>
        <IonItem>
          <IonInput
            label={type === 'recurring' ? 'Betrag pro Monat (€)' : 'Betrag (€)'}
            labelPlacement="stacked"
            inputmode="decimal"
            value={amount}
            onIonInput={(e) => setAmount(String(e.detail.value ?? ''))}
          />
        </IonItem>
        <IonItem>
          <IonInput
            label={type === 'recurring' ? 'Erste Ausführung ab' : 'Kaufdatum'}
            labelPlacement="stacked"
            type="date"
            value={start}
            onIonInput={(e) => setStart(String(e.detail.value ?? ''))}
          />
        </IonItem>
        {type === 'recurring' && (
          <>
            <IonItem>
              <IonSelect label="Ausführungstag" value={day} interface="action-sheet" cancelText="Abbrechen" onIonChange={(e) => setDay(Number(e.detail.value))}>
                {Array.from({ length: 28 }, (_, i) => (
                  <IonSelectOption key={i + 1} value={i + 1}>
                    {i + 1}.
                  </IonSelectOption>
                ))}
              </IonSelect>
            </IonItem>
            <IonItem>
              <IonInput
                label="Beendet am (optional)"
                labelPlacement="stacked"
                type="date"
                value={end}
                min={start}
                clearInput
                onIonInput={(e) => setEnd(String(e.detail.value ?? ''))}
              />
            </IonItem>
          </>
        )}
        {depot.children.length > 0 && (
          <IonItem>
            <IonSelect label="Für" value={childId} interface="action-sheet" cancelText="Abbrechen" onIonChange={(e) => setChildId(String(e.detail.value))}>
              <IonSelectOption value="">Kein bestimmtes Kind</IonSelectOption>
              {depot.children.map((c) => (
                <IonSelectOption key={c.id} value={c.id}>
                  {c.name}
                </IonSelectOption>
              ))}
            </IonSelect>
          </IonItem>
        )}
      </IonList>
      <p className="list-footer">
        {type === 'recurring'
          ? 'Fällt der Ausführungstag auf ein Wochenende oder einen Feiertag, zählt der nächste Handelstag. Startet der Sparplan erst im Folgemonat, das Datum entsprechend setzen.'
          : 'Fällt der Tag auf ein Wochenende oder einen Feiertag, zählt der nächste Handelstag.'}
      </p>

      <div className="page-actions">
        <IonButton expand="block" disabled={!valid} onClick={save}>
          {plan ? 'Sichern' : `Hinzufügen${amountNum > 0 ? ` (${fmtEur(amountNum)}${type === 'recurring' ? '/Monat' : ''})` : ''}`}
        </IonButton>
      </div>

      {plan && (
        <IonList inset>
          <IonItem button detail={false} onClick={remove}>
            <IonLabel color="danger">Sparplan löschen</IonLabel>
          </IonItem>
        </IonList>
      )}
    </Page>
  );
}
