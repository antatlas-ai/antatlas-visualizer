import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CodeMap, Feature, TreeNode } from '../../code-map-contract/code-map-schema.ts';
import { findFeaturesBelow, indexNodes } from '../../code-map-contract/find-feature-branch.ts';
import type { MapUpdateStatus } from '../../code-map-contract/map-update-status-schema.ts';
import {
  buildVisibleTree,
  findBranchesBelowRoot,
  findCollapsibleFeatures,
  findPathsTo,
  removeIds,
  toggleId,
} from './map-view/collapse-branches.ts';
import { decideMapUpdate } from './map-view/decide-map-update.ts';
import { FeaturePanel } from './map-view/FeaturePanel.tsx';
import { FeatureSearch } from './map-view/FeatureSearch.tsx';
import { fetchMap } from './map-view/fetch-map.ts';
import { findChangedBranches, findNewlyMarkedFeatures } from './map-view/find-changed-branches.ts';
import { type FeatureEdits, findEditedFeatures } from './map-view/find-edited-features.ts';
import { findMapDifference } from './map-view/find-map-difference.ts';
import { computeFitZoom, layoutTree, MIN_READABLE_ZOOM, type TreeLayout } from './map-view/layout-tree.ts';
import { type FeatureListItem, listFeatures } from './map-view/list-features.ts';
import { listenToCodeChanges } from './map-view/listen-to-code-changes.ts';
import { MapUpdateBar, type MapUpdateProgress } from './map-view/MapUpdateBar.tsx';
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

/** The time that the page shows the message of a good update, in milliseconds. */
const UPDATED_MESSAGE_TIME = 4000;

