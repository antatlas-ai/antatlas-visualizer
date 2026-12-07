import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type CodeMap,
  isSameFileList,
  listMapEntries,
  type TestFile,
  type TreeNode,
  type UnreachedFile,
} from '../../code-map-contract/code-map-schema.ts';
import type { FeatureChangeGroup } from '../../code-map-contract/feature-changes-schema.ts';
import { findFeaturesBelow, indexNodes } from '../../code-map-contract/find-feature-branch.ts';
import { findNodeFeatures } from '../../code-map-contract/find-node-features.ts';
import { splitFeatureModules } from '../../code-map-contract/split-feature-modules.ts';
import { AgentContextView } from './map-view/AgentContextView.tsx';
import { AgentSearchStatus } from './map-view/AgentSearchStatus.tsx';
import { addFeatureTests, findTestNames } from './map-view/add-feature-tests.ts';
import {
  addUnreachedBranch,
  countUnreachedFunctions,
  createUnreachedItem,
  findUnreachedGroups,
  listUnreachedNodeIds,
  openUnreachedBranch,
  UNREACHED_ID,
  updateUnreachedCollapse,
} from './map-view/add-unreached-branch.ts';
import {
  buildVisibleTree,
  findBranchesBelowRoot,
  findCollapsibleFeatures,
  findPathsTo,
  removeIds,
  toggleId,
} from './map-view/collapse-branches.ts';
import { countTestCoverage } from './map-view/count-covered-functions.ts';
import { countFileTests } from './map-view/count-file-tests.ts';
import { canShowChanges } from './map-view/describe-feature-changes.ts';
import { explainFeatureModules } from './map-view/explain-feature-modules.ts';
import { FeatureChangesView } from './map-view/FeatureChangesView.tsx';
import { FeatureMarkButtons } from './map-view/FeatureMarkButtons.tsx';
import { FeaturePanel } from './map-view/FeaturePanel.tsx';
import { FeatureSearch, type MarkRequest } from './map-view/FeatureSearch.tsx';
import { findAffectedFeatures } from './map-view/find-affected-features.ts';
import { findChangedBranches, findNewlyMarkedFeatures } from './map-view/find-changed-branches.ts';
import { findOutsideEdits, markEditedFeatures } from './map-view/find-edited-features.ts';
import { findMapDifference } from './map-view/find-map-difference.ts';
import { findSearchedFeatures, findSearchedNodes } from './map-view/find-searched-features.ts';
import { findAncestorIds, findGroupsAbove, listFeatureGroups } from './map-view/group-features.ts';
import { LiveChangesSwitch } from './map-view/LiveChangesSwitch.tsx';
import { APP_CARD_ID, findFirstOpenStations, layoutMetroMap } from './map-view/layout-metro-map.ts';
import {
  computeFitZoom,
  flattenTree,
  hideEditedMarks,
  layoutTree,
  MIN_READABLE_ZOOM,
  type TreeLayout,
} from './map-view/layout-tree.ts';
import { type FeatureListItem, listFeatures } from './map-view/list-features.ts';
import { MapLegend } from './map-view/MapLegend.tsx';
import { MapUpdateBar } from './map-view/MapUpdateBar.tsx';
import { type FitRequest, MapView } from './map-view/MapView.tsx';
import { MeterView } from './map-view/MeterView.tsx';
import { MetroMapView } from './map-view/MetroMapView.tsx';
import { measureTextWidth } from './map-view/measure-text-width.ts';
import { findNestedFeatureBranch, nestFeatureParts } from './map-view/nest-feature-parts.ts';
import { requestFeatureCard } from './map-view/request-feature-card.ts';
import {
  type ReviewRequest,
  requestAllFeaturesReview,
  requestFeatureReview,
  type ShownMap,
} from './map-view/request-feature-review.ts';
import { readLiveChangesChoice, storeLiveChangesChoice } from './map-view/store-live-changes-choice.ts';
import { findBrowserStorage, type MapTheme, readThemeChoice, storeThemeChoice } from './map-view/store-theme-choice.ts';
import { TaskCardsView } from './map-view/TaskCardsView.tsx';
import { TestCoverageDialog } from './map-view/TestCoverageDialog.tsx';
import { ThemeSwitch } from './map-view/ThemeSwitch.tsx';
import { useAgentSearches } from './map-view/use-agent-searches.ts';
import { useStoredMap } from './map-view/use-stored-map.ts';

/**
 * `root` is the tree that the page shows: the parts of a feature are below its box. `mapRoot` is the
 * tree of the map. `unreached` has the functions that no code of the tree reaches, and `tests` the test
 * files. `commit` and `entries` tell the stored map: a review of a feature needs them.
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
      unreached: readonly UnreachedFile[];
      tests: readonly TestFile[];
      features: FeatureListItem[];
    };

/**
 * The collapsed nodes of «Classic», and what the view does after the next layout: keep the anchor
 * node at the same place on the screen, or move to the nodes of a fit request.
 */
interface CollapseState {
  collapsed: ReadonlySet<string>;
  anchor?: string | undefined;
  fit?: FitRequest | undefined;
  /**
   * The collapsed nodes of a new map when its full tree is too large to read. «Classic» measures
   * the full tree when it shows this map the first time (S29b): «Feature tree» does not
   * wait for this layout.
   */
  pendingCollapse?: ReadonlySet<string> | undefined;
}

