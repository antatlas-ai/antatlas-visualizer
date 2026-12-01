import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type CodeMap,
  isSameFileList,
  listMapEntries,
  type TreeNode,
} from '../../code-map-contract/code-map-schema.ts';
import { findFeaturesBelow, indexNodes } from '../../code-map-contract/find-feature-branch.ts';
import {
  buildVisibleTree,
  findBranchesBelowRoot,
  findCollapsibleFeatures,
  findPathsTo,
  removeIds,
  toggleId,
} from './map-view/collapse-branches.ts';
import { FeatureMarkButtons } from './map-view/FeatureMarkButtons.tsx';
import { FeaturePanel } from './map-view/FeaturePanel.tsx';
import { FeatureSearch, type MarkRequest } from './map-view/FeatureSearch.tsx';
import { findChangedBranches, findNewlyMarkedFeatures } from './map-view/find-changed-branches.ts';
import { findEditedFeatures } from './map-view/find-edited-features.ts';
import { findMapDifference } from './map-view/find-map-difference.ts';
import { computeFitZoom, layoutTree, MIN_READABLE_ZOOM, type TreeLayout } from './map-view/layout-tree.ts';
import { type FeatureListItem, listFeatures } from './map-view/list-features.ts';
import { MapLegend } from './map-view/MapLegend.tsx';
import { MapUpdateBar } from './map-view/MapUpdateBar.tsx';
import { type FitRequest, MapView } from './map-view/MapView.tsx';
import { findNestedFeatureBranch, nestFeatureParts } from './map-view/nest-feature-parts.ts';
import { requestFeatureReview } from './map-view/request-feature-review.ts';
import { useStoredMap } from './map-view/use-stored-map.ts';

/**
 * `root` is the tree that the page shows: the parts of a feature are below its box. `mapRoot` is the
 * tree of the map. `commit` and `entries` tell the stored map: a review of a feature needs them.
 */
