import { Capacitor } from '@capacitor/core';
import { Share as NativeShare } from '@capacitor/share';
import { Check, Copy, Send } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { encode } from 'uqr';
import { depotLink } from '../core/codec';
import type { Depot } from '../core/types';
import { Header } from './common';

/** QR modules as one SVG path (one DOM node instead of one per module). */
function qrPath(text: string): { d: string; size: number } {
  const { data, size } = encode(text, { ecc: 'M', border: 2 });
  let d = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y][x]) d += `M${x} ${y}h1v1h-1z`;
  return { d, size };
}

export function Share({ depot }: { depot: Depot }) {
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    void depotLink(depot).then(setLink);
  }, [depot]);
  const qr = useMemo(() => (link ? qrPath(link) : null), [link]);

  // Native share sheet (mail, messenger, ...): for devices that can't scan, e.g. tablets
  // without Google services or a camera. The receiver pastes the text under "QR-Code scannen".
  const send = () =>
    NativeShare.share({
      title: `CarloFolio: ${depot.name}`,
      text: `Depot „${depot.name}“ für CarloFolio. In der App „QR-Code scannen“ → „Code einfügen“ wählen und diesen Text einfügen:\n\n${link}`,
    }).catch(() => undefined); // dismissed

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="screen narrow">
      <Header title="Depot teilen" subtitle={depot.name} />
      <section className="card center">
        {qr && (
          // Always dark on white, also in dark mode: scanners need the contrast.
          <svg className="qr" viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" role="img" aria-label="QR-Code des Depots">
            <rect width={qr.size} height={qr.size} fill="#fff" />
            <path d={qr.d} fill="#000" />
          </svg>
        )}
        <ol className="steps">
          <li>CarloFolio auf dem Handy der Großeltern installieren und öffnen.</li>
          <li>„QR-Code scannen“ wählen und diesen Code scannen.</li>
          <li>Nach Änderungen einfach erneut scannen: Das Depot wird aktualisiert.</li>
        </ol>
        {Capacitor.isNativePlatform() && (
          <button className="btn block" onClick={send} disabled={!link}>
            <Send size={18} /> Als Nachricht senden
          </button>
        )}
        <button className="btn block" onClick={copy} disabled={!link}>
          {copied ? <Check size={18} /> : <Copy size={18} />} {copied ? 'Kopiert' : 'Code als Text kopieren'}
        </button>
        <p className="muted small">
          Der Code enthält nur Namen und Sparpläne ({depot.plans.length}), keine Zugangsdaten und keine Kontoinformationen.
        </p>
      </section>
    </div>
  );
}
