import { App as CapApp } from '@capacitor/app';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { demoDepot } from './core/demo';
import { requiredSymbols } from './core/engine';
import { type AppState, EMPTY_STATE, loadState, saveState, type Mode } from './core/storage';
import type { Depot } from './core/types';
import { configKey, configure, services } from './services';
import { reducedMotion } from './ui/motion';

// --- Navigation ---------------------------------------------------------------------------

export type Screen =
  | { name: 'home' }
  | { name: 'depot'; id: string }
  | { name: 'edit'; id: string }
  | { name: 'plan'; depotId: string; planId: string | null }
  | { name: 'share'; id: string }
  | { name: 'scan' }
  | { name: 'import'; code: string }
  | { name: 'settings' };

interface Nav {
  screen: Screen;
  depth: number;
  push(s: Screen): void;
  replace(s: Screen): void;
  back(): void;
  reset(s: Screen): void;
}

// --- App state ----------------------------------------------------------------------------

interface Store {
  state: AppState;
  ready: boolean;
  update(fn: (s: AppState) => AppState): void;
  saveDepot(d: Depot): void;
  deleteDepot(id: string): void;
  setMode(m: Mode): void;
  /** Demo mode: sample depot + offline prices, nothing is saved. */
  demo: boolean;
  startDemo(): void;
  endDemo(): void;
}

// --- Prices -------------------------------------------------------------------------------

interface PriceStatus {
  /** Bumped whenever cached prices change; results memoize on it. */
  version: number;
  refreshing: boolean;
  /** Symbols that could not be refreshed in the last attempt. */
  failed: string[];
  refresh(force?: boolean): Promise<void>;
}

type NavDir = 'push' | 'pop' | 'fade';

type ViewTransitionDoc = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } };

/** Runs a DOM update as an animated view transition (slide for push/pop) where supported. */
function transition(dir: NavDir, apply: () => void) {
  const doc = document as ViewTransitionDoc;
  if (!doc.startViewTransition || reducedMotion()) return apply();
  const root = document.documentElement;
  root.dataset.nav = dir;
  const t = doc.startViewTransition(apply);
  // The update itself always runs; only the animation can be skipped (e.g. app in background).
  t.ready.catch(() => undefined);
  t.finished.finally(() => delete root.dataset.nav);
}

const NavCtx = createContext<Nav>(null!);
const StoreCtx = createContext<Store>(null!);
const PriceCtx = createContext<PriceStatus>(null!);

export const useNav = () => useContext(NavCtx);
export const useStore = () => useContext(StoreCtx);
export const usePrices = () => useContext(PriceCtx);

