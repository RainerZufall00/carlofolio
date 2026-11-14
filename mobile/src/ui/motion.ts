// Small motion and haptics helpers shared by the screens. Everything degrades to a no-op:
// no Taptic Engine (browser, Android without vibration) or "reduce motion" in the OS settings.

import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { useEffect, useRef, useState } from 'react';

export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export const haptic = {
  tap: () => void Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined),
  success: () => void Haptics.notification({ type: NotificationType.Success }).catch(() => undefined),
};

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** `value`, tweened over `ms` whenever it changes (starts from 0 on first render). */
export function useAnimatedNumber(value: number, ms = 700): number {
  const [shown, setShown] = useState(reducedMotion() ? value : 0);
  const from = useRef(shown);
  const cur = useRef(shown);
  cur.current = shown;
  useEffect(() => {
    if (reducedMotion() || !Number.isFinite(value)) {
      setShown(value);
      return;
    }
    from.current = cur.current;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min((now - start) / ms, 1);
      setShown(from.current + (value - from.current) * easeOut(t));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}
