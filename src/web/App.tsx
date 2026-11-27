import { useEffect, useMemo, useRef, useState } from 'react';
import { highlightOf, modulesOf } from '../map/feature-branch.ts';
import type { TreeNode } from '../shared/map.ts';
import { FeaturePanel } from './features/map/FeaturePanel.tsx';
import { FeatureSearch } from './features/map/FeatureSearch.tsx';
import { type FitRequest, MapView } from './features/map/MapView.tsx';
import { fetchMap } from './lib/api.ts';
import { allBranches, featureBranches, pathsTo, toggle, visibleTree, without } from './lib/collapse.ts';
import { type FeatureItem, listFeatures } from './lib/features.ts';
import { fitZoom, layoutTree, READABLE_ZOOM, type TreeLayout } from './lib/layout.ts';

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; repo: string; root: TreeNode; features: FeatureItem[] };

/**
 * The collapsed nodes, and what the view does after the next layout: keep the anchor node at the
 * same place on the screen, or move to the nodes of a fit request.
 */
interface Collapse {
  collapsed: ReadonlySet<string>;
  anchor?: string | undefined;
  fit?: FitRequest | undefined;
}

export function App() {
  const body = useRef<HTMLElement>(null);
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [collapse, setCollapse] = useState<Collapse>({ collapsed: new Set() });
  const [layout, setLayout] = useState<(TreeLayout & Omit<Collapse, 'collapsed'>) | undefined>();
  const [selected, setSelected] = useState<FeatureItem | undefined>();
  const fits = useRef(0);

  // When the full tree is too large to read, the page opens with the features collapsed: the user
  // sees the parts of the app first.
  useEffect(() => {
    fetchMap()
      .then(async (map) => {
        const full = await layoutTree(map.root);
        const view = { width: body.current?.clientWidth ?? 1200, height: body.current?.clientHeight ?? 800 };
        const large = fitZoom(full, view) < READABLE_ZOOM;
        setCollapse({ collapsed: large ? featureBranches(map.root) : new Set() });
        setState({
          kind: 'ready',
          repo: `${map.repo} · ${map.entry}`,
          root: map.root,
          features: listFeatures(map.root),
        });
      })
      .catch((error: unknown) => setState({ kind: 'error', message: String(error) }));
  }, []);

  const root = state.kind === 'ready' ? state.root : undefined;

  // ELK computes the layout of the visible tree again after each change of the collapsed nodes.
  useEffect(() => {
    if (!root) return;
    let current = true;
    const { root: shown, hidden } = visibleTree(root, collapse.collapsed);
    layoutTree(shown, hidden)
      .then((next) => {
        if (current) setLayout({ ...next, anchor: collapse.anchor, fit: collapse.fit });
      })
      // The error of an old request does not replace a newer map.
      .catch((error: unknown) => {
        if (current) setState({ kind: 'error', message: String(error) });
      });
    return () => {
      current = false;
    };
  }, [root, collapse]);

  const highlight = useMemo(
    () => (root && selected ? highlightOf(root, selected.nodeId) : undefined),
    [root, selected],
  );
  const modules = useMemo(() => (root && highlight ? modulesOf(root, highlight) : []), [root, highlight]);

  // A selected feature expands: the path to it, all of the nodes below it, and the paths to the code
  // that it shares with other branches. Then the view moves to the feature, also when the user selects
  // the same feature again.
  const select = (item: FeatureItem | undefined): void => {
    setSelected(item);
    if (!root || !item) return;
    const { lit, below, shared } = highlightOf(root, item.nodeId);
    const fit = { key: ++fits.current, nodes: [...below] };
    setCollapse((now) => ({ collapsed: without(now.collapsed, [...lit, ...pathsTo(root, shared)]), fit }));
  };

  return (
    <div className="app">
      <header className="app-header">
        <span>
          antatlas-visualizer
          {state.kind === 'ready' && <span className="repo">{state.repo}</span>}
        </span>
        {state.kind === 'ready' && (
          <div className="app-tools">
            <button type="button" onClick={() => setCollapse({ collapsed: new Set(), anchor: state.root.id })}>
              Expand all
            </button>
            <button
              type="button"
              // The root can be out of the view. Show all of the short tree that stays.
              onClick={() => setCollapse({ collapsed: allBranches(state.root), fit: { key: ++fits.current } })}
            >
              Collapse all
            </button>
            <FeatureSearch features={state.features} selected={selected} onSelect={select} />
          </div>
        )}
      </header>
      <main className="app-body" ref={body}>
        {state.kind === 'loading' && <p className="status">Loading the map…</p>}
        {state.kind === 'error' && <p className="status">Cannot load the map: {state.message}</p>}
        {state.kind === 'ready' && layout && (
          <MapView
            nodes={layout.nodes}
            edges={layout.edges}
            anchor={layout.anchor}
            fit={layout.fit}
            highlight={highlight}
            onToggle={(id) => setCollapse((now) => ({ collapsed: toggle(now.collapsed, id), anchor: id }))}
          />
        )}
        {state.kind === 'ready' && selected && <FeaturePanel item={selected} modules={modules} />}
      </main>
    </div>
  );
}
