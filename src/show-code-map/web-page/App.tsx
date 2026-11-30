import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CodeMap, Feature, TreeNode } from '../../code-map-contract/code-map-schema.ts';
import { indexNodes } from '../../code-map-contract/find-feature-branch.ts';
import type { MapUpdateStatus } from '../../code-map-contract/map-update-status-schema.ts';
import {
  buildVisibleTree,
  findBranchesBelowRoot,
  findCollapsibleFeatures,
  findPathsTo,
  removeIds,
  toggleId,
} from './map-view/collapse-branches.ts';
import { FeaturePanel } from './map-view/FeaturePanel.tsx';
import { FeatureSearch } from './map-view/FeatureSearch.tsx';
import { fetchMap } from './map-view/fetch-map.ts';
import { computeFitZoom, layoutTree, MIN_READABLE_ZOOM, type TreeLayout } from './map-view/layout-tree.ts';
import { type FeatureListItem, listFeatures } from './map-view/list-features.ts';
import { MapUpdateBar } from './map-view/MapUpdateBar.tsx';
import { type FitRequest, MapView } from './map-view/MapView.tsx';
import { findNestedFeatureBranch, nestFeatureParts } from './map-view/nest-feature-parts.ts';
import { requestFeatureReview } from './map-view/request-feature-review.ts';
import { fetchMapStatus, requestMapUpdate } from './map-view/request-map-update.ts';

/**
 * `root` is the tree that the page shows: the parts of a feature are below its box. `mapRoot` is the
 * tree of the map. `commit` and `entry` tell the stored map: a review of a feature needs them.
 */
type PageState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | {
      kind: 'ready';
      title: string;
      commit: string | undefined;
      entry: string;
      root: TreeNode;
      mapRoot: TreeNode;
      features: FeatureListItem[];
    };

/**
 * The collapsed nodes, and what the view does after the next layout: keep the anchor node at the
 * same place on the screen, or move to the nodes of a fit request.
 */
interface CollapseState {
  collapsed: ReadonlySet<string>;
  anchor?: string | undefined;
  fit?: FitRequest | undefined;
}