type PageState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | {
      kind: 'ready';
      title: MapTitle;
      commit: string | undefined;
      entries: string[];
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

  // Counts the calls of `showMap`: only the last call shows its map.
  const showMapCount = useRef(0);
  // The map on the page, as the server gave it. Absent until the page shows a map.
  const shownMap = useRef<CodeMap | undefined>(undefined);
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | undefined>();
  // The last click on a count of the header: the search opens with these features (S29a).
  const [markRequest, setMarkRequest] = useState<MarkRequest | undefined>();

  // When the full tree is too large to read, the page opens with the features collapsed: the user
  // sees the parts of the app first. The branches of the new and the changed features stay open
  // (S24). A new map clears the selected feature: the ids of the nodes change from one build to the
  // next.
  const showMap = useCallback(async (map: CodeMap) => {
    const call = ++showMapCount.current;
    // One box for each feature: the parts of a feature are below its box.
    const root = nestFeatureParts(map.root, map.features);
    const fullLayout = await layoutTree(root, map.features);
    // A newer map came during the layout: the older map does not replace it.
    if (call !== showMapCount.current) return;
    const viewSize = {
      width: mapArea.current?.clientWidth ?? 1200,
      height: mapArea.current?.clientHeight ?? 800,
    };
    const isTooLarge = computeFitZoom(fullLayout, viewSize) < MIN_READABLE_ZOOM;
    setSelected(undefined);
    setReviewError(undefined);
    const collapsed = isTooLarge
      ? removeIds(findCollapsibleFeatures(root, map.features), findOpenedNodes(map, root))
      : new Set<string>();
    setCollapse({ collapsed });
    shownMap.current = map;
    setState({
      kind: 'ready',
      title: formatMapTitle(map),
      commit: map.commit,
      entries: listMapEntries(map),
      root,
      mapRoot: map.root,
      features: listFeatures(root, map.features),
    });
  }, []);

  // A map from the server: after an update, or after a change of the stored map. The page draws it
  // again only when it is different. When only the commit, the texts and the marks of the features
  // changed (a review on another page, the names of the namer, a commit that does not change the
  // tree), the view, the selected feature and the collapsed nodes stay.
  const showChangedMap = useCallback(
    async (map: CodeMap) => {
      const difference = shownMap.current ? findMapDifference(shownMap.current, map) : 'tree';
      // The map on the page is the newest map: a map that is in the layout now must not replace it.
      if (difference === 'none') {
        ++showMapCount.current;
        return;
      }
      if (difference === 'tree') return showMap(map);
      // A map that is in the layout now must not replace this newer map.
      ++showMapCount.current;
      const previousMap = shownMap.current;
      shownMap.current = map;
      // The same tree and the same nodes of the features: the boxes of the page do not change.
      const root = nestFeatureParts(map.root, map.features);
      const features = listFeatures(root, map.features);
      // The full branch of each new mark opens, also a path that the user collapsed after an earlier
      // mark. The user collapsed the other branches: they stay.
      const newlyMarkedFeatures = findNewlyMarkedFeatures(previousMap?.features ?? [], map.features);
      if (newlyMarkedFeatures.length > 0) {
        const { openedNodes } = findChangedBranches(indexNodes(map.root), indexNodes(root), newlyMarkedFeatures);
        setCollapse((previous) => ({ collapsed: removeIds(previous.collapsed, openedNodes) }));
      }
      // «Viewed» sends the commit of the map: a commit that does not change the tree changes it too.
      setState((previous) =>
        previous.kind === 'ready'
          ? { ...previous, title: formatMapTitle(map), commit: map.commit, features }
          : previous,
      );
      setSelected((previous) => previous && features.find((feature) => feature.id === previous.id));
    },
    [showMap],
  );

  // The requests of the map and of its status (S26). The page shows each map that the hook gives.
  const { updateProgress, changedFiles } = useStoredMap({
    showMap: showChangedMap,
    onLoadError: (message) =>
      setState((previous) => (previous.kind === 'ready' ? previous : { kind: 'error', message })),
  });

  const root = state.kind === 'ready' ? state.root : undefined;
  const mapRoot = state.kind === 'ready' ? state.mapRoot : undefined;
  const mapFeatures = state.kind === 'ready' ? state.features : undefined;
  // The features with the marks «✎ edited now»: the same items when no module of a feature changed.
  const features = useMemo(() => {
    if (!mapFeatures) return undefined;
    const editedFilesById = findEditedFeatures(mapFeatures, changedFiles);
    if (editedFilesById.size === 0) return mapFeatures;
    return mapFeatures.map((feature) => {
      const editedFiles = editedFilesById.get(feature.id);
      return editedFiles ? { ...feature, editedFiles } : feature;
    });
  }, [mapFeatures, changedFiles]);
  const shownSelected = selected && (features?.find((feature) => feature.id === selected.id) ?? selected);

  const mapIndex = useMemo(() => (mapRoot ? indexNodes(mapRoot) : undefined), [mapRoot]);
  const nestedIndex = useMemo(() => (root ? indexNodes(root) : undefined), [root]);
  // The code that the user did not review: the new code is green, the changed code is blue (S24, S25).
  const changedCode = useMemo(() => {
    if (!mapIndex || !nestedIndex || !mapFeatures) return undefined;
    return findChangedBranches(mapIndex, nestedIndex, mapFeatures);
  }, [mapIndex, nestedIndex, mapFeatures]);

  // ELK computes the layout of the visible tree again after each change of the collapsed nodes. The
  // words of the new and the changed code change the height of a node: a review computes it again.
  useEffect(() => {
    if (!root || !features) return;
    let isCurrent = true;
    const { root: visibleRoot, hiddenCounts } = buildVisibleTree(root, collapse.collapsed);
    layoutTree(visibleRoot, features, hiddenCounts, changedCode)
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
  }, [root, features, collapse, changedCode]);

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

  // Escape closes the panel of the selected feature. The search and the legend use their own
  // Escape first: the search prevents the default of its key, and the legend is a dialog.
  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest('dialog')) return;
      setSelected(undefined);
      setReviewError(undefined);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  // The «Mark as viewed» button: the server removes the mark from the stored map, then the page removes it
  // from its features. The selected feature, the collapsed nodes and the view stay.
  const onFeatureReview = (feature: FeatureListItem): void => {
    if (state.kind !== 'ready' || state.commit === undefined) return;
    setIsReviewing(true);
    setReviewError(undefined);
    const reviewedMap = { commit: state.commit, entries: state.entries };
    requestFeatureReview({ ...reviewedMap, featureId: feature.id })
      .then(() => {
        // An update showed another map during the review: the ids of its nodes can be for other code.
        const isSameMap =
          shownMap.current?.commit === reviewedMap.commit &&
          isSameFileList(listMapEntries(shownMap.current), reviewedMap.entries);
        if (!isSameMap) return;
        // The server removes the marks of the features below the reviewed feature too (qa of S25).
        const reviewedIds = new Set([feature.id, ...findFeaturesBelow(state.features, feature.id)]);
        setState((previous) =>
          previous.kind === 'ready'
            ? { ...previous, features: previous.features.map((item) => removeChangeMark(item, reviewedIds)) }
            : previous,
        );
        setSelected((previous) => previous && removeChangeMark(previous, reviewedIds));
        setCollapse((previous) => ({ collapsed: previous.collapsed, anchor: feature.id }));
      })
      .catch((error: unknown) =>
        setReviewError(`The mark stays: ${error instanceof Error ? error.message : String(error)}`),
      )
      .finally(() => setIsReviewing(false));
  };

  return (
    <div className="app">
      {/* The name of the repo first; the entry files, the branch and the commit on a small line. The
          header keeps its height when the counts of the marks come (S29a). */}
      <header className="app-header">
        <div className="app-title">
          <span className="app-title__name">{state.kind === 'ready' ? state.title.name : 'antatlas-visualizer'}</span>
          {state.kind === 'ready' && <span className="app-title__details">{state.title.details}</span>}
        </div>
        {state.kind === 'ready' && (
          <>
            <FeatureMarkButtons
              features={features ?? state.features}
              onMarkSelect={(mark) => setMarkRequest((previous) => ({ key: (previous?.key ?? 0) + 1, mark }))}
            />
            <div className="app-tools">
              <button
                type="button"
                className="page-button"
                onClick={() => setCollapse({ collapsed: new Set(), anchor: state.root.id })}
              >
                Expand all
              </button>
              <button
                type="button"
                className="page-button"
                // The root can be out of the view. Show all of the short tree that stays.
                onClick={() =>
                  setCollapse({ collapsed: findBranchesBelowRoot(state.root), fit: { key: ++fitRequestCount.current } })
                }
              >
                Collapse all
              </button>
              <FeatureSearch
                features={features ?? state.features}
                selected={shownSelected}
                onSelect={onFeatureSelect}
                markRequest={markRequest}
              />
            </div>
          </>
        )}
      </header>
      <MapUpdateBar progress={updateProgress} />
      <main className="app-body" ref={mapArea}>
        {state.kind === 'loading' && <p className="status">Loading the map…</p>}
        {state.kind === 'error' && (
          <div className="status status--error" role="alert">
            <p>The map did not load. Check that antatlas-viz runs, then reload the page.</p>
            <button type="button" className="page-button" onClick={() => window.location.reload()}>
              Reload
            </button>
            <p className="status__detail">{state.message}</p>
          </div>
        )}
        {state.kind === 'ready' && <MapLegend />}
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
            feature={shownSelected ?? selected}
            onReview={() => onFeatureReview(selected)}
            onClose={() => onFeatureSelect(undefined)}
            isReviewing={isReviewing}
            reviewError={reviewError}
          />
        )}
      </main>
    </div>
  );
}

