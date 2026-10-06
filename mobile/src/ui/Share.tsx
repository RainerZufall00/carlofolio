import { Capacitor } from '@capacitor/core';
import { Share as NativeShare } from '@capacitor/share';
import { Check, Copy, Send } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { encode } from 'uqr';
import { encodeDepot } from '../core/codec';
import type { Depot } from '../core/types';
import { shareLink } from '../config';
import { useStore } from '../state';
import { Header } from './common';

/** QR modules as one SVG path (one DOM node instead of one per module). */
function qrPath(text: string): { d: string; size: number } {
  const { data, size } = encode(text, { ecc: 'M', border: 2 });
  let d = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y][x]) d += `M${x} ${y}h1v1h-1z`;
  return { d, size };
}

export function Share({ depot }: { depot: Depot }) {
  const { state } = useStore();
  const hasKey = state.provider.id !== 'yahoo';
  // On by default (owner's decision): grandparents get prices without setting anything up.
  // The checkbox explains that the key then sits in chats, clipboards and screenshots.
  const [withKey, setWithKey] = useState(true);
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void encodeDepot(depot, hasKey && withKey ? state.provider : undefined).then((p) => setLink(shareLink(p)));
  }, [depot, hasKey, withKey, state.provider]);
  // The QR code holds the same https link: scanned with the normal camera app it opens the
  // landing page, which hands over to the app; the in-app scanner reads it directly.
  const qr = useMemo(() => (link ? qrPath(link) : null), [link]);

  const message = `Depot „${depot.name}“ für die CarloFolio-App. Zum Übernehmen antippen:\n${link}`;
  const send = async () => {
    if (Capacitor.isNativePlatform()) await NativeShare.share({ title: `CarloFolio: ${depot.name}`, text: message }).catch(() => undefined);
    else if (navigator.share) await navigator.share({ title: `CarloFolio: ${depot.name}`, text: message }).catch(() => undefined);
    else await copy();
  };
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
          <li>CarloFolio auf dem Handy oder Tablet der Großeltern installieren.</li>
          <li>Diesen Code mit der Kamera scannen, oder den Link schicken und dort antippen.</li>
          <li>Nach Änderungen einfach erneut teilen: Das Depot wird aktualisiert.</li>
        </ol>
        <button className="btn primary block" onClick={send} disabled={!link}>
          <Send size={18} /> Link senden
        </button>
        <button className="btn block" onClick={copy} disabled={!link}>
          {copied ? <Check size={18} /> : <Copy size={18} />} {copied ? 'Kopiert' : 'Link kopieren'}
        </button>
        <p className="muted small">
          Der Code enthält nur Namen und Sparpläne ({depot.plans.length}), keine Kontodaten. Die Daten stehen im Link hinter dem „#“ und
          werden beim Öffnen nicht an einen Server übertragen.
        </p>
      </section>

      {hasKey && (
        <section className="card">
          <label className="check">
            <input type="checkbox" checked={withKey} onChange={(e) => setWithKey(e.target.checked)} />
            <span>
              <strong>API-Schlüssel mitgeben</strong>
              <span className="muted small block">
                Dann lädt das andere Gerät die Kurse ebenfalls über EODHD. Wer den Code oder Link hat, kann den Schlüssel nutzen; alle
                Geräte teilen sich sein Tageslimit. Ohne Schlüssel nutzt das andere Gerät Yahoo Finance.
              </span>
            </span>
          </label>
        </section>
      )}
    </div>
  );
}
