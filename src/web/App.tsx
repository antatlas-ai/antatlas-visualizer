import type { Edge, Node } from '@xyflow/react';
import { useEffect, useState } from 'react';
import { MapView } from './features/map/MapView.tsx';
import { fetchMap } from './lib/api.ts';
import { layoutMap } from './lib/layout.ts';

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; repo: string; nodes: Node[]; edges: Edge[] };

export function App() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    fetchMap()
      .then(async (map) => ({ repo: `${map.repo} · ${map.entry}`, ...(await layoutMap(map)) }))
      .then((ready) => setState({ kind: 'ready', ...ready }))
      .catch((error: unknown) => setState({ kind: 'error', message: String(error) }));
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        antatlas-visualizer
        {state.kind === 'ready' && <span className="repo">{state.repo}</span>}
      </header>
      <main className="app-body">
        {state.kind === 'loading' && <p className="status">Loading the map…</p>}
        {state.kind === 'error' && <p className="status">Cannot load the map: {state.message}</p>}
        {state.kind === 'ready' && <MapView nodes={state.nodes} edges={state.edges} />}
      </main>
    </div>
  );
}