export function App() {
  const mapArea = useRef<HTMLElement>(null);
  const [state, setState] = useState<PageState>({ kind: 'loading' });
  const [collapse, setCollapse] = useState<CollapseState>({ collapsed: new Set() });
  const [layout, setLayout] = useState<(TreeLayout & Omit<CollapseState, 'collapsed'>) | undefined>();
  const [selected, setSelected] = useState<FeatureListItem | undefined>();
  const fitRequestCount = useRef(0);

  const [updateProgress, setUpdateProgress] = useState<MapUpdateProgress>({ kind: 'idle' });
  // A check of the status or an update runs: a second one does not start at the same time.
  const isCheckingUpdate = useRef(false);
  // The user returned to the page during a check: one more check runs after it.
  const hasSkippedCheck = useRef(false);
  // Counts the calls of `showMap`: only the last call shows its map, and the first load does not
  // replace a newer map.
  const showMapCount = useRef(0);
  // The map on the page, as the server gave it. Absent until the page shows a map.
  const shownMap = useRef<CodeMap | undefined>(undefined);
  // Counts the requests of the map: the answer of an older request does not replace a newer map.
  const mapRequestCount = useRef(0);
  // The project files with uncommitted changes, from the last status: the marks «✎ edited now».
  const [changedFiles, setChangedFiles] = useState<readonly string[]>([]);
  // Counts the requests of the status: the answer of an older request does not replace the files.
  const statusRequestCount = useRef(0);
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | undefined>();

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
      entry: map.entry,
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
      if (difference === 'none') return;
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

  // Reads the stored map again and shows it when it is different. Only the answer of the last
  // request counts: a slow answer can hold an older map.
  const reloadMap = useCallback(async () => {
    const request = ++mapRequestCount.current;
    const map = await fetchMap();
    if (request === mapRequestCount.current) await showChangedMap(map);
  }, [showChangedMap]);

  // Reads the status of the stored map, and keeps its changed files when no newer request started.
  const readMapStatus = useCallback(async (): Promise<MapUpdateStatus> => {
    const request = ++statusRequestCount.current;
    const status = await fetchMapStatus();
    if (request === statusRequestCount.current) {
      const files = status.changedFiles ?? [];
      // The same files keep the same list: the features and the layout do not change.
      const isSameList = (previous: readonly string[]): boolean =>
        previous.length === files.length && previous.every((file, index) => file === files[index]);
      setChangedFiles((previous) => (isSameList(previous) ? previous : files));
    }
    return status;
  }, []);

  // The page updates an old map itself, at once: the server builds and stores the map and names
  // the new features, then the page shows the new map. A blocker (uncommitted changes, HEAD on
  // another commit) is not an error: the bar tells it quietly, and the next check tries again.
  // Gives true when the server refused the update: a blocker came after the check of the status.
  const checkAndUpdateMap = useCallback(async (): Promise<boolean> => {
    try {
      const status = await readMapStatus().catch((error: unknown) => {
        throw new Error(`Cannot read the status of the map: ${formatError(error)}`);
      });
      const decision = decideMapUpdate(status);
      // Another page or `antatlas-viz build` stored a newer map: the page shows it.
      if (decision !== 'start' && shownMap.current && status.mapCommit !== shownMap.current.commit) {
        await reloadMap();
      }
      if (decision === 'none') {
        // A problem of the namer stays until the next update: the user must see it.
        setUpdateProgress((previous) => (previous.kind === 'updated' ? previous : { kind: 'idle' }));
        return false;
      }
      if (decision === 'wait') {
        setUpdateProgress(formatWaiting(status));
        return false;
      }
      setUpdateProgress({ kind: 'updating', branch: status.branch, commit: status.branchCommit });
      const result = await requestMapUpdate().catch((error: unknown) => {
        throw new Error(`Cannot update the map: ${formatError(error)}`);
      });
      if ('status' in result) {
        setUpdateProgress(formatWaiting(result.status));
        return true;
      }
      // The map of the update is newer than the answer of a request that started before it.
      ++mapRequestCount.current;
      await showChangedMap(result.map);
      setUpdateProgress({
        kind: 'updated',
        branch: result.map.branch ?? status.branch,
        commit: result.map.commit,
        namingProblem: result.namingProblem,
      });
    } catch (error) {
      setUpdateProgress({ kind: 'failed', message: formatError(error) });
    }
    return false;
  }, [showChangedMap, reloadMap, readMapStatus]);

  // One check at a time. A return to the page during a check (the namer can take a minute) is not
  // lost: a new commit can come with it, so one more check runs after the current one. When the
  // server refused the update (for example, a commit came during the build), one more check tells
  // whether the blocker stays: the page has no button to start the update again.
  const updateOldMap = useCallback(async () => {
    if (isCheckingUpdate.current) {
      hasSkippedCheck.current = true;
      return;
    }
    isCheckingUpdate.current = true;
    let hasCheckedAfterRefusal = false;
    try {
      do {
        hasSkippedCheck.current = false;
        const isRefused = await checkAndUpdateMap();
        if (isRefused && !hasCheckedAfterRefusal) {
          hasCheckedAfterRefusal = true;
          hasSkippedCheck.current = true;
        }
      } while (hasSkippedCheck.current);
    } finally {
      isCheckingUpdate.current = false;
    }
  }, [checkAndUpdateMap]);

  useEffect(() => {
    const loadedMapCount = showMapCount.current;
    fetchMap()
      // An update showed a newer map during the first load: the first map does not replace it.
      .then((map) => (showMapCount.current === loadedMapCount ? showMap(map) : undefined))
      .catch((error: unknown) =>
        setState((previous) => (previous.kind === 'ready' ? previous : { kind: 'error', message: String(error) })),
      );
    void updateOldMap();
    // The observer of the server tells each change of the code: a save, a commit, a checkout. The
    // page checks the map at once, also when it is not visible. After a change of the stored map
    // (an update or a review on another page, `antatlas-viz build`), it reads the map again.
    // A map that cannot be read now: the check of the status tells the problem.
    // A change of the code. During an update (the namer can take a minute), the next check of the
    // map waits for its end: the marks «✎ edited now» come from a read of the status of their own.
    const onCodeChange = (): void => {
      if (isCheckingUpdate.current) readMapStatus().catch(() => undefined);
      void updateOldMap();
    };
    const onMapChange = (): void => {
      reloadMap().catch(() => undefined);
      onCodeChange();
    };
    let hasConnected = false;
    const stopListening = listenToCodeChanges({
      // After a break of the connection, the page reads the map again: a review on another page or
      // the namer can change the map at the same commit, and the page did not get that event. The
      // first connection can come after the first check: a save between them gives the marks now.
      onConnect: () => {
        if (hasConnected) onMapChange();
        else onCodeChange();
        hasConnected = true;
      },
      onCodeChange,
      onMapChange,
    });
    // A second path: the user returns to the page. The server does no periodic work (S19).
    const onPageReturn = (): void => {
      if (document.visibilityState === 'visible') void updateOldMap();
    };
    document.addEventListener('visibilitychange', onPageReturn);
    window.addEventListener('focus', onPageReturn);
    return () => {
      stopListening();
      document.removeEventListener('visibilitychange', onPageReturn);
      window.removeEventListener('focus', onPageReturn);
    };
  }, [showMap, reloadMap, readMapStatus, updateOldMap]);

  // The message of a good update goes away after a short time. A problem of the namer stays.
  useEffect(() => {
    if (updateProgress.kind !== 'updated' || updateProgress.namingProblem !== undefined) return;
    const timer = setTimeout(
      () => setUpdateProgress((previous) => (previous === updateProgress ? { kind: 'idle' } : previous)),
      UPDATED_MESSAGE_TIME,
    );
    return () => clearTimeout(timer);
  }, [updateProgress]);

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
  // The code that the user did not review: the new code is green, the changed code is blue (S24, S25).
  const changedCode = useMemo(() => {
    if (!mapIndex || !nestedIndex || !mapFeatures) return undefined;
    return findChangedBranches(mapIndex, nestedIndex, mapFeatures);
  }, [mapIndex, nestedIndex, mapFeatures]);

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
    const reviewedMap = { commit: state.commit, entry: state.entry };
    requestFeatureReview({ ...reviewedMap, featureId: feature.id })
      .then(() => {
        // An update showed another map during the review: the ids of its nodes can be for other code.
        const isSameMap =
          shownMap.current?.commit === reviewedMap.commit && shownMap.current?.entry === reviewedMap.entry;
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
      <header className="app-header">
        <span>
          antatlas-visualizer
          {state.kind === 'ready' && (
            <span className="repo">
              {state.title}
              {formatChangeNote(features ?? state.features)}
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
            <FeatureSearch features={features ?? state.features} selected={shownSelected} onSelect={onFeatureSelect} />
          </div>
        )}
      </header>
      <MapUpdateBar progress={updateProgress} />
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
            changedCode={changedCode}
            onNodeToggle={(id) =>
              setCollapse((previous) => ({ collapsed: toggleId(previous.collapsed, id), anchor: id }))
            }
          />
        )}
        {state.kind === 'ready' && selected && (
          <FeaturePanel
            feature={shownSelected ?? selected}
            onReview={() => onFeatureReview(selected)}
            isReviewing={isReviewing}
            reviewError={reviewError}
          />
        )}
      </main>
    </div>
  );
}