export function App() {
  const mapArea = useRef<HTMLElement>(null);
  const [state, setState] = useState<PageState>({ kind: 'loading' });
  const [collapse, setCollapse] = useState<CollapseState>({ collapsed: new Set() });
  const [layout, setLayout] = useState<(TreeLayout & Omit<CollapseState, 'collapsed'>) | undefined>();
  const [selected, setSelected] = useState<FeatureListItem | undefined>();
  const fitRequestCount = useRef(0);

  const [mapStatus, setMapStatus] = useState<MapUpdateStatus | undefined>();
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | undefined>();
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | undefined>();

  // When the full tree is too large to read, the page opens with the features collapsed: the user
  // sees the parts of the app first. A new map clears the selected feature: the ids of the nodes
  // change from one build to the next.
  const showMap = useCallback(async (map: CodeMap) => {
    // One box for each feature: the parts of a feature are below its box.
    const root = nestFeatureParts(map.root, map.features);
    const fullLayout = await layoutTree(root, map.features);
    const viewSize = {
      width: mapArea.current?.clientWidth ?? 1200,
      height: mapArea.current?.clientHeight ?? 800,
    };
    const isTooLarge = computeFitZoom(fullLayout, viewSize) < MIN_READABLE_ZOOM;
    setSelected(undefined);
    setReviewError(undefined);
    setCollapse({ collapsed: isTooLarge ? findCollapsibleFeatures(root, map.features) : new Set() });
    setState({
      kind: 'ready',
      title: formatMapTitle(map),
      commit: map.commit,
      entry: map.entry,
      root,
      mapRoot: map.root,
      features: listFeatures(root, map.features),
    });
  }, []);

  useEffect(() => {
    fetchMap()
      .then(showMap)
      .catch((error: unknown) => setState({ kind: 'error', message: String(error) }));
    fetchMapStatus()
      .then(setMapStatus)
      .catch((error: unknown) => setUpdateError(`Cannot read the status of the map: ${String(error)}`));
  }, [showMap]);

  // The OK button: the server builds and stores the map and names the new features, then the page
  // shows the new map. A problem of the namer shows in the bar: the map is stored all the same.
  const onUpdateConfirm = (): void => {
    setIsUpdating(true);
    setUpdateError(undefined);
    requestMapUpdate()
      .then(async (result) => {
        if ('status' in result) return setMapStatus(result.status);
        await showMap(result.map);
        if (result.namingProblem !== undefined) setUpdateError(result.namingProblem);
        setMapStatus(await fetchMapStatus());
      })
      .catch((error: unknown) => setUpdateError(`Cannot update the map: ${String(error)}`))
      .finally(() => setIsUpdating(false));
  };

  const root = state.kind === 'ready' ? state.root : undefined;
  const mapRoot = state.kind === 'ready' ? state.mapRoot : undefined;
  const features = state.kind === 'ready' ? state.features : undefined;

  // ELK computes the layout of the visible tree again after each change of the collapsed nodes.
  useEffect(() => {
    if (!root || !features) return;
    let isCurrent = true;
    const { root: visibleRoot, hiddenCounts } = buildVisibleTree(root, collapse.collapsed);
    layoutTree(visibleRoot, features, hiddenCounts)
      .then((nextLayout) => {
        if (isCurrent) setLayout({ ...nextLayout, anchor: collapse.anchor, fit: collapse.fit });
      })
      // The error of an old request does not replace a newer map.
      .catch((error: unknown) => {
        if (isCurrent) setState({ kind: 'error', message: String(error) });
      });
    return () => {
      isCurrent = false;
    };
  }, [root, features, collapse]);

  const mapIndex = useMemo(() => (mapRoot ? indexNodes(mapRoot) : undefined), [mapRoot]);
  const nestedIndex = useMemo(() => (root ? indexNodes(root) : undefined), [root]);
  const findBranch = useCallback(
    (feature: FeatureListItem) =>
      mapIndex && nestedIndex ? findNestedFeatureBranch(mapIndex, nestedIndex, feature) : undefined,
    [mapIndex, nestedIndex],
  );
  const featureBranch = useMemo(() => (selected ? findBranch(selected) : undefined), [findBranch, selected]);

  // A selected feature expands: the path to it, all of the nodes below it, and the paths to the code
  // that it shares with other branches. Then the view moves to the feature, also when the user selects
  // the same feature again.
  const onFeatureSelect = (feature: FeatureListItem | undefined): void => {
    setSelected(feature);
    setReviewError(undefined);
    const branch = feature ? findBranch(feature) : undefined;
    if (!root || !branch) return;
    const { highlighted, featureNodes, sharedNodes } = branch;
    const fit = { key: ++fitRequestCount.current, nodes: [...featureNodes] };
    setCollapse((previous) => ({
      collapsed: removeIds(previous.collapsed, [...highlighted, ...findPathsTo(root, sharedNodes)]),
      fit,
    }));
  };

  // The «Viewed» button: the server removes the mark from the stored map, then the page removes it
  // from its features. The selected feature, the collapsed nodes and the view stay.
  const onFeatureReview = (feature: FeatureListItem): void => {
    if (state.kind !== 'ready' || state.commit === undefined) return;
    setIsReviewing(true);
    setReviewError(undefined);
    requestFeatureReview({ commit: state.commit, entry: state.entry, featureId: feature.id })
      .then(() => {
        setState((previous) =>
          previous.kind === 'ready'
            ? { ...previous, features: previous.features.map((item) => removeChangeMark(item, feature.id)) }
            : previous,
        );
        setSelected((previous) => previous && removeChangeMark(previous, feature.id));
        setCollapse((previous) => ({ collapsed: previous.collapsed, anchor: feature.id }));
      })
      .catch((error: unknown) =>
        setReviewError(`The mark stays: ${error instanceof Error ? error.message : String(error)}`),
      )
      .finally(() => setIsReviewing(false));
  };

  return (
    <div className="app">
      <header className="app-header">
        <span>
          antatlas-visualizer
          {state.kind === 'ready' && (
            <span className="repo">
              {state.title}
              {formatChangeNote(state.features)}
            </span>
          )}
        </span>
        {state.kind === 'ready' && (
          <div className="app-tools">
            <button type="button" onClick={() => setCollapse({ collapsed: new Set(), anchor: state.root.id })}>
              Expand all
            </button>
            <button
              type="button"
              // The root can be out of the view. Show all of the short tree that stays.
              onClick={() =>
                setCollapse({ collapsed: findBranchesBelowRoot(state.root), fit: { key: ++fitRequestCount.current } })
              }
            >
              Collapse all
            </button>
            <FeatureSearch features={state.features} selected={selected} onSelect={onFeatureSelect} />
          </div>
        )}
      </header>
      <MapUpdateBar
        status={mapStatus}
        isUpdating={isUpdating}
        updateError={updateError}
        onUpdateConfirm={onUpdateConfirm}
      />
      <main className="app-body" ref={mapArea}>
        {state.kind === 'loading' && <p className="status">Loading the map…</p>}
        {state.kind === 'error' && <p className="status">Cannot load the map: {state.message}</p>}
        {state.kind === 'ready' && layout && (
          <MapView
            nodes={layout.nodes}
            edges={layout.edges}
            anchor={layout.anchor}
            fit={layout.fit}
            featureBranch={featureBranch}
            onNodeToggle={(id) =>
              setCollapse((previous) => ({ collapsed: toggleId(previous.collapsed, id), anchor: id }))
            }
          />
        )}
        {state.kind === 'ready' && selected && (
          <FeaturePanel
            feature={selected}
            onReview={() => onFeatureReview(selected)}
            isReviewing={isReviewing}
            reviewError={reviewError}
          />
        )}
      </main>
    </div>
  );
}

/** The repo, the entry file, the branch and the commit of a stored map, and the number of the old descriptions. */
function formatMapTitle(map: CodeMap): string {
  const source = map.commit ? `${map.branch} ${map.commit.slice(0, 7)}` : 'not stored';
  const staleCount = map.features.filter((feature) => feature.isStale).length;
  const staleNote = staleCount > 0 ? ` · ⚠ ${staleCount} old ${staleCount === 1 ? 'description' : 'descriptions'}` : '';
  return `${map.repo} · ${map.entry} · ${source}${staleNote}`;
}

/** The number of the new and the changed features that the user did not review: ` · ● 1 new · 2 changed`. */
function formatChangeNote(features: readonly Feature[]): string {
  const newCount = features.filter((feature) => feature.change === 'new').length;
  const changedCount = features.filter((feature) => feature.change === 'changed').length;
  const counts = [newCount > 0 ? `${newCount} new` : '', changedCount > 0 ? `${changedCount} changed` : ''];
  const note = counts.filter((count) => count !== '').join(' · ');
  return note === '' ? '' : ` · ● ${note}`;
}

/** The item without its mark `change` when it is the reviewed feature. */
function removeChangeMark(item: FeatureListItem, reviewedId: string): FeatureListItem {
  if (item.id !== reviewedId) return item;
  const { change: _reviewedChange, ...reviewedItem } = item;
  return reviewedItem;
}
