import { useNav, useStore } from './state';
import { DepotView } from './ui/DepotView';
import { Editor } from './ui/Editor';
import { Home } from './ui/Home';
import { Import } from './ui/Import';
import { PlanForm } from './ui/PlanForm';
import { Scan } from './ui/Scan';
import { Settings } from './ui/Settings';
import { Share } from './ui/Share';
import { Welcome } from './ui/Welcome';

export function App() {
  const { demo, endDemo } = useStore();
  return (
    <>
      {demo && (
        <div className="demo-bar" role="status">
          Demo mit Beispieldaten, nichts wird gespeichert.
          <button onClick={endDemo}>Beenden</button>
        </div>
      )}
      <Screen />
    </>
  );
}

function Screen() {
  const { state, ready } = useStore();
  const { screen } = useNav();
  if (!ready) return null;

  const depot = (id: string) => state.depots.find((d) => d.id === id);
  const viewer = state.mode === 'viewer';

  switch (screen.name) {
    case 'scan':
      return <Scan />;
    case 'import':
      return <Import code={screen.code} />;
    case 'settings':
      return <Settings />;
    case 'depot': {
      const d = depot(screen.id);
      if (d) return <DepotView depot={d} />;
      break;
    }
    case 'edit':
    case 'share':
    case 'plan': {
      if (viewer) break; // editing is parent-only
      const d = depot(screen.name === 'plan' ? screen.depotId : screen.id);
      if (!d) break;
      if (screen.name === 'edit') return <Editor depot={d} />;
      if (screen.name === 'share') return <Share depot={d} />;
      const plan = screen.planId ? (d.plans.find((p) => p.id === screen.planId) ?? null) : null;
      return <PlanForm key={screen.planId ?? 'new'} depot={d} plan={plan} />;
    }
  }
  if (!state.mode && !state.depots.length) return <Welcome />;
  return <Home />;
}
