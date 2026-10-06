// Depot editor (parent mode). Every change is saved immediately.

import { ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { newId } from '../core/storage';
import type { Depot } from '../core/types';
import { fmtDay, fmtEur } from '../format';
import { dayFromISO } from '../core/dates';
import { useNav, useStore } from '../state';
import { Field, Header } from './common';

export function Editor({ depot }: { depot: Depot }) {
  const nav = useNav();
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
    const used = depot.plans.filter((p) => p.childId === id).length;
    if (used && !confirm(`${used} Sparplan/-pläne gehören zu diesem Kind. Sie bleiben im Depot, aber ohne Zuordnung. Entfernen?`)) return;
    save({ children: depot.children.filter((c) => c.id !== id), plans: depot.plans.map((p) => (p.childId === id ? { ...p, childId: undefined } : p)) });
  };

  const removeDepot = () => {
    if (!confirm(`Depot „${depot.name || 'Unbenannt'}“ wirklich löschen?`)) return;
    deleteDepot(depot.id);
    nav.reset({ name: 'home' });
  };

  const childOf = (id?: string) => depot.children.find((c) => c.id === id)?.name;

  return (
    <div className="screen narrow">
      <Header title="Depot bearbeiten" />

      <section className="card">
        <Field label="Name des Depots" hint="z. B. „Oma & Opa Müller“">
          <input value={depot.name} onChange={(e) => save({ name: e.target.value })} placeholder="Oma & Opa" autoFocus={!depot.name} />
        </Field>
      </section>

      <section className="card">
        <h2>Kinder</h2>
        <p className="muted small">Sparpläne können einem Kind zugeordnet werden. Dann gibt es pro Kind eine eigene Ansicht.</p>
        <ul className="tags">
          {depot.children.map((c) => (
            <li key={c.id} className="tag">
              {c.name}
              <button className="tag-x" onClick={() => removeChild(c.id)} aria-label={`${c.name} entfernen`}>
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
        <div className="inline">
          <input value={childName} onChange={(e) => setChildName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addChild()} placeholder="Name des Kindes" maxLength={60} />
          <button className="btn" onClick={addChild} disabled={!childName.trim()}>
            Hinzufügen
          </button>
        </div>
      </section>

      <section className="card">
        <h2>Sparpläne & Käufe</h2>
        <ul className="list">
          {depot.plans.map((p) => (
            <li key={p.id}>
              <button className="row" onClick={() => nav.push({ name: 'plan', depotId: depot.id, planId: p.id })}>
                <div className="row-main">
                  <div className="row-title">{p.name}</div>
                  <div className="row-sub">
                    {p.type === 'recurring'
                      ? `${fmtEur(p.amount)} monatlich am ${p.day}. · seit ${fmtDay(dayFromISO(p.start))}${p.end ? ` bis ${fmtDay(dayFromISO(p.end))}` : ''}`
                      : `${fmtEur(p.amount)} einmalig am ${fmtDay(dayFromISO(p.start))}`}
                    {childOf(p.childId) && ` · ${childOf(p.childId)}`}
                  </div>
                </div>
                <ChevronRight size={20} className="muted" />
              </button>
            </li>
          ))}
        </ul>
        <button className="btn primary block" onClick={() => nav.push({ name: 'plan', depotId: depot.id, planId: null })}>
          <Plus size={20} /> Sparplan oder Kauf hinzufügen
        </button>
      </section>

      <button className="btn danger block" onClick={removeDepot}>
        <Trash2 size={18} /> Depot löschen
      </button>
    </div>
  );
}
