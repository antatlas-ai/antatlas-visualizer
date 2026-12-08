import {
  countFunctions,
  createUnreachedItem,
  type PageNode,
  UNREACHED_ID,
  type UnreachedItem,
} from './add-unreached-branch.ts';
import type { ChangedBranches } from './find-changed-branches.ts';
import type { MetroStationNode, StationItem } from './layout-metro-map.ts';
import type { MarkedItem } from './list-features.ts';

// The tree of the code calls as the stations of a metro map (S71a): the theme «Code calls» uses the layout
// of «Feature tree». The entry is the hub. A top function with calls is a line, and a function with calls
// in a line is an interchange. A `repeat` or a `recursion` has no calls: it is an end station with its `ref`.

/** The input of the metro layout for the code: the hub, its stations and the card «Not reached». */
export interface CodeStations {
  /** The id of the entry node: a `ref` to the entry finds the hub (qa of S71a). */
  hubId: string;
  hubName: string;
  stations: MetroStationNode[];
  /** Absent: no code is out of reach, and no file of it changed. */
  unreachedItem: UnreachedItem | undefined;
}

/**
 * The marks of the code on its stations (S71b). New code is green and changed code is blue (`changedCode`). The
 * station of a feature has the marks of the feature: `✎ edited` and an old description. `testNames` are the test
 * files that call each function.
 */
export interface CodeMarks {
  changedCode?: Pick<ChangedBranches, 'newNodes' | 'changedNodes'> | undefined;
  featureById?: ReadonlyMap<string, Pick<MarkedItem, 'editedFiles' | 'isStale'>> | undefined;
  testNames?: ReadonlyMap<string, readonly string[]> | undefined;
}

/** The sign of the station of a feature in «Code calls». */
export const FEATURE_SIGN = '◆';

/**
 * The stations of the tree of the page. The branch «Not reached» (S40c) is not a line: its functions go
 * into the card below the hub. `unreachedEditedFiles` are the changed files that are in no feature.
 */
export function listCodeStations(
  root: PageNode,
  unreachedEditedFiles: readonly string[] = [],
  marks: CodeMarks = {},
): CodeStations {
  const unreachedBranch = root.children.find(({ id }) => id === UNREACHED_ID);
  const calls = root.children.filter(({ id }) => id !== UNREACHED_ID);
  const createCodeStation = (node: PageNode): MetroStationNode => ({
    id: node.id,
    item: createCodeItem(node, marks),
    children: node.children.map(createCodeStation),
    ...(node.ref !== undefined && { ref: node.ref }),
  });
  return {
    hubId: root.id,
    hubName: root.name,
    stations: calls.map(createCodeStation),
    unreachedItem: createUnreachedItem(unreachedBranch ? countFunctions(unreachedBranch) : 0, unreachedEditedFiles),
  };
}

/**
 * The name and the marks of the station of a node. The station of a feature starts with `◆`. A `repeat` or a
 * `recursion` tells its mark after the name, as the boxes before S71b did. The description is the file and the line.
 * The station keeps the names of its test files, not only their count (S73).
 */
function createCodeItem(node: PageNode, { changedCode, featureById, testNames }: CodeMarks): StationItem {
  const feature = featureById?.get(node.id);
  const name = `${feature ? `${FEATURE_SIGN} ` : ''}${node.name}${node.mark ? ` · ${node.mark}` : ''}`;
  const change = changedCode?.changedNodes.has(node.id)
    ? 'changed'
    : changedCode?.newNodes.has(node.id)
      ? 'new'
      : undefined;
  const nodeTestNames = testNames?.get(node.id) ?? [];
  return {
    name,
    description: node.kind === 'file' ? node.file : `${node.file}:${node.line}`,
    ...(change && { change }),
    ...(feature?.editedFiles && { editedFiles: feature.editedFiles }),
    ...(feature?.isStale && { isStale: true }),
    ...(nodeTestNames.length > 0 && { testCount: nodeTestNames.length, testNames: nodeTestNames }),
  };
}

/** Each station by its id, and the id of the station above it. A top station has no parent: the hub is above it. */
export interface StationIndex {
  stationById: ReadonlyMap<string, MetroStationNode>;
  parentById: ReadonlyMap<string, string>;
}

export function indexStations(stations: readonly MetroStationNode[]): StationIndex {
  const stationById = new Map<string, MetroStationNode>();
  const parentById = new Map<string, string>();
  const visit = (station: MetroStationNode): void => {
    stationById.set(station.id, station);
    for (const child of station.children) {
      parentById.set(child.id, station.id);
      visit(child);
    }
  };
  stations.forEach(visit);
  return { stationById, parentById };
}

/** The stations above each of the ids: their branches open, and the stations of the ids are visible. */
export function findStationsAbove({ parentById }: StationIndex, ids: Iterable<string>): Set<string> {
  const above = new Set<string>();
  for (const id of ids) {
    for (let parent = parentById.get(id); parent !== undefined && !above.has(parent); parent = parentById.get(parent)) {
      above.add(parent);
    }
  }
  return above;
}

/**
 * The open stations of «Code calls» when a map opens (S71b): each line, and the branches above the new, changed
 * and edited code. The tree is large (637 interchanges on this repo): the other branches stay closed.
 */
export function findFirstOpenCodeStations(
  stations: readonly MetroStationNode[],
  index: StationIndex,
  markedIds: Iterable<string>,
): Set<string> {
  const lineIds = stations.filter(({ children }) => children.length > 0).map(({ id }) => id);
  return new Set([...lineIds, ...findStationsAbove(index, markedIds)]);
}

/** «Expand all»: each station with calls. */
export function listBranchStations({ stationById }: StationIndex): Set<string> {
  return new Set([...stationById.values()].filter(({ children }) => children.length > 0).map(({ id }) => id));
}

/** The ids of the code with a mark of a change, and of the stations of the edited features. */
export function listMarkedCodeIds(
  changedCode: Pick<ChangedBranches, 'newNodes' | 'changedNodes'> | undefined,
  editedFeatureIds: Iterable<string> = [],
): string[] {
  return [...(changedCode?.newNodes ?? []), ...(changedCode?.changedNodes ?? []), ...editedFeatureIds];
}

/** The nodes of the tree of the page: the search lights of the agents find the stations of their files. */
export function listPageNodes(root: PageNode): PageNode[] {
  return [root, ...root.children.flatMap(listPageNodes)];
}
