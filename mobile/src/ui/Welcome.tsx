import { Baby, PlayCircle, ScanLine, Users } from 'lucide-react';
import { useNav, useStore } from '../state';

export function Welcome() {
  const nav = useNav();
  const { setMode, startDemo } = useStore();
  return (
    <div className="screen narrow welcome">
      <div className="brand">
        <Baby size={48} />
        <h1>CarloFolio</h1>
        <p className="muted">Das Depot für die Enkel, einfach im Blick.</p>
      </div>
      <button className="btn primary block big" onClick={() => nav.push({ name: 'scan' })}>
        <ScanLine size={24} /> Ich habe einen QR-Code
      </button>
      <button className="btn block big" onClick={() => setMode('parent')}>
        <Users size={24} /> Ich richte Depots ein
      </button>
      <button className="btn block" onClick={startDemo}>
        <PlayCircle size={20} /> Erst einmal ausprobieren (Demo)
      </button>
      <p className="muted small center">Alle Daten bleiben auf diesem Gerät. Kein Konto, keine Anmeldung.</p>
    </div>
  );
}
