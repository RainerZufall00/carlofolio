// Screens and how they map to router paths. Ionic's router outlet animates pushes like a
// native navigation controller (iOS: slide + swipe-back; Android: Material transitions).

import { useIonRouter } from '@ionic/react';
import { useMemo } from 'react';

export type Screen =
  | { name: 'home' }
  | { name: 'depot'; id: string }
  | { name: 'edit'; id: string }
  | { name: 'plan'; depotId: string; planId: string | null }
  | { name: 'share'; id: string }
  | { name: 'scan' }
  | { name: 'import'; code: string }
  | { name: 'settings' };

export function pathFor(s: Screen): string {
  switch (s.name) {
    case 'home':
      return '/';
    case 'depot':
      return `/depot/${encodeURIComponent(s.id)}`;
    case 'edit':
      return `/depot/${encodeURIComponent(s.id)}/edit`;
    case 'share':
      return `/depot/${encodeURIComponent(s.id)}/share`;
    case 'plan':
      return `/depot/${encodeURIComponent(s.depotId)}/plan/${s.planId ? encodeURIComponent(s.planId) : 'new'}`;
    case 'scan':
      return '/scan';
    case 'import':
      return `/import?c=${encodeURIComponent(s.code)}`;
    case 'settings':
      return '/settings';
  }
}

export function useNav() {
  const router = useIonRouter();
  return useMemo(
    () => ({
      push: (s: Screen) => router.push(pathFor(s), 'forward', 'push'),
      replace: (s: Screen) => router.push(pathFor(s), 'forward', 'replace'),
      back: () => (router.canGoBack() ? router.goBack() : router.push('/', 'back', 'replace')),
      /** New root, e.g. after an import or a mode switch. */
      reset: (s: Screen) => router.push(pathFor(s), 'root', 'replace'),
      canGoBack: () => router.canGoBack(),
    }),
    [router],
  );
}
