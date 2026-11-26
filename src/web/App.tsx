import type { Edge, Node } from '@xyflow/react';
import { useEffect, useMemo, useState } from 'react';
import type { TreeNode } from '../shared/map.ts';
import { FeatureSearch } from './features/map/FeatureSearch.tsx';
import { MapView } from './features/map/MapView.tsx';
import { fetchMap } from './lib/api.ts';
import { type FeatureItem, highlightOf, listFeatures } from './lib/features.ts';
import { layoutMap } from './lib/layout.ts';

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; repo: string; root: TreeNode; features: FeatureItem[]; nodes: Node[]; edges: Edge[] };

export function App() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [selected, setSelected] = useState<FeatureItem | undefined>();

  useEffect(() => {
    fetchMap()
      .then(async (map) => ({
        repo: `${map.repo} · ${map.entry}`,
        root: map.root,
        features: listFeatures(map.root),
        ...(await layoutMap(map)),
      }))
      .then((ready) => setState({ kind: 'ready', ...ready }))
      .catch((error: unknown) => setState({ kind: 'error', message: String(error) }));
  }, []);

  const root = state.kind === 'ready' ? state.root : undefined;
  const highlight = useMemo(
    () => (root && selected ? highlightOf(root, selected.nodeId) : undefined),
    [root, selected],
  );

  return (
    <div className="app">
      <header className="app-header">
        <span>
          antatlas-visualizer
          {state.kind === 'ready' && <span className="repo">{state.repo}</span>}
        </span>
        {state.kind === 'ready' && (
          <FeatureSearch features={state.features} selected={selected} onSelect={setSelected} />
        )}
      </header>
      <main className="app-body">
        {state.kind === 'loading' && <p className="status">Loading the map…</p>}
        {state.kind === 'error' && <p className="status">Cannot load the map: {state.message}</p>}
        {state.kind === 'ready' && <MapView nodes={state.nodes} edges={state.edges} highlight={highlight} />}
      </main>
    </div>
  );
}