/** The bar of a blocker. On a current map, the blocker tells that HEAD is not at the commit of the map. */
function formatWaiting(status: MapUpdateStatus): MapUpdateProgress {
  return {
    kind: 'waiting',
    branch: status.branch,
    blockers: status.blockers,
    isMapCurrent: status.reasons.length === 0,
  };
}

/** The error as a line of the page, without the `Error:` prefix. */
function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** The repo, the entry file, the branch and the commit of a stored map, and the number of the old descriptions. */
function formatMapTitle(map: CodeMap): string {
  const source = map.commit ? `${map.branch} ${map.commit.slice(0, 7)}` : 'not stored';
  const staleCount = map.features.filter((feature) => feature.isStale).length;
  const staleNote = staleCount > 0 ? ` · ⚠ ${staleCount} old ${staleCount === 1 ? 'description' : 'descriptions'}` : '';
  return `${map.repo} · ${map.entry} · ${source}${staleNote}`;
}

/**
 * The number of the new and the changed features that the user did not review, and of the features
 * with uncommitted changes: ` · ● 1 new · 2 changed · ✎ 2 edited`.
 */
function formatChangeNote(features: readonly (Feature & FeatureEdits)[]): string {
  const newCount = features.filter((feature) => feature.change === 'new').length;
  const changedCount = features.filter((feature) => feature.change === 'changed').length;
  const editedCount = features.filter((feature) => feature.editedFiles !== undefined).length;
  const counts = [newCount > 0 ? `${newCount} new` : '', changedCount > 0 ? `${changedCount} changed` : ''];
  const note = counts.filter((count) => count !== '').join(' · ');
  const editedNote = editedCount > 0 ? ` · ✎ ${editedCount} edited` : '';
  return `${note === '' ? '' : ` · ● ${note}`}${editedNote}`;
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
