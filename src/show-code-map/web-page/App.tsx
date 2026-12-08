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
  UNREACHED_ID,
} from './map-view/add-unreached-branch.ts';
import { ConnectionMapView } from './map-view/ConnectionMapView.tsx';
import { toggleId } from './map-view/collapse-branches.ts';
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
import { findStationRoles } from './map-view/layout-connection-map.ts';
import {
  APP_CARD_ID,
  CODE_WORDS,
  FEATURE_WORDS,
  findFirstOpenStations,
  layoutMetroMap,
  listFeatureStations,
} from './map-view/layout-metro-map.ts';
import {
  findFirstOpenCodeStations,
  findStationsAbove,
  indexStations,
  listBranchStations,
  listCodeStations,
  listMarkedCodeIds,
  listPageNodes,
} from './map-view/list-code-stations.ts';
import { type FeatureListItem, listFeatures, type TooltipItem } from './map-view/list-features.ts';
import {
  findModuleFolder,
  listModuleConnections,
  listOpenedModuleConnections,
} from './map-view/list-module-connections.ts';
import { MapLegend } from './map-view/MapLegend.tsx';
import { MapUpdateBar } from './map-view/MapUpdateBar.tsx';
import { MeterView } from './map-view/MeterView.tsx';
import { MetroMapView } from './map-view/MetroMapView.tsx';
import { findSharedCodePaths } from './map-view/mark-feature-branch.ts';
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
import { TestCoverageDialog } from './map-view/TestCoverageDialog.tsx';
import { ThemeSwitch } from './map-view/ThemeSwitch.tsx';
import { useAgentSearches } from './map-view/use-agent-searches.ts';
import type { FitRequest } from './map-view/use-feature-view.ts';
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
 * The open lines and branches of a metro map («Feature tree», or «Code calls» since S71b), and what its view does
 * after the next layout: keep the anchor station at the same place on the screen, or move to the station of a fit
 * request.
 */
interface MetroViewState {
  expandedIds: ReadonlySet<string>;
  anchor?: string | undefined;
  fit?: FitRequest | undefined;
}

