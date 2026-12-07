import {
  countFunctions,
  createUnreachedItem,
  type PageNode,
  UNREACHED_ID,
  type UnreachedItem,
} from './add-unreached-branch.ts';
import type { MetroStationNode } from './layout-metro-map.ts';

// The tree of the code calls as the stations of a metro map (S71a): the theme «Code calls» uses the layout
// of «Feature tree». The entry is the hub. A top function with calls is a line, and a function with calls
// in a line is an interchange. A `repeat` or a `recursion` has no calls: it is an end station with its `ref`.

/** The input of the metro layout for the code: the name of the hub, its stations and the card «Not reached». */
export interface CodeStations {
  hubName: string;
  stations: MetroStationNode[];
  /** Absent: no code is out of reach, and no file of it changed. */
  unreachedItem: UnreachedItem | undefined;
}

/**
 * The stations of the tree of the page. The branch «Not reached» (S40c) is not a line: its functions go
 * into the card below the hub. `unreachedEditedFiles` are the changed files that are in no feature.
 */
export function listCodeStations(root: PageNode, unreachedEditedFiles: readonly string[] = []): CodeStations {
  const unreachedBranch = root.children.find(({ id }) => id === UNREACHED_ID);
  const calls = root.children.filter(({ id }) => id !== UNREACHED_ID);
  return {
    hubName: root.name,
    stations: calls.map(createCodeStation),
    unreachedItem: createUnreachedItem(unreachedBranch ? countFunctions(unreachedBranch) : 0, unreachedEditedFiles),
  };
}

function createCodeStation({ id, name, ref, children }: PageNode): MetroStationNode {
  return { id, item: { name }, children: children.map(createCodeStation), ...(ref !== undefined && { ref }) };
}
