// iOS-style pull-to-refresh for a screen that scrolls with the page: pulling down at the top
// drags the content with rubber-band resistance; releasing past the threshold holds it open
// with a spinner until `onRefresh` settles. Styles are written straight to the DOM so a drag
// never re-renders the screen.

import { RefreshCw } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { haptic } from './motion';

const THRESHOLD = 64;
const HOLD = 52;
/** A refresh that returns instantly (prices fetched minutes ago) still shows the spinner this long. */
const MIN_SPIN_MS = 650;

const rubber = (dy: number) => (1 - 1 / ((dy * 0.55) / 320 + 1)) * 320;

export function PullToRefresh({ onRefresh, children }: { onRefresh: () => Promise<unknown>; children: ReactNode }) {
  const screen = useRef<HTMLDivElement>(null);
  const spinner = useRef<HTMLDivElement>(null);
  const refresh = useRef(onRefresh);
  refresh.current = onRefresh;

  useEffect(() => {
    const el = screen.current!;
    const ind = spinner.current!;
    let startY: number | null = null;
    let dist = 0;
    let armed = false;
    let busy = false;

    const paint = (d: number, animate: boolean) => {
      dist = d;
      const t = animate ? 'transform 0.5s cubic-bezier(0.2, 0.9, 0.25, 1.15)' : 'none';
      el.style.transition = t;
      el.style.transform = d > 0 ? `translate3d(0, ${d}px, 0)` : '';
      const p = Math.min(d / THRESHOLD, 1);
      ind.style.transition = animate ? 'opacity 0.3s, transform 0.5s cubic-bezier(0.2, 0.9, 0.25, 1.15)' : 'none';
      ind.style.opacity = String(p);
      ind.style.transform = `translate3d(-50%, ${Math.min(d, HOLD) * 0.45}px, 0) scale(${0.6 + 0.4 * p}) rotate(${d * 3}deg)`;
    };

    const onStart = (e: TouchEvent) => {
      if (busy || window.scrollY > 0 || e.touches.length > 1) return;
      startY = e.touches[0].clientY;
      armed = false;
    };
    const onMove = (e: TouchEvent) => {
      if (startY == null) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0 || window.scrollY > 0) {
        if (dist) paint(0, false);
        if (window.scrollY > 0) startY = null;
        return;
      }
      e.preventDefault(); // we own this gesture: no page scroll, no native bounce
      const d = rubber(dy);
      if (!armed && d >= THRESHOLD) {
        armed = true;
        haptic.tap();
      } else if (armed && d < THRESHOLD) armed = false;
      paint(d, false);
    };
    const onEnd = async () => {
      if (startY == null) return;
      startY = null;
      if (!armed) {
        paint(0, true);
        return;
      }
      busy = true;
      paint(HOLD, true);
      ind.classList.add('spinning');
      const started = Date.now();
      try {
        await refresh.current();
      } finally {
        await new Promise((r) => setTimeout(r, Math.max(0, MIN_SPIN_MS - (Date.now() - started))));
        ind.classList.remove('spinning');
        haptic.success();
        paint(0, true);
        busy = false;
      }
    };

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  return (
    <>
      <div ref={spinner} className="ptr" aria-hidden>
        <RefreshCw size={20} />
      </div>
      <div ref={screen} className="screen">
        {children}
      </div>
    </>
  );
}