export function App() {
  const [state, setState] = useState<PageState>({ kind: 'loading' });
  const [theme, setTheme] = useState<MapTheme>(() => readThemeChoice(findBrowserStorage()));
  // The switch «Live changes» (S30): the features with uncommitted files pulse in amber.
  const [isLiveChangesOn, setIsLiveChangesOn] = useState(() => readLiveChangesChoice(findBrowserStorage()));
  // The open lines and branches of «Feature tree»: the metro map (S37a, S55).
  const [metroView, setMetroView] = useState<MetroViewState>({ expandedIds: new Set() });
  // The open lines and branches of «Code calls»: the metro map of the code (S71b).
  const [codeView, setCodeView] = useState<MetroViewState>({ expandedIds: new Set() });
  // The module whose files «Code connections» shows (S74b). Absent: it shows the modules.
  const [openedModule, setOpenedModule] = useState<string | undefined>();
  const [selected, setSelected] = useState<FeatureListItem | undefined>();
  // The changed feature whose panel «Changes» the user opened with «Show the changes» (S54). Each new selection of a
  // feature, a review of the feature and a map without its mark `changed` close it.
  const [openChangesId, setOpenChangesId] = useState<string | undefined>();
  // The tool panel of the header that is open: «Agent context» or «Meter». It opens in the place
  // of the panel «Changes»: only one of these panels is open. «Meter» stays mounted when it is closed, so its runs stay.
  const [openToolPanel, setOpenToolPanel] = useState<ToolPanel | undefined>();
  // The header buttons of the tool panels: «Close» and Escape move the focus back to the button of the panel.
  const toolPanelButtons = useRef<Partial<Record<ToolPanel, HTMLButtonElement | null>>>({});
  const closeToolPanel = useCallback((panel: ToolPanel): void => {
    setOpenToolPanel((previous) => (previous === panel ? undefined : previous));
    toolPanelButtons.current[panel]?.focus();
  }, []);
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
  // «Feature tree» opens each line, and the branches above a mark (S37a). «Code calls» opens each line, and the
  // branches above the new and the changed code (S71b): its tree is too large to open all of it.
  const showMap = useCallback(async (map: CodeMap) => {
    // One box for each feature: the parts of a feature are below its box.
    const root = nestFeatureParts(map.root, map.features);
    const features = listPageFeatures(map, root);
    const unreached = map.unreached ?? [];
    setSelected(undefined);
    setReviewError(undefined);
    setOpenedModule(undefined);
    setMetroView({ expandedIds: findFirstOpenStations(features) });
    const { stations } = listCodeStations(root);
    const markedIds = findMarkedCodeIds(map, root, map.features);
    setCodeView({ expandedIds: findFirstOpenCodeStations(stations, indexStations(stations), markedIds) });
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
      // migrations. The card «Not reached» counts them again.
      const unreached = map.unreached ?? [];
      // The branches above the code of each new mark open, also a branch that the user closed after an earlier
      // mark. The user closed the other branches: they stay closed.
      const newlyMarkedFeatures = findNewlyMarkedFeatures(previousMap?.features ?? [], map.features);
      if (newlyMarkedFeatures.length > 0) {
        const { stations } = listCodeStations(root);
        const markedIds = findMarkedCodeIds(map, root, newlyMarkedFeatures);
        const openedIds = findStationsAbove(indexStations(stations), markedIds);
        setCodeView((view) => ({ expandedIds: new Set([...view.expandedIds, ...openedIds]) }));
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
  const mapIndex = useMemo(() => (mapRoot ? indexNodes(mapRoot) : undefined), [mapRoot]);
  const mapFiles = useMemo(
    () =>
      mapIndex && unreached
        ? new Set([...mapIndex.nodeById.values(), ...unreached].map(({ file }) => file))
        : new Set<string>(),
    [mapIndex, unreached],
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
  // edited features in «Feature tree» and in «Code calls» (S24, qa of S37, S71b).
  const rootWithOpenEdits = useRef<TreeNode | undefined>(undefined);
  useEffect(() => {
    if (!root || !features || changedFiles === undefined || rootWithOpenEdits.current === root) return;
    rootWithOpenEdits.current = root;
    const isEdited = (feature: FeatureListItem): boolean => feature.editedFiles !== undefined;
    const groupsAbove = findGroupsAbove(features, isEdited);
    if (groupsAbove.size > 0) {
      setMetroView((view) => ({ ...view, expandedIds: new Set([...view.expandedIds, ...groupsAbove]) }));
    }
    const { stations } = listCodeStations(root);
    const editedIds = features.filter(isEdited).map(({ id }) => id);
    const codeAbove = findStationsAbove(indexStations(stations), editedIds);
    if (codeAbove.size > 0) {
      setCodeView((view) => ({ ...view, expandedIds: new Set([...view.expandedIds, ...codeAbove]) }));
    }
  }, [root, features, changedFiles]);
  const shownSelected = selected && (features?.find((feature) => feature.id === selected.id) ?? selected);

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
  // The tree of «Code calls»: with the branch of the functions that no code reaches (S40c).
  const isUnreachedEdited = outsideEdits.unreachedFiles.length > 0;
  const classicRoot = useMemo(
    () => root && unreached && addUnreachedBranch(root, unreached, isUnreachedEdited),
    [root, unreached, isUnreachedEdited],
  );
  // The test files that call a function: the stations of «Code calls» count them (S43a, S71b).
  const testNames = useMemo(() => findTestNames(tests ?? []), [tests]);
  const classicNodes = useMemo(() => (classicRoot ? listPageNodes(classicRoot) : []), [classicRoot]);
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
  // a class to the stations: the page does not compute the layout again for each search.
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

  // The stations of «Code calls» with the marks of the code (S71b): new and changed code, the edits and the old
  // descriptions of the features, and the number of the test files of each function.
  const featureById = useMemo(() => new Map((features ?? []).map((feature) => [feature.id, feature])), [features]);
  const codeStations = useMemo(
    () =>
      classicRoot &&
      listCodeStations(classicRoot, outsideEdits.unreachedFiles, { changedCode, featureById, testNames }),
    [classicRoot, outsideEdits, changedCode, featureById, testNames],
  );
  const codeStationIndex = useMemo(() => codeStations && indexStations(codeStations.stations), [codeStations]);
  // The tooltip of a station of «Code calls»: the station of a feature shows the feature. Another function shows its
  // file and its line, below the path of the feature that runs it. Each station names the test files of its
  // function (S73).
  const codeTooltipItems = useMemo((): readonly TooltipItem[] => {
    if (!codeStationIndex) return tooltipItems;
    const featureItems = tooltipItems.map((item): TooltipItem => {
      const stationTestNames = codeStationIndex.stationById.get(item.id)?.item.testNames;
      return stationTestNames ? { ...item, testNames: stationTestNames } : item;
    });
    const functionItems = [...codeStationIndex.stationById.values()]
      .filter(({ id }) => !featureById.has(id))
      .map(({ id, item }): TooltipItem => {
        const ownerId = featureByNode?.get(id);
        const featurePath = (ownerId === undefined ? undefined : featureById.get(ownerId)?.namePath) ?? [];
        return { ...item, id, namePath: [...featurePath, item.name] };
      });
    return [...featureItems, ...functionItems];
  }, [codeStationIndex, tooltipItems, featureById, featureByNode]);
  // The branch of the selected feature in «Code calls» (S72): its own functions and the code that it also uses get
  // their marks. «Feature tree» does not use it.
  const findCodeBranch = useCallback(
    (feature: FeatureListItem) =>
      mapIndex && nestedIndex ? findNestedFeatureBranch(mapIndex, nestedIndex, feature) : undefined,
    [mapIndex, nestedIndex],
  );
  const selectedCodeBranch = useMemo(
    () => (theme === 'classic' && shownSelected ? findCodeBranch(shownSelected) : undefined),
    [theme, shownSelected, findCodeBranch],
  );
  // The stations to open so that the code that a feature also uses shows: the paths to it (S72).
  const findSharedCodeOpenings = (featureId: string): Set<string> => {
    const feature = featureById.get(featureId);
    const branch = feature && findCodeBranch(feature);
    return branch && codeStationIndex ? findSharedCodePaths(codeStationIndex, branch.sharedNodes) : new Set();
  };
  // The layout of «Code calls» is the metro map of the code (S71b): the entry is the hub.
  const codeLayout = useMemo(() => {
    if (theme !== 'classic' || !codeStations) return undefined;
    const { stations, hubName, unreachedItem: codeUnreachedItem, hubId } = codeStations;
    return layoutMetroMap(stations, hubName, codeView.expandedIds, measureTextWidth, codeUnreachedItem, hubId);
  }, [theme, codeStations, codeView.expandedIds]);

  // The layout of «Feature tree» comes from the features of the map: it needs no layout of the code (S37a).
  const featureStations = useMemo(() => features && listFeatureStations(features), [features]);
  const metroLayout = useMemo(() => {
    if (theme !== 'feature-tree' || !featureStations || repoName === undefined) return undefined;
    return layoutMetroMap(featureStations, repoName, metroView.expandedIds, measureTextWidth, unreachedItem);
  }, [theme, featureStations, repoName, metroView.expandedIds, unreachedItem]);

  // «Code connections» (S74b): the modules and the calls between them, or the files of the opened module. The module
  // of each entry file starts the map.
  const connectedMap = useMemo(() => {
    if (theme !== 'code-connections' || !mapRoot || !mapFeatures) return undefined;
    return { root: mapRoot, features: mapFeatures, unreached: [...(unreached ?? [])] };
  }, [theme, mapRoot, mapFeatures, unreached]);
  const moduleConnections = useMemo(() => connectedMap && listModuleConnections(connectedMap), [connectedMap]);
  const codeConnections = useMemo(() => {
    if (!connectedMap || openedModule === undefined) return moduleConnections;
    return listOpenedModuleConnections(connectedMap, openedModule);
  }, [connectedMap, moduleConnections, openedModule]);
  const entries = state.kind === 'ready' ? state.entries : undefined;
  // The band «Entry» (S74c): the entry files, and their modules.
  const connectionStartPaths = useMemo(() => [...(entries ?? []), ...(entries ?? []).map(findModuleFolder)], [entries]);
  // The roles of the modules: the outside modules of an opened module keep them.
  const moduleRoles = useMemo(
    () => moduleConnections && findStationRoles(moduleConnections, connectionStartPaths),
    [moduleConnections, connectionStartPaths],
  );
  const featureNames = useMemo(
    () => new Map((features ?? []).map((feature) => [feature.id, feature.name] as const)),
    [features],
  );
  // The stations that hold code of the selected feature or of the features below it.
  const connectionMarks = useMemo(() => {
    if (!codeConnections || !selected || !features) return new Set<string>();
    const featureIds = new Set([selected.id, ...findFeaturesBelow(features, selected.id)]);
    const marked = codeConnections.parts.filter((part) => part.featureIds.some((id) => featureIds.has(id)));
    return new Set(marked.map(({ path }) => path));
  }, [codeConnections, selected, features]);

  // The themes are metro maps (S71b): `data-theme` on `<html>` gives them the colors of the metro map.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // «Feature tree» opens the branches above a feature and moves the view to it.
  const revealInMetroMap = (feature: FeatureListItem): void => {
    if (!features) return;
    const ancestorIds = findAncestorIds(features, feature.id);
    const fit = { key: ++fitRequestCount.current, nodes: [feature.id] };
    setMetroView((previous) => ({ expandedIds: new Set([...previous.expandedIds, ...ancestorIds]), fit }));
  };

  // «Code calls» opens the branches above a station and the branch of the station, and moves the view to it (S71b).
  // With `isFocusMoved`, the station gets the keyboard focus: «Show the code», and a click on a `ref`. The id of the
  // entry is the hub. With `isFeatureSelected`, the station is of the selected feature: the paths to the code that the
  // feature also uses open too (S72).
  const revealInCodeMap = (stationId: string, isFocusMoved = false, isFeatureSelected = true): void => {
    if (!codeStationIndex) return;
    const openedIds = [
      ...findStationsAbove(codeStationIndex, [stationId]),
      stationId,
      ...(isFeatureSelected ? findSharedCodeOpenings(stationId) : []),
    ];
    const fit = { key: ++fitRequestCount.current, nodes: [stationId], focusId: isFocusMoved ? stationId : undefined };
    setCodeView((previous) => ({ expandedIds: new Set([...previous.expandedIds, ...openedIds]), fit }));
  };

  // A feature from the search: «Code calls» opens the path to its station, «Feature tree» opens the branches above
  // it. Then the view moves to the feature, also when the user selects the same feature again.
  const onFeatureSelect = (feature: FeatureListItem | undefined): void => {
    setSelected(feature);
    setReviewError(undefined);
    // A new or changed feature opens the panel «Changes» at once: the user sees the code without a click (fix). An
    // open tool panel stays open: a link in it selects the feature, and the panel «Changes» waits for its button.
    setOpenChangesId(feature && openToolPanel === undefined && canShowChanges(feature) ? feature.id : undefined);
    if (!feature) return;
    if (theme === 'classic') revealInCodeMap(feature.id);
    else if (theme === 'feature-tree') revealInMetroMap(feature);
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

  // A click on a station of «Code calls» (S71b): a `repeat` or a `recursion` moves the view to the station of its
  // `ref`. Another station opens or closes its branch, and stays at its place on the screen. The station of a
  // feature also selects the feature, as in «Feature tree». A new selection opens the branch of the feature and the
  // paths to the code that the feature also uses (S72).
  const onCodeStationClick = (stationId: string): void => {
    const station = codeStationIndex?.stationById.get(stationId);
    if (!station) return;
    if (station.ref !== undefined) {
      revealInCodeMap(station.ref, true, false);
      return;
    }
    const feature = featureById.get(stationId);
    const isNewSelection = feature !== undefined && feature.id !== selected?.id;
    const sharedOpenings = isNewSelection ? findSharedCodeOpenings(stationId) : new Set<string>();
    sharedOpenings.delete(stationId);
    if (feature) {
      setSelected(feature);
      setReviewError(undefined);
      setOpenChangesId(openToolPanel === undefined && canShowChanges(feature) ? feature.id : undefined);
    }
    // The first click on the station of a feature opens its branch, also when the branch is open: the marks of the
    // branch stay visible (qa of S72). A next click opens or closes the branch.
    setCodeView(({ expandedIds }) => {
      const toggledIds =
        station.children.length === 0
          ? expandedIds
          : isNewSelection
            ? new Set([...expandedIds, stationId])
            : toggleId(expandedIds, stationId);
      return { expandedIds: new Set([...toggledIds, ...sharedOpenings]), anchor: stationId };
    });
  };

  // A new theme shows the selected feature. An old fit request does not move the new view (qa of S29b).
  const onThemeChange = (nextTheme: MapTheme): void => {
    setTheme(nextTheme);
    storeThemeChoice(findBrowserStorage(), nextTheme);
    if (nextTheme === 'classic') {
      setCodeView(({ expandedIds }) => ({ expandedIds }));
      if (selected) revealInCodeMap(selected.id);
    } else if (nextTheme === 'feature-tree') {
      setMetroView(({ expandedIds }) => ({ expandedIds }));
      if (selected) revealInMetroMap(selected);
    }
  };

  const onLiveChangesToggle = (isOn: boolean): void => {
    setIsLiveChangesOn(isOn);
    storeLiveChangesChoice(findBrowserStorage(), isOn);
  };

  // «Show the code» of the panel: «Code calls» opens the path to the station of the same feature and its branch, and
  // the station gets the keyboard focus: the button of the panel is not in «Code calls».
  const onShowCode = (feature: FeatureListItem): void => {
    setTheme('classic');
    storeThemeChoice(findBrowserStorage(), 'classic');
    revealInCodeMap(feature.id, true);
  };

  // A click on the card «Not reached» of «Feature tree»: «Code calls» moves the view to its own card, without a
  // selected feature (S40c, S71b). The metro map of the code has no stations for these functions.
  const onUnreachedSelect = (): void => {
    setSelected(undefined);
    setReviewError(undefined);
    setTheme('classic');
    storeThemeChoice(findBrowserStorage(), 'classic');
    const fit = { key: ++fitRequestCount.current, nodes: [UNREACHED_ID], focusId: UNREACHED_ID };
    setCodeView(({ expandedIds }) => ({ expandedIds, fit }));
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
        setCodeView(({ expandedIds, anchor }) => ({ expandedIds, anchor: anchorId ?? anchor }));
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

  // «Expand all» and «Collapse all» act on the branches of the theme: the hub stays at its place, or the view shows
  // the lines from the hub.
  // «Code connections» has no branches: the page does not show the two buttons there.
  const onExpandAll = (): void => {
    if (state.kind !== 'ready') return;
    if (theme === 'feature-tree') {
      const expandedIds = listFeatureGroups(state.features);
      setMetroView({ expandedIds, anchor: APP_CARD_ID });
    } else if (codeStations && codeStationIndex) {
      setCodeView({ expandedIds: listBranchStations(codeStationIndex), anchor: codeStations.hubId });
    }
  };
  const onCollapseAll = (): void => {
    if (state.kind !== 'ready') return;
    const fit = { key: ++fitRequestCount.current };
    if (theme === 'feature-tree') setMetroView({ expandedIds: new Set(), fit });
    else setCodeView({ expandedIds: new Set(), fit });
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
              {/* «Code connections» has no branches: the page does not show the two buttons there (fix). */}
              {theme !== 'code-connections' && (
                <>
                  <button type="button" className="page-button" onClick={onExpandAll}>
                    Expand all
                  </button>
                  <button type="button" className="page-button" onClick={onCollapseAll}>
                    Collapse all
                  </button>
                </>
              )}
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
      <main className="app-body">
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
        {state.kind === 'ready' && theme === 'classic' && codeLayout && codeStations && (
          <MetroMapView
            key="code-calls"
            layout={codeLayout}
            stations={codeStations.stations}
            hubName={codeStations.hubName}
            words={CODE_WORDS}
            expandedIds={codeView.expandedIds}
            selectedId={selected?.id}
            branch={selectedCodeBranch}
            searchLights={nodeSearchLights}
            anchor={codeView.anchor}
            fit={codeView.fit}
            tooltipItems={codeTooltipItems}
            unreachedItem={codeStations.unreachedItem}
            onStationSelect={onCodeStationClick}
          />
        )}
        {state.kind === 'ready' && theme === 'feature-tree' && metroLayout && featureStations && (
          <MetroMapView
            key="feature-tree"
            layout={metroLayout}
            stations={featureStations}
            hubName={state.title.name}
            words={FEATURE_WORDS}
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
        {state.kind === 'ready' && theme === 'code-connections' && codeConnections && (
          <ConnectionMapView
            connections={codeConnections}
            startPaths={connectionStartPaths}
            moduleRoles={moduleRoles}
            openedModule={openedModule}
            markedPaths={connectionMarks}
            featureNames={featureNames}
            onModuleOpen={setOpenedModule}
            onModulesShow={() => setOpenedModule(undefined)}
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
              // A new feature starts a new panel: it never shows the diff of the last feature (qa of S70).
              key={selected.id}
              feature={shownSelected ?? selected}
              shownMap={{ commit: state.commit, entries: state.entries }}
              marksKey={marksKey}
              findAffected={findAffected}
              onFeatureSelect={(featureId) => onFeatureSelect(features?.find((feature) => feature.id === featureId))}
              onClose={() => setOpenChangesId(undefined)}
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
type ToolPanel = 'agent-context' | 'meter';

/** The buttons of the tool panels in the header, in their order. */
const TOOL_PANELS: { panel: ToolPanel; label: string }[] = [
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

/** The nodes of the new and the changed code of these features (S24, S71b): `root` is the tree of the page. */
function findMarkedCodeIds(
  map: CodeMap,
  root: TreeNode,
  markedFeatures: Parameters<typeof findChangedBranches>[2],
): string[] {
  return listMarkedCodeIds(findChangedBranches(indexNodes(map.root), indexNodes(root), markedFeatures));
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
