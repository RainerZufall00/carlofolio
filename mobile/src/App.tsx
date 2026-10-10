import { App as CapApp } from '@capacitor/app';
import { IonApp, IonRouterOutlet } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { useEffect } from 'react';
import { Navigate, Route, useLocation, useParams } from 'react-router-dom';
import { useNav } from './nav';
import { useStore } from './state';
import { DepotView } from './ui/DepotView';
import { Editor } from './ui/Editor';
import { Home } from './ui/Home';
import { Import } from './ui/Import';
import { RootPage } from './ui/Page';
import { PlanForm } from './ui/PlanForm';
import { Scan } from './ui/Scan';
import { Settings } from './ui/Settings';
import { Share } from './ui/Share';
import { Welcome } from './ui/Welcome';

export function App() {
  const { ready } = useStore();
  if (!ready) return null;
  return (
    <IonApp>
      <IonReactRouter>
        <NativeEvents />
        <IonRouterOutlet>
          <Route path="/" element={<Root />} />
          <Route path="/depot/:id" element={<DepotRoute />} />
          <Route path="/depot/:id/edit" element={<ParentOnly render={(d) => <Editor depot={d} />} />} />
          <Route path="/depot/:id/share" element={<ParentOnly render={(d) => <Share depot={d} />} />} />
          <Route path="/depot/:id/plan/:planId" element={<PlanRoute />} />
          <Route path="/scan" element={<Scan />} />
          <Route path="/import" element={<ImportRoute />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </IonRouterOutlet>
      </IonReactRouter>
    </IonApp>
  );
}

function Root() {
  const { state } = useStore();
  return <RootPage>{!state.mode && !state.depots.length ? <Welcome /> : <Home />}</RootPage>;
}

function useDepot() {
  const { id } = useParams();
  return useStore().state.depots.find((d) => d.id === id);
}

function DepotRoute() {
  const d = useDepot();
  return d ? <DepotView depot={d} /> : <Navigate to="/" replace />;
}

/** Editing screens exist only in parent mode. */
function ParentOnly({ render }: { render: (d: NonNullable<ReturnType<typeof useDepot>>) => React.ReactElement }) {
  const d = useDepot();
  const { state } = useStore();
  return d && state.mode === 'parent' ? render(d) : <Navigate to="/" replace />;
}

function PlanRoute() {
  const { planId } = useParams();
  return (
    <ParentOnly
      render={(d) => {
        const plan = planId && planId !== 'new' ? (d.plans.find((p) => p.id === planId) ?? null) : null;
        return <PlanForm key={planId} depot={d} plan={plan} />;
      }}
    />
  );
}

function ImportRoute() {
  const code = new URLSearchParams(useLocation().search).get('c') ?? '';
  return <Import key={code} code={code} />;
}

/** Deep links (carlofolio://…) and the Android back button at the root. */
function NativeEvents() {
  const nav = useNav();
  useEffect(() => {
    const subs = [
      CapApp.addListener('appUrlOpen', ({ url }) => nav.push({ name: 'import', code: url })),
      // Registering a listener makes Capacitor forward the button to Ionic, which pops pages;
      // at the root (priority -1, after Ionic's own handlers) the app goes to the background.
      CapApp.addListener('backButton', () => undefined),
    ];
    const onBack = (ev: Event) =>
      (ev as CustomEvent).detail.register(-1, () => {
        if (!nav.canGoBack()) void CapApp.minimizeApp();
      });
    document.addEventListener('ionBackButton', onBack);
    CapApp.getLaunchUrl()
      .then((r) => r?.url && nav.push({ name: 'import', code: r.url }))
      .catch(() => undefined);
    return () => {
      subs.forEach((p) => p.then((h) => h.remove()));
      document.removeEventListener('ionBackButton', onBack);
    };
    // Registered once; nav is stable for the router's lifetime.
  }, []);
  return null;
}