/** The title of the header: the name of the repo, and a small line with the data of the map. */
interface MapTitle {
  name: string;
  /** The tool, the entry files, the branch and the commit of a stored map, and the number of the old descriptions. */
  details: string;
}

function formatMapTitle(map: CodeMap): MapTitle {
  const source = map.commit ? `${map.branch} ${map.commit.slice(0, 7)}` : 'not stored';
  const staleCount = map.features.filter((feature) => feature.isStale).length;
  const staleNote = staleCount > 0 ? ` · ⚠ ${staleCount} old ${staleCount === 1 ? 'description' : 'descriptions'}` : '';
  return { name: map.repo, details: `antatlas-visualizer · ${listMapEntries(map).join(', ')} · ${source}${staleNote}` };
}

/** The nodes that the page opens for the marks of the map: `root` is the tree of the page (S24). */
function findOpenedNodes(map: CodeMap, root: TreeNode): Set<string> {
  return findChangedBranches(indexNodes(map.root), indexNodes(root), map.features).openedNodes;
}

/** The item without its mark `change` and its lists of files when it is a reviewed feature. */
function removeChangeMark(item: FeatureListItem, reviewedIds: ReadonlySet<string>): FeatureListItem {
  if (!reviewedIds.has(item.id)) return item;
  const {
    change: _reviewedChange,
    changedModules: _reviewedModules,
    newModules: _reviewedNewModules,
    ...reviewedItem
  } = item;
  return reviewedItem;
}