/** The open lines and branches of «Feature tree», and what its view does after the next layout. */
interface MetroViewState {
  expandedIds: ReadonlySet<string>;
  anchor?: string | undefined;
  fit?: FitRequest | undefined;
}

/** What «Classic» opens for a feature, and where its view moves. */
interface ClassicReveal {
  openedIds: string[];
  fit: FitRequest;
}

export function App() {
  const mapArea = useRef<HTMLElement>(null);
  const [state, setState] = useState<PageState>({ kind: 'loading' });
  const [theme, setTheme] = useState<MapTheme>(() => readThemeChoice(findBrowserStorage()));
  // The switch «Live changes» (S30): the features with uncommitted files pulse in amber.
  const [isLiveChangesOn, setIsLiveChangesOn] = useState(() => readLiveChangesChoice(findBrowserStorage()));
  const [collapse, setCollapse] = useState<CollapseState>({ collapsed: new Set() });
  const [layout, setLayout] = useState<(TreeLayout & Omit<CollapseState, 'collapsed'>) | undefined>();
  // The open lines and branches of «Feature tree»: the metro map (S37a, S55).
  const [metroView, setMetroView] = useState<MetroViewState>({ expandedIds: new Set() });
  const [selected, setSelected] = useState<FeatureListItem | undefined>();
  // The changed feature whose panel «Changes» the user opened with «Show the changes» (S54). Each new selection of a
  // feature, a review of the feature and a map without its mark `changed` close it.
  const [openChangesId, setOpenChangesId] = useState<string | undefined>();
  // The tool panel of the header that is open: «Task cards» (S68d), «Agent context» or «Meter». It opens in the place
  // of the panel «Changes»: only one of these panels is open. «Meter» stays mounted when it is closed, so its runs stay.
  const [openToolPanel, setOpenToolPanel] = useState<ToolPanel | undefined>();
  // The header buttons of the tool panels: «Close» and Escape move the focus back to the button of the panel.
  const toolPanelButtons = useRef<Partial<Record<ToolPanel, HTMLButtonElement | null>>>({});
  const closeToolPanel = useCallback((panel: ToolPanel): void => {
    setOpenToolPanel((previous) => (previous === panel ? undefined : previous));
    toolPanelButtons.current[panel]?.focus();
  }, []);
  // The selected feature for the work that ends later: the first layout of «Classic» shows it.
  const selectedRef = useRef<FeatureListItem | undefined>(undefined);
  selectedRef.current = selected;
  const fitRequestCount = useRef(0);

  // The map on the page, as the server gave it. Absent until the page shows a map.
  const shownMap = useRef<CodeMap | undefined>(undefined);
  const [reviewRequest, setReviewRequest] = useState<ReviewRequest | undefined>();
  // The problem of a review of one feature shows in the panel, of all of the features below the header.
  const [reviewError, setReviewError] = useState<string | undefined>();
  const [allReviewError, setAllReviewError] = useState<string | undefined>();
  // The last click on a count of the header: the search opens with these features (S29a).
  const [markRequest, setMarkRequest] = useState<MarkRequest | undefined>();

  // A new map clears the selected feature: the ids of the nodes change from one build to the next.
  // «Classic» opens with the features collapsed when the full tree is too large to read: the user
  // sees the parts of the app first. The branches of the new and the changed features stay open
  // (S24). «Feature tree» opens each line, and the branches above a mark (S37a).
  const showMap = useCallback(async (map: CodeMap) => {
    // One box for each feature: the parts of a feature are below its box.
    const root = nestFeatureParts(map.root, map.features);
    const features = listPageFeatures(map, root);
    const unreached = map.unreached ?? [];
    setSelected(undefined);
    setReviewError(undefined);
    setLayout(undefined);
    setCollapse({
      collapsed: new Set(),
      pendingCollapse: new Set([
        ...removeIds(findCollapsibleFeatures(root, map.features), findOpenedNodes(map, root)),
        ...findUnreachedGroups(unreached),
      ]),
    });
    setMetroView({ expandedIds: findFirstOpenStations(features) });
    shownMap.current = map;
    setState({
      kind: 'ready',
      title: formatMapTitle(map),
      commit: map.commit,
      entries: listMapEntries(map),
      root,
      mapRoot: map.root,
      unreached,
      tests: map.tests ?? [],
      features,
    });
  }, []);

  // A map from the server: after an update, or after a change of the stored map. The page draws it
  // again only when it is different. When only the commit, the texts and the marks of the features, or
  // the functions that no code reaches, changed (a review on another page, the names of the namer, a
  // commit that does not change the tree), the view, the selected feature and the collapsed nodes stay.
  const showChangedMap = useCallback(
    async (map: CodeMap) => {
      const difference = shownMap.current ? findMapDifference(shownMap.current, map) : 'tree';
      if (difference === 'none') return;
      if (difference === 'tree') return showMap(map);
      const previousMap = shownMap.current;
      shownMap.current = map;
      // The same tree and the same nodes of the features: the boxes of the page do not change.
      const root = nestFeatureParts(map.root, map.features);
      const features = listPageFeatures(map, root);
      // The functions that no code reaches can change without a change of the tree (S40c): a commit of the
      // migrations. An anchor on one of them is for other code now.
      const unreached = map.unreached ?? [];
      const previousUnreached = previousMap?.unreached ?? [];
      if (JSON.stringify(previousUnreached) !== JSON.stringify(unreached)) {
        const previousIds = listUnreachedNodeIds(previousUnreached);
        const update = (ids: ReadonlySet<string>) => updateUnreachedCollapse(ids, previousUnreached, unreached);
        setCollapse((previous) => ({
          ...previous,
          anchor: previous.anchor !== undefined && previousIds.has(previous.anchor) ? undefined : previous.anchor,
          collapsed: update(previous.collapsed),
          pendingCollapse: previous.pendingCollapse && update(previous.pendingCollapse),
        }));
      }
      // The full branch of each new mark opens, also a path that the user collapsed after an earlier
      // mark. The user collapsed the other branches: they stay. «Classic» did not measure the map
      // yet: its first collapse keeps the branch open too (qa of S29b).
      const newlyMarkedFeatures = findNewlyMarkedFeatures(previousMap?.features ?? [], map.features);
      if (newlyMarkedFeatures.length > 0) {
        const { openedNodes } = findChangedBranches(indexNodes(map.root), indexNodes(root), newlyMarkedFeatures);
        setCollapse((previous) => ({
          ...previous,
          collapsed: removeIds(previous.collapsed, openedNodes),
          pendingCollapse: previous.pendingCollapse && removeIds(previous.pendingCollapse, openedNodes),
        }));
        const newlyMarkedIds = new Set(newlyMarkedFeatures.map((feature) => feature.id));
        const groupsAbove = findGroupsAbove(features, (feature) => newlyMarkedIds.has(feature.id));
        setMetroView((view) => ({ expandedIds: new Set([...view.expandedIds, ...groupsAbove]) }));
      }
      // «Mark as viewed» sends the commit of the map: a commit that does not change the tree changes it too.
      setState((previous) =>
        previous.kind === 'ready'
          ? { ...previous, title: formatMapTitle(map), commit: map.commit, unreached, tests: map.tests ?? [], features }
          : previous,
      );
      setSelected((previous) => previous && features.find((feature) => feature.id === previous.id));
      // A review on another page or by `build` removed the mark: the panel «Changes» closes. Else a later change of
      // the feature opens it again without a click (qa of S54).
      setOpenChangesId((previous) =>
        features.some((feature) => feature.id === previous && canShowChanges(feature)) ? previous : undefined,
      );
    },
    [showMap],
  );

  // The requests of the map and of its status (S26). The page shows each map that the hook gives.
  const { updateProgress, changedFiles, waitingSplitCount } = useStoredMap({
    showMap: showChangedMap,
    onLoadError: (message) =>
      setState((previous) => (previous.kind === 'ready' ? previous : { kind: 'error', message })),
  });

  const root = state.kind === 'ready' ? state.root : undefined;
  const mapRoot = state.kind === 'ready' ? state.mapRoot : undefined;
  const unreached = state.kind === 'ready' ? state.unreached : undefined;
  const mapFeatures = state.kind === 'ready' ? state.features : undefined;
  const tests = state.kind === 'ready' ? state.tests : undefined;
  const repoName = state.kind === 'ready' ? state.title.name : undefined;
  const mapFiles = useMemo(
    () =>
      mapRoot && unreached
        ? new Set([...flattenTree(mapRoot).nodes, ...unreached].map(({ file }) => file))
        : new Set<string>(),
    [mapRoot, unreached],
  );
  // The changed files that are in no feature: the features of their folder show them, or «Not reached» (S39a).
  const outsideEdits = useMemo(
    () => findOutsideEdits(mapFeatures ?? [], isLiveChangesOn ? (changedFiles ?? []) : [], mapFiles),
    [mapFeatures, changedFiles, isLiveChangesOn, mapFiles],
  );
  // The features with the marks «✎ edited now»: the same items when no module of a feature and no file
  // near it changed, and when the switch «Live changes» is off (S30).
  const features = useMemo(
    () => mapFeatures && markEditedFeatures(mapFeatures, changedFiles ?? [], isLiveChangesOn, outsideEdits.filesById),
    [mapFeatures, changedFiles, isLiveChangesOn, outsideEdits],
  );
  // The status of the map comes after the map: the first status of a map opens the branches above the
  // edited features in «Feature tree» (S24, qa of S37).
  const rootWithOpenEdits = useRef<TreeNode | undefined>(undefined);
  useEffect(() => {
    if (!root || !features || changedFiles === undefined || rootWithOpenEdits.current === root) return;
    rootWithOpenEdits.current = root;
    const groupsAbove = findGroupsAbove(features, (feature) => feature.editedFiles !== undefined);
    if (groupsAbove.size === 0) return;
    setMetroView((view) => ({ ...view, expandedIds: new Set([...view.expandedIds, ...groupsAbove]) }));
  }, [root, features, changedFiles]);
  const shownSelected = selected && (features?.find((feature) => feature.id === selected.id) ?? selected);

  const mapIndex = useMemo(() => (mapRoot ? indexNodes(mapRoot) : undefined), [mapRoot]);
  // Why each module is in the selected feature (S51): the panel and the dialog of the changes tell it.
  const moduleReasons = useMemo(
    () =>
      mapIndex && features && shownSelected ? explainFeatureModules(mapIndex, features, shownSelected) : undefined,
    [mapIndex, features, shownSelected],
  );
  // The panel «Changes» (S53): the features that call the changed functions, from the map, and the marks that make
  // the panel load the changes again after a review.
  const featureByNode = useMemo(
    () => (mapIndex && mapFeatures ? findNodeFeatures(mapIndex, mapFeatures) : undefined),
    [mapIndex, mapFeatures],
  );
  const findAffected = useCallback(
    (groups: readonly FeatureChangeGroup[]) =>
      mapIndex && mapFeatures && featureByNode
        ? findAffectedFeatures(mapIndex, mapFeatures, featureByNode, groups)
        : [],
    [mapIndex, mapFeatures, featureByNode],
  );
  const marksKey = useMemo(
    () => (mapFeatures ?? []).flatMap((feature) => (feature.change ? [feature.id] : [])).join(','),
    [mapFeatures],
  );
  const nestedIndex = useMemo(() => (root ? indexNodes(root) : undefined), [root]);
  // The tree of «Classic»: with the branch of the functions that no code reaches (S40c).
  const isUnreachedEdited = outsideEdits.unreachedFiles.length > 0;
  const classicRoot = useMemo(
    () => root && unreached && addUnreachedBranch(root, unreached, isUnreachedEdited),
    [root, unreached, isUnreachedEdited],
  );
  // The test files that call a function: the boxes of «Classic» name them (S43a).
  const testNames = useMemo(() => findTestNames(tests ?? []), [tests]);
  const classicNodes = useMemo(() => (classicRoot ? flattenTree(classicRoot).nodes : []), [classicRoot]);
  // The test coverage of the header (S44, S45): all of the code that the tests run, not only their own calls.
  const testCoverage = useMemo(
    () => (mapRoot && unreached && tests ? countTestCoverage(mapRoot, unreached, tests) : undefined),
    [mapRoot, unreached, tests],
  );
  // The number of the tests of each file: the lists of the files of the panel show it (S49).
  const testCountByFile = useMemo(
    () => (mapRoot && unreached && tests ? countFileTests(mapRoot, unreached, tests) : new Map<string, number>()),
    [mapRoot, unreached, tests],
  );
  const unreachedItem = useMemo(
    () => createUnreachedItem(countUnreachedFunctions(unreached ?? []), outsideEdits.unreachedFiles),
    [unreached, outsideEdits],
  );
  // «Not reached» has a tooltip only with edits: it names the files.
  const tooltipItems = useMemo(
    () => (unreachedItem?.editedFiles ? [...(features ?? []), unreachedItem] : (features ?? [])),
    [features, unreachedItem],
  );
  // The violet light of the searches of the agents, only while «Live changes» is on (S31b). It adds
  // a class to the boxes and the stations: ELK does not compute the layout again for each search.
  const searchLights = useAgentSearches(isLiveChangesOn);
  const featureSearchLights = useMemo(
    () => findSearchedFeatures(mapFeatures ?? [], searchLights),
    [mapFeatures, searchLights],
  );
  const nodeSearchLights = useMemo(
    () => findSearchedNodes(classicNodes, featureSearchLights, searchLights),
    [classicNodes, featureSearchLights, searchLights],
  );
  // The code that the user did not review: the new code is green, the changed code is blue (S24, S25).
  const changedCode = useMemo(() => {
    if (!mapIndex || !nestedIndex || !mapFeatures) return undefined;
    return findChangedBranches(mapIndex, nestedIndex, mapFeatures);
  }, [mapIndex, nestedIndex, mapFeatures]);
  const findBranch = useCallback(
    (feature: FeatureListItem) =>
      mapIndex && nestedIndex ? findNestedFeatureBranch(mapIndex, nestedIndex, feature) : undefined,
    [mapIndex, nestedIndex],
  );
  const featureBranch = useMemo(() => (selected ? findBranch(selected) : undefined), [findBranch, selected]);

  // A selected feature expands in «Classic»: the path to it, all of the nodes below it, and the paths
  // to the code that it shares with other branches. Then the view moves to the feature. After «Show
  // the code», the box of the feature gets the keyboard focus.
  const findClassicReveal = useCallback(
    (feature: FeatureListItem, isFocusMoved = false): ClassicReveal | undefined => {
      const branch = findBranch(feature);
      if (!root || !branch) return undefined;
      return {
        openedIds: [...branch.highlighted, ...findPathsTo(root, branch.sharedNodes)],
        fit: {
          key: ++fitRequestCount.current,
          nodes: [...branch.featureNodes],
          focusId: isFocusMoved ? feature.id : undefined,
        },
      };
    },
    [findBranch, root],
  );
  // The card «Not reached» opens the branch of the functions that no code reaches by one level (S40c).
  const createUnreachedFit = useCallback(
    (): FitRequest => ({ key: ++fitRequestCount.current, nodes: [UNREACHED_ID], focusId: UNREACHED_ID }),
    [],
  );
  // «Show the code» or the card «Not reached» on a map that «Classic» did not measure yet: the first
  // measure moves the view and the focus.
  const requestedReveal = useRef<'feature' | 'unreached' | undefined>(undefined);

  // «Classic» shows a new map the first time: it measures the full tree, and collapses the features
  // when the tree is too large to read. A feature that the user selected before opens. The functions that
  // no code reaches are closed, and the measure does not count them (S40c).
  const pendingCollapse = collapse.pendingCollapse;
  useEffect(() => {
    if (theme !== 'classic' || !root || !mapFeatures || !unreached || !pendingCollapse) return;
    let isCurrent = true;
    layoutTree(root, mapFeatures, undefined, undefined, testNames)
      .then((fullLayout) => {
        if (!isCurrent) return;
        const viewSize = {
          width: mapArea.current?.clientWidth ?? 1200,
          height: mapArea.current?.clientHeight ?? 800,
        };
        const isTooLarge = computeFitZoom(fullLayout, viewSize) < MIN_READABLE_ZOOM;
        const collapsed = isTooLarge ? pendingCollapse : findUnreachedGroups(unreached);
        const request = requestedReveal.current;
        requestedReveal.current = undefined;
        // A feature that the user selected after the click on the card wins: the click clears the selection.
        if (request === 'unreached' && !selectedRef.current) {
          setCollapse({ collapsed: openUnreachedBranch(collapsed, root.id, unreached), fit: createUnreachedFit() });
          return;
        }
        const reveal = selectedRef.current && findClassicReveal(selectedRef.current, request === 'feature');
        setCollapse(reveal ? { collapsed: removeIds(collapsed, reveal.openedIds), fit: reveal.fit } : { collapsed });
      })
      .catch((error: unknown) => {
        if (isCurrent) setState({ kind: 'error', message: String(error) });
      });
    return () => {
      isCurrent = false;
    };
  }, [theme, root, mapFeatures, unreached, pendingCollapse, testNames, findClassicReveal, createUnreachedFit]);

  // ELK computes the layout of the visible tree of «Classic» again after each change of the collapsed
  // nodes. The words of the new and the changed code change the height of a node: a review computes
  // it again.
  useEffect(() => {
    if (theme !== 'classic' || !classicRoot || !features || collapse.pendingCollapse) return;
    let isCurrent = true;
    const { root: visibleRoot, hiddenCounts } = buildVisibleTree(classicRoot, collapse.collapsed);
    layoutTree(visibleRoot, features, hiddenCounts, changedCode, testNames)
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
  }, [theme, classicRoot, features, collapse, changedCode, testNames]);
  // «Live changes» off removes the marks from the boxes of «Classic» at once: the layout without them
  // comes from ELK later (qa of S30).
  const shownLayout = useMemo(
    () => layout && (isLiveChangesOn ? layout : hideEditedMarks(layout)),
    [layout, isLiveChangesOn],
  );

  // The layout of «Feature tree» comes from the features of the map: it needs no layout of the code (S37a).
  const metroLayout = useMemo(() => {
    if (theme !== 'feature-tree' || !features || repoName === undefined) return undefined;
    return layoutMetroMap(features, repoName, metroView.expandedIds, measureTextWidth, unreachedItem);
  }, [theme, features, repoName, metroView.expandedIds, unreachedItem]);

  // «Feature tree» changes the colors of the page through `data-theme` on `<html>`.
  useEffect(() => {
    if (theme === 'classic') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [theme]);

  // «Feature tree» opens the branches above a feature and moves the view to it.
  const revealInMetroMap = (feature: FeatureListItem): void => {
    if (!features) return;
    const ancestorIds = findAncestorIds(features, feature.id);
    const fit = { key: ++fitRequestCount.current, nodes: [feature.id] };
    setMetroView((previous) => ({ expandedIds: new Set([...previous.expandedIds, ...ancestorIds]), fit }));
  };

  // A feature from the search: «Classic» opens its branch, «Feature tree» opens the branches above it.
  // Then the view moves to the feature, also when the user selects the same feature again.
  const onFeatureSelect = (feature: FeatureListItem | undefined): void => {
    setSelected(feature);
    setReviewError(undefined);
    // A new or changed feature opens the panel «Changes» at once: the user sees the code without a click (fix). An
    // open tool panel stays open: a link in it selects the feature, and the panel «Changes» waits for its button.
    setOpenChangesId(feature && openToolPanel === undefined && canShowChanges(feature) ? feature.id : undefined);
    if (!feature) return;
    if (theme !== 'classic') {
      revealInMetroMap(feature);
      return;
    }
    const reveal = findClassicReveal(feature);
    if (!reveal) return;
    setCollapse((previous) => ({
      ...previous,
      anchor: undefined,
      collapsed: removeIds(previous.collapsed, reveal.openedIds),
      fit: reveal.fit,
    }));
  };

  // A click on a station of «Feature tree»: the feature is selected, and its branch opens or closes. The clicked
  // station stays at its place on the screen.
  const onFeatureClick = (featureId: string): void => {
    const feature = features?.find((item) => item.id === featureId);
    if (!feature || !features || theme === 'classic') return;
    setSelected(feature);
    setReviewError(undefined);
    setOpenChangesId(openToolPanel === undefined && canShowChanges(feature) ? feature.id : undefined);
    const isGroup = features.some((item) => item.parent === featureId);
    setMetroView(({ expandedIds }) => ({
      expandedIds: isGroup ? toggleId(expandedIds, featureId) : expandedIds,
      anchor: featureId,
    }));
  };

  const onThemeChange = (nextTheme: MapTheme): void => {
    setTheme(nextTheme);
    storeThemeChoice(findBrowserStorage(), nextTheme);
    requestedReveal.current = undefined;
    // An old fit request of «Classic» does not move its new view: «Classic» opens again only with a
    // new layout (qa of S29b).
    if (nextTheme === 'classic') setCollapse((previous) => ({ ...previous, anchor: undefined, fit: undefined }));
    if (nextTheme !== 'classic') {
      setLayout(undefined);
      if (selected) revealInMetroMap(selected);
    }
  };

  const onLiveChangesToggle = (isOn: boolean): void => {
    setIsLiveChangesOn(isOn);
    storeLiveChangesChoice(findBrowserStorage(), isOn);
  };

  // «Show the code» of the panel: «Classic» opens the branch of the same feature, and the box of the
  // feature gets the keyboard focus: the button of the panel is not in «Classic». A new map opens it
  // after the first measure of the full tree.
  const onShowCode = (feature: FeatureListItem): void => {
    setTheme('classic');
    storeThemeChoice(findBrowserStorage(), 'classic');
    if (collapse.pendingCollapse) {
      requestedReveal.current = 'feature';
      return;
    }
    const reveal = findClassicReveal(feature, true);
    setCollapse((previous) =>
      reveal
        ? { collapsed: removeIds(previous.collapsed, reveal.openedIds), fit: reveal.fit }
        : { collapsed: previous.collapsed },
    );
  };

  // A click on the card «Not reached»: «Classic» opens the branch of the functions that no code reaches,
  // without a selected feature (S40c).
  const onUnreachedSelect = (): void => {
    if (!root || !unreached) return;
    setSelected(undefined);
    setReviewError(undefined);
    setTheme('classic');
    storeThemeChoice(findBrowserStorage(), 'classic');
    if (collapse.pendingCollapse) {
      requestedReveal.current = 'unreached';
      return;
    }
    const fit = createUnreachedFit();
    setCollapse((previous) => ({ collapsed: openUnreachedBranch(previous.collapsed, root.id, unreached), fit }));
  };

  // Escape closes the top panel: first an open tool panel of the header, then the panel of the selected feature. The
  // search, the legend and the test coverage use their own Escape first: the search prevents the default of its key,
  // and the two others are dialogs.
  useEffect(() => {
    if (!selected && openToolPanel === undefined) return;
    const onKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest('dialog')) return;
      if (openToolPanel !== undefined) {
        closeToolPanel(openToolPanel);
        return;
      }
      setSelected(undefined);
      setReviewError(undefined);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selected, openToolPanel, closeToolPanel]);

  // A review: the server removes the marks from the stored map, then the page removes them from its
  // features. The selected feature, the collapsed nodes and the view stay: the box or the station of
  // `anchorId` stays at the same place on the screen.
  const startReview = ({ request, sendReview, reviewedIds, anchorId, onReviewError }: FeatureReviewStart): void => {
    if (state.kind !== 'ready' || state.commit === undefined) return;
    setReviewRequest(request);
    setReviewError(undefined);
    setAllReviewError(undefined);
    const reviewedMap = { commit: state.commit, entries: state.entries };
    sendReview(reviewedMap)
      .then(() => {
        // An update showed another map during the review: the ids of its nodes can be for other code.
        const isSameMap =
          shownMap.current?.commit === reviewedMap.commit &&
          isSameFileList(listMapEntries(shownMap.current), reviewedMap.entries);
        if (!isSameMap) return;
        setState((previous) =>
          previous.kind === 'ready'
            ? { ...previous, features: previous.features.map((item) => removeChangeMark(item, reviewedIds)) }
            : previous,
        );
        setSelected((previous) => previous && removeChangeMark(previous, reviewedIds));
        setOpenChangesId((previous) => (previous !== undefined && reviewedIds.has(previous) ? undefined : previous));
        setCollapse((previous) => ({ ...previous, anchor: anchorId ?? previous.anchor, fit: undefined }));
        setMetroView(({ expandedIds, anchor }) => ({ expandedIds, anchor: anchorId ?? anchor }));
      })
      .catch((error: unknown) => onReviewError(error instanceof Error ? error.message : String(error)))
      .finally(() => setReviewRequest(undefined));
  };

  // The «Mark as viewed» button of the panel. The server removes the marks of the features below
  // the reviewed feature too (qa of S25).
  const onFeatureReview = (feature: FeatureListItem): void => {
    if (state.kind !== 'ready') return;
    startReview({
      request: 'feature',
      sendReview: (reviewedMap) => requestFeatureReview({ ...reviewedMap, featureId: feature.id }),
      reviewedIds: new Set([feature.id, ...findFeaturesBelow(state.features, feature.id)]),
      anchorId: feature.id,
      onReviewError: (message) => setReviewError(`The mark stays: ${message}`),
    });
  };

  // The «Copy for the agent» button of the panel (S62d): the card of the selected feature, in the map that the page
  // shows. A map in memory has no commit: the panel has no button.
  const cardRequest =
    state.kind === 'ready' && state.commit !== undefined && selected
      ? { commit: state.commit, entries: state.entries, featureId: selected.id }
      : undefined;
  const onCopyCard = cardRequest && (() => requestFeatureCard(cardRequest));

  // The «Mark all as viewed» button of the header (S33): one click removes each mark «new» and «changed».
  // The page sends the features that it shows with a mark: a mark that it does not show yet stays
  // (qa of S34).
  const onAllFeaturesReview = (): void => {
    if (state.kind !== 'ready') return;
    const featureIds = state.features.filter((feature) => feature.change !== undefined).map((feature) => feature.id);
    if (featureIds.length === 0) return;
    startReview({
      request: 'all',
      sendReview: (reviewedMap) => requestAllFeaturesReview({ ...reviewedMap, featureIds }),
      reviewedIds: new Set(featureIds),
      anchorId: selected?.id,
      onReviewError: (message) => setAllReviewError(`The marks stay: ${message}`),
    });
  };

  // «Expand all» and «Collapse all» act on the boxes of «Classic» or on the branches of «Feature tree».
  const onExpandAll = (): void => {
    if (state.kind !== 'ready') return;
    if (theme !== 'classic') {
      const expandedIds = listFeatureGroups(state.features);
      setMetroView({ expandedIds, anchor: APP_CARD_ID });
    } else setCollapse({ collapsed: new Set(), anchor: state.root.id });
  };
  const onCollapseAll = (): void => {
    if (state.kind !== 'ready') return;
    const fit = { key: ++fitRequestCount.current };
    if (theme !== 'classic') setMetroView({ expandedIds: new Set(), fit });
    // The root can be out of the view. Show all of the short tree that stays.
    else setCollapse({ collapsed: findBranchesBelowRoot(classicRoot ?? state.root), fit });
  };
  // The features of a tool panel: a feature of the map of the page is a link that selects it.
  const pageFeatures = features ?? (state.kind === 'ready' ? state.features : []);
  const isFeatureOnPage = (featureId: string): boolean => pageFeatures.some((feature) => feature.id === featureId);
  const onPageFeatureSelect = (featureId: string): void =>
    onFeatureSelect(pageFeatures.find((feature) => feature.id === featureId));

  return (
    <div className="app">
      {/* The name of the repo first; the entry files, the branch and the commit on a small line. The
          header keeps its height when the counts of the marks come (S29a). */}
      <header className="app-header">
        <div className="app-title">
          <span className="app-title__name">{state.kind === 'ready' ? state.title.name : 'antatlas-visualizer'}</span>
          {state.kind === 'ready' && (
            // The warnings come first: a narrow title cuts the end of the line (qa of S36).
            <span className="app-title__details">
              {state.title.oldDescriptionNote && `${state.title.oldDescriptionNote} · `}
              {waitingSplitCount > 0 && (
                <span title="These features are large, and the namer did not split them. Run `antatlas-viz name` to split them now; the next commit runs the namer too.">
                  {`⚠ ${waitingSplitCount} ${waitingSplitCount === 1 ? 'feature waits' : 'features wait'} for a split · `}
                </span>
              )}
              {state.title.details}
            </span>
          )}
        </div>
        {state.kind === 'ready' && (
          <>
            <FeatureMarkButtons
              features={features ?? state.features}
              onMarkSelect={(mark) => setMarkRequest((previous) => ({ key: (previous?.key ?? 0) + 1, mark }))}
              onAllFeaturesReview={onAllFeaturesReview}
              reviewRequest={reviewRequest}
            />
            <div className="app-tools">
              <ThemeSwitch theme={theme} onThemeChange={onThemeChange} />
              <LiveChangesSwitch isOn={isLiveChangesOn} onLiveChangesToggle={onLiveChangesToggle} />
              <button type="button" className="page-button" onClick={onExpandAll}>
                Expand all
              </button>
              <button type="button" className="page-button" onClick={onCollapseAll}>
                Collapse all
              </button>
              <FeatureSearch
                features={features ?? state.features}
                selected={shownSelected}
                onSelect={onFeatureSelect}
                markRequest={markRequest}
              />
              {testCoverage && state.tests.length > 0 && <TestCoverageDialog coverage={testCoverage} />}
              {TOOL_PANELS.map(({ panel, label }) => (
                <button
                  key={panel}
                  ref={(button) => {
                    toolPanelButtons.current[panel] = button;
                  }}
                  type="button"
                  className="page-button"
                  aria-pressed={openToolPanel === panel}
                  onClick={() => {
                    setOpenToolPanel((previous) => (previous === panel ? undefined : panel));
                    setOpenChangesId(undefined);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        )}
      </header>
      {allReviewError !== undefined && (
        <p className="review-all-error" role="alert">
          {allReviewError}
        </p>
      )}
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
        {state.kind === 'ready' && <MapLegend theme={theme} isLiveChangesOn={isLiveChangesOn} />}
        {state.kind === 'ready' && <AgentSearchStatus search={searchLights.lastSearch} />}
        {state.kind === 'ready' && theme === 'classic' && shownLayout && (
          <MapView
            nodes={shownLayout.nodes}
            edges={shownLayout.edges}
            tooltipItems={tooltipItems}
            anchor={shownLayout.anchor}
            fit={shownLayout.fit}
            featureBranch={featureBranch}
            selectedId={selected?.id}
            searchLights={nodeSearchLights}
            onNodeToggle={(id) =>
              setCollapse((previous) => ({ collapsed: toggleId(previous.collapsed, id), anchor: id }))
            }
          />
        )}
        {state.kind === 'ready' && theme === 'feature-tree' && metroLayout && (
          <MetroMapView
            layout={metroLayout}
            features={features ?? state.features}
            repoName={state.title.name}
            expandedIds={metroView.expandedIds}
            selectedId={selected?.id}
            searchLights={featureSearchLights}
            anchor={metroView.anchor}
            fit={metroView.fit}
            tooltipItems={tooltipItems}
            unreachedItem={unreachedItem}
            onStationSelect={onFeatureClick}
            onUnreachedSelect={onUnreachedSelect}
          />
        )}
        {state.kind === 'ready' && selected && (
          <FeaturePanel
            feature={shownSelected ?? selected}
            hasTests={state.tests.length > 0}
            testCountByFile={testCountByFile}
            moduleReasons={moduleReasons}
            onReview={() => onFeatureReview(selected)}
            onChangesToggle={
              state.commit === undefined
                ? undefined
                : () => {
                    setOpenChangesId((previous) => (previous === selected.id ? undefined : selected.id));
                    setOpenToolPanel(undefined);
                  }
            }
            isChangesOpen={openChangesId === selected.id}
            onClose={() => onFeatureSelect(undefined)}
            onShowCode={theme === 'classic' ? undefined : () => onShowCode(selected)}
            onCopyCard={onCopyCard}
            isReviewing={reviewRequest !== undefined}
            reviewError={reviewError}
          />
        )}
        {state.kind === 'ready' &&
          selected &&
          state.commit !== undefined &&
          openChangesId === selected.id &&
          canShowChanges(shownSelected ?? selected) && (
            <FeatureChangesView
              feature={shownSelected ?? selected}
              shownMap={{ commit: state.commit, entries: state.entries }}
              marksKey={marksKey}
              findAffected={findAffected}
              onFeatureSelect={(featureId) => onFeatureSelect(features?.find((feature) => feature.id === featureId))}
              onClose={() => setOpenChangesId(undefined)}
            />
          )}
        {state.kind === 'ready' && openToolPanel === 'task-cards' && (
          <TaskCardsView
            isFeatureOnMap={isFeatureOnPage}
            onFeatureSelect={onPageFeatureSelect}
            onClose={() => closeToolPanel('task-cards')}
          />
        )}
        {state.kind === 'ready' && openToolPanel === 'agent-context' && (
          <AgentContextView
            isFeatureOnMap={isFeatureOnPage}
            onFeatureSelect={onPageFeatureSelect}
            onClose={() => closeToolPanel('agent-context')}
          />
        )}
        {state.kind === 'ready' && (
          <div hidden={openToolPanel !== 'meter'}>
            <MeterView isOpen={openToolPanel === 'meter'} onClose={() => closeToolPanel('meter')} />
          </div>
        )}
      </main>
    </div>
  );
}

/** A tool panel of the header. */
type ToolPanel = 'task-cards' | 'agent-context' | 'meter';

/** The buttons of the tool panels in the header, in their order. */
const TOOL_PANELS: { panel: ToolPanel; label: string }[] = [
  { panel: 'task-cards', label: 'Task cards' },
  { panel: 'agent-context', label: 'Agent context' },
  { panel: 'meter', label: 'Meter' },
];

/** The title of the header: the name of the repo, and a small line with the data of the map. */
interface MapTitle {
  name: string;
  /** The tool, the entry files, and the branch and the commit of a stored map. */
  details: string;
  /** The number of the old descriptions, when the map has one: the page shows it before `details`. */
  oldDescriptionNote?: string | undefined;
}

function formatMapTitle(map: CodeMap): MapTitle {
  const source = map.commit ? `${map.branch} ${map.commit.slice(0, 7)}` : 'not stored';
  const staleCount = map.features.filter((feature) => feature.isStale).length;
  return {
    name: map.repo,
    details: `antatlas-visualizer · ${listMapEntries(map).join(', ')} · ${source}`,
    oldDescriptionNote:
      staleCount > 0 ? `⚠ ${staleCount} old ${staleCount === 1 ? 'description' : 'descriptions'}` : undefined,
  };
}

/** The features of the map with their tests (S43a) and their modules in two lists (S47): `root` is the tree of the page. */
function listPageFeatures(map: CodeMap, root: TreeNode): FeatureListItem[] {
  const features = splitFeatureModules(map.root, map.unreached ?? [], listFeatures(root, map.features));
  return addFeatureTests(map.root, features, map.tests ?? []);
}

/** The nodes that the page opens for the marks of the map: `root` is the tree of the page (S24). */
function findOpenedNodes(map: CodeMap, root: TreeNode): Set<string> {
  return findChangedBranches(indexNodes(map.root), indexNodes(root), map.features).openedNodes;
}

/** A review that the page starts: what it sends, the features that it reviews, and where its problem shows. */
interface FeatureReviewStart {
  request: ReviewRequest;
  sendReview: (reviewedMap: ShownMap) => Promise<void>;
  reviewedIds: ReadonlySet<string>;
  anchorId: string | undefined;
  onReviewError: (message: string) => void;
}

/** The item without its mark `change` and its lists of files when it is a reviewed feature. */
function removeChangeMark(item: FeatureListItem, reviewedIds: ReadonlySet<string>): FeatureListItem {
  if (!reviewedIds.has(item.id)) return item;
  const {
    change: _reviewedChange,
    changedModules: _reviewedModules,
    newModules: _reviewedNewModules,
    changedSince: _reviewedChangedSince,
    changedFunctions: _reviewedChangedFunctions,
    ...reviewedItem
  } = item;
  return reviewedItem;
}
