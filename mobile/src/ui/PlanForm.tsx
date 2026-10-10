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
import { baseOf } from '../core/engine';
import { currencySymbol } from '../currency';
import { fmtMoney, fmtNum } from '../format';
import { services } from '../services';
import { useNav } from '../nav';
import { useStore } from '../state';
import { Section } from './common';
import { Page } from './Page';
import { tr } from '../i18n';

// Local calendar day: toISOString() would be UTC and prefill yesterday after midnight.
const isoToday = () => isoFromDay(today());

export function PlanForm({ depot, plan }: { depot: Depot; plan: Plan | null }) {
  const nav = useNav();
  const [alert] = useIonAlert();
  const { saveDepot, demo } = useStore();
  const currency = baseOf(depot);

  const [query, setQuery] = useState(plan?.isin || plan?.ticker || '');
  const [listings, setListings] = useState<Listing[]>([]);
  const [listing, setListing] = useState<Listing | null>(
    plan ? { symbol: plan.ticker, name: plan.name, currency: plan.currency, exchange: '', price: null } : null,
  );
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const [name, setName] = useState(plan?.name ?? '');
  const [amount, setAmount] = useState(plan ? tr(String(plan.amount).replace('.', ','), String(plan.amount)) : '50');
  const [type, setType] = useState<PlanType>(plan?.type ?? 'recurring');
  const [start, setStart] = useState(plan?.start ?? isoToday());
  const [day, setDay] = useState(plan?.day ?? 1);
  const [end, setEnd] = useState(plan?.end ?? '');
  const [childId, setChildId] = useState(plan?.childId ?? '');

  const search = async () => {
    setSearching(true);
    setSearchError('');
    try {
      const found = await services.provider.resolve(query, currency);
      setListings(found);
      if (found.length) pick(found[0]);
      else setSearchError(tr('Nichts gefunden. Bitte ISIN oder Börsenkürzel prüfen.', 'Nothing found. Please check the ISIN or ticker.'));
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

  const amountNum = parseAmount(amount);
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
      header: tr('Löschen?', 'Delete?'),
      message: tr(`„${plan.name}“ wird aus dem Depot entfernt.`, `“${plan.name}” will be removed from the portfolio.`),
      buttons: [
        { text: tr('Abbrechen', 'Cancel'), role: 'cancel' },
        {
          text: tr('Löschen', 'Delete'),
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
      title={plan ? tr('Sparplan', 'Savings plan') : tr('Neuer Sparplan', 'New savings plan')}
      narrow
      actions={
        <IonButton strong disabled={!valid} onClick={save}>
          {tr('Sichern', 'Save')}
        </IonButton>
      }
    >
      <Section title={tr('Wertpapier', 'Security')} />
      <IonList inset>
        <IonItem>
          <IonInput
            label={tr('ISIN oder Kürzel', 'ISIN or ticker')}
            labelPlacement="stacked"
            value={query}
            placeholder={tr('z. B. IE00B4L5Y983', 'e.g. IE00B4L5Y983')}
            autocapitalize="characters"
            autocorrect={false}
            spellcheck={false}
            onIonInput={(e) => setQuery(String(e.detail.value ?? ''))}
            onKeyDown={(e) => e.key === 'Enter' && search()}
          />
          <IonButton slot="end" fill="clear" disabled={searching || !query.trim()} onClick={search}>
            {searching ? <IonSpinner name="dots" /> : tr('Suchen', 'Search')}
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
                      {l.price != null && ` · ${fmtNum(l.price)} ${l.currency}`}
                    </p>
                  </IonLabel>
                </IonRadio>
              </IonItem>
            ))}
          </IonRadioGroup>
        )}
        {listing && (
          <IonItem>
            <IonLabel>{tr('Börsenkürzel', 'Ticker')}</IonLabel>
            <IonNote slot="end">
              {listing.symbol} · {listing.currency}
            </IonNote>
          </IonItem>
        )}
        <IonItem>
          <IonInput
            label={tr('Anzeigename', 'Display name')}
            labelPlacement="stacked"
            value={name}
            placeholder={tr('z. B. Weltweit (MSCI World)', 'e.g. Global (MSCI World)')}
            maxlength={120}
            onIonInput={(e) => setName(String(e.detail.value ?? ''))}
          />
        </IonItem>
      </IonList>
      <p className="list-footer">
        {searchError ? (
          <span className="error">{searchError}</span>
        ) : !listing ? (
          demo ? `Demo: ${DEMO_ISINS.join(', ')}` : tr('Zuerst das Wertpapier über die ISIN suchen.', 'First look up the security by its ISIN.')
        ) : (listing.currency === 'GBp' ? 'GBP' : listing.currency) !== currency ? (
          tr(`Kurse in ${listing.currency} werden in ${currency} umgerechnet.`, `Prices in ${listing.currency} are converted to ${currency}.`)
        ) : null}
      </p>

      <IonSegment className="inset-segment" value={type} onIonChange={(e) => setType(e.detail.value as PlanType)}>
        <IonSegmentButton value="recurring">
          <IonLabel>{tr('Monatlich', 'Monthly')}</IonLabel>
        </IonSegmentButton>
        <IonSegmentButton value="one_time">
          <IonLabel>{tr('Einmalkauf', 'One-off')}</IonLabel>
        </IonSegmentButton>
      </IonSegment>

      <IonList inset>
        <IonItem>
          <IonInput
            label={`${type === 'recurring' ? tr('Betrag pro Monat', 'Amount per month') : tr('Betrag', 'Amount')} (${currencySymbol(currency)})`}
            labelPlacement="stacked"
            inputmode="decimal"
            value={amount}
            onIonInput={(e) => setAmount(String(e.detail.value ?? ''))}
          />
        </IonItem>
        <IonItem>
          <IonInput
            label={type === 'recurring' ? tr('Erste Ausführung ab', 'First execution from') : tr('Kaufdatum', 'Purchase date')}
            labelPlacement="stacked"
            type="date"
            value={start}
            onIonInput={(e) => setStart(String(e.detail.value ?? ''))}
          />
        </IonItem>
        {type === 'recurring' && (
          <>
            <IonItem>
              <IonSelect
                label={tr('Ausführungstag', 'Execution day')}
                value={day}
                interface="action-sheet"
                cancelText={tr('Abbrechen', 'Cancel')}
                onIonChange={(e) => setDay(Number(e.detail.value))}
              >
                {Array.from({ length: 28 }, (_, i) => (
                  <IonSelectOption key={i + 1} value={i + 1}>
                    {tr(`${i + 1}.`, String(i + 1))}
                  </IonSelectOption>
                ))}
              </IonSelect>
            </IonItem>
            <IonItem>
              <IonInput
                label={tr('Beendet am (optional)', 'Ends on (optional)')}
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
            <IonSelect
              label={tr('Für', 'For')}
              value={childId}
              interface="action-sheet"
              cancelText={tr('Abbrechen', 'Cancel')}
              onIonChange={(e) => setChildId(String(e.detail.value))}
            >
              <IonSelectOption value="">{tr('Kein bestimmtes Kind', 'No specific child')}</IonSelectOption>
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
          ? tr(
              'Fällt der Ausführungstag auf ein Wochenende oder einen Feiertag, zählt der nächste Handelstag. Startet der Sparplan erst im Folgemonat, das Datum entsprechend setzen.',
              'If the execution day falls on a weekend or holiday, the next trading day counts. If the plan only starts the following month, set the date accordingly.',
            )
          : tr(
              'Fällt der Tag auf ein Wochenende oder einen Feiertag, zählt der nächste Handelstag.',
              'If the day falls on a weekend or holiday, the next trading day counts.',
            )}
      </p>

      <div className="page-actions">
        <IonButton expand="block" disabled={!valid} onClick={save}>
          {plan
            ? tr('Sichern', 'Save')
            : `${tr('Hinzufügen', 'Add')}${amountNum > 0 ? ` (${fmtMoney(amountNum, currency)}${type === 'recurring' ? tr('/Monat', '/month') : ''})` : ''}`}
        </IonButton>
      </div>

      {plan && (
        <IonList inset>
          <IonItem button detail={false} onClick={remove}>
            <IonLabel color="danger">{tr('Sparplan löschen', 'Delete savings plan')}</IonLabel>
          </IonItem>
        </IonList>
      )}
    </Page>
  );
}

/** "1.000,50" (German), "1,000.50" (English) and "12.5" all work: with both separators the last one is the decimal point. */
function parseAmount(s: string): number {
  const t = s.trim();
  const comma = t.lastIndexOf(',');
  if (comma < 0) return Number(t);
  if (t.lastIndexOf('.') > comma) return Number(t.replace(/,/g, ''));
  return Number(t.replace(/\./g, '').replace(',', '.'));
}