export function Providers({ children }: { children: ReactNode }) {
  // State
  const [state, setState] = useState<AppState>(EMPTY_STATE);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadState().then((s) => {
      setState(s);
      setReady(true);
    });
  }, []);
  // Writes are debounced (typing a name must not hit storage per keystroke) and flushed
  // when the app goes to the background.
  const pending = useRef<AppState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (pending.current) void saveState(pending.current);
    pending.current = null;
  }, []);
  const [demo, setDemo] = useState(false);
  const demoRef = useRef(false);
  demoRef.current = demo;
  const update = useCallback(
    (fn: (s: AppState) => AppState) => {
      setState((prev) => {
        const next = fn(prev);
        if (!demoRef.current) {
          pending.current = next;
          clearTimeout(timer.current);
          timer.current = setTimeout(flush, 400);
        }
        return next;
      });
    },
    [flush],
  );
  useEffect(() => {
    const sub = CapApp.addListener('pause', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      void sub.then((h) => h.remove());
      window.removeEventListener('pagehide', flush);
    };
  }, [flush]);
  // Navigation
  const [stack, setStack] = useState<Screen[]>([{ name: 'home' }]);
  const stackRef = useRef(stack);
  stackRef.current = stack;
  // Scroll offset of each screen below the top one, restored when it is shown again.
  const scrolls = useRef<number[]>([]);
  const go = useCallback((dir: NavDir, next: (st: Screen[]) => Screen[]) => {
    const prev = stackRef.current;
    const st = next(prev);
    if (st === prev) return;
    stackRef.current = st; // a second tap before the transition commits builds on this one
    const apply = () => {
      flushSync(() => setStack(st));
      if (dir === 'push') {
        scrolls.current[prev.length - 1] = window.scrollY;
        window.scrollTo(0, 0);
      } else {
        window.scrollTo(0, dir === 'pop' ? (scrolls.current[st.length - 1] ?? 0) : 0);
      }
      scrolls.current.length = st.length - 1;
    };
    transition(dir, apply);
  }, []);
  const nav = useMemo<Nav>(
    () => ({
      screen: stack[stack.length - 1],
      depth: stack.length,
      push: (s) => go('push', (st) => [...st, s]),
      replace: (s) => go('fade', (st) => [...st.slice(0, -1), s]),
      back: () => go('pop', (st) => (st.length > 1 ? st.slice(0, -1) : st)),
      reset: (s) => go('fade', () => [s]),
    }),
    [stack, go],
  );
  const store = useMemo<Store>(
    () => ({
      state,
      ready,
      update,
      saveDepot: (d) =>
        update((s) => {
          const depot = { ...d, updatedAt: Date.now() };
          const i = s.depots.findIndex((x) => x.id === d.id);
          return { ...s, depots: i < 0 ? [...s.depots, depot] : s.depots.map((x, j) => (j === i ? depot : x)) };
        }),
      deleteDepot: (id) => update((s) => ({ ...s, depots: s.depots.filter((d) => d.id !== id) })),
      setMode: (mode) => update((s) => ({ ...s, mode })),
      demo,
      startDemo: () => {
        flush();
        setDemo(true);
        setState({ ...EMPTY_STATE, mode: 'parent', depots: [demoDepot()] });
        go('fade', () => [{ name: 'home' }]);
      },
      endDemo: () => {
        setDemo(false);
        go('fade', () => [{ name: 'home' }]);
        void loadState().then(setState);
      },
    }),
    [state, ready, update, demo, flush, go],
  );

  useEffect(() => {
    const pushImport = (code: string) => go('push', (st) => [...st, { name: 'import', code }]);
    const subs = [
      CapApp.addListener('backButton', () => {
        if (stackRef.current.length > 1) go('pop', (st) => st.slice(0, -1));
        else void CapApp.minimizeApp();
      }),
      CapApp.addListener('appUrlOpen', ({ url }) => pushImport(url)),
    ];
    CapApp.getLaunchUrl()
      .then((r) => r?.url && pushImport(r.url))
      .catch(() => undefined);
    return () => subs.forEach((p) => p.then((h) => h.remove()));
  }, [go]);

  // iOS: swipe in from the left edge to go back.
  useEffect(() => {
    let start: { x: number; y: number } | null = null;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      start = e.touches.length === 1 && t.clientX < 24 && stackRef.current.length > 1 ? { x: t.clientX, y: t.clientY } : null;
    };
    const onEnd = (e: TouchEvent) => {
      if (!start) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x;
      if (dx > 70 && Math.abs(t.clientY - start.y) < dx * 0.6) go('pop', (st) => st.slice(0, -1));
      start = null;
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchend', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchend', onEnd);
    };
  }, [go]);

  // Content scrolled under the header: the header turns into a glass bar.
  useEffect(() => {
    const root = document.documentElement;
    const onScroll = () => root.classList.toggle('scrolled', window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Price source: the parent's choice from the settings, or the offline demo source.
  const svcConfig = demo ? ({ id: 'demo' } as const) : state.provider;
  const svcKey = configKey(svcConfig);
  // Deliberately a side effect during render: the price source must be switched before the
  // effects below run loadCached/refresh against it. configure() is idempotent per key.
  useMemo(() => configure(svcConfig), [svcKey]);

  // Prices: show the disk cache immediately, then refresh in the background.
  // Keyed by content, so edits that don't change symbols or start dates (a name) don't re-trigger loading.
  const needAll = requiredSymbols(state.depots);
  const needKey = [...needAll].sort().join();
  const need = useMemo(() => needAll, [needKey]);
  const [version, setVersion] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const refresh = useCallback(
    async (force = false) => {
      if (!need.size) return;
      setRefreshing(true);
      try {
        const errors = await services.prices.refresh(need, force);
        setFailed([...errors.keys()]);
      } finally {
        setRefreshing(false);
        setVersion((v) => v + 1);
      }
    },
    // svcKey: a new price source means a new store to fill.
    [need, svcKey],
  );
  useEffect(() => {
    if (!ready || !need.size) return;
    let live = true;
    services.prices.loadCached(need.keys()).then(() => {
      if (!live) return;
      setVersion((v) => v + 1);
      void refresh();
    });
    return () => {
      live = false;
    };
  }, [ready, need, refresh]);
  useEffect(() => {
    // Back in the foreground: refresh if the prices are from an earlier day.
    const sub = CapApp.addListener('resume', () => void refresh());
    return () => void sub.then((h) => h.remove());
  }, [refresh]);
  const priceStatus = useMemo<PriceStatus>(() => ({ version, refreshing, failed, refresh }), [version, refreshing, failed, refresh]);

  return (
    <StoreCtx.Provider value={store}>
      <NavCtx.Provider value={nav}>
        <PriceCtx.Provider value={priceStatus}>{children}</PriceCtx.Provider>
      </NavCtx.Provider>
    </StoreCtx.Provider>
  );
}
