import type { CodeMap, TreeNode } from '../../../code-map-contract/code-map-schema.ts';
import { indexNodes } from '../../../code-map-contract/find-feature-branch.ts';
import { findNodeFeatures } from '../../../code-map-contract/find-node-features.ts';

// The connections between the modules of the code (S74a), for the theme «Code connections». A module is a folder
// of files, for example `src/build-code-map`. A connection A → B: a function in module A calls a function in
// module B. The tree of the calls of the stored map gives the calls: the engine and the schema do not change.

/** A module, or a file of an opened module: the stations of «Code connections». */
export interface CodePart {
  /** The folder of a module (`.` for the files of the repo root), or the path of a file. */
  path: string;
  /** The files of the part, in the order of their paths. A file part has only its file. */
  files: string[];
  /** The ids of the features whose code steps are in the files, in the order of the features of the map. */
  featureIds: string[];
  /** A module outside the opened module: it calls a file of the opened module, or a file calls it (S74b). */
  isOutside?: true;
}

/** The calls from one part to another part. */
export interface PartConnection {
  from: string;
  to: string;
  callCount: number;
}

/** The parts and the connections between them, in the order of their paths. */
export interface CodeConnections {
  parts: CodePart[];
  connections: PartConnection[];
}

type ConnectedMap = Pick<CodeMap, 'root' | 'features' | 'unreached'>;

/**
 * The module of a file: its first two folders, for example `src/build-code-map` for
 * `src/build-code-map/read-call-graph/find-target.ts`, `bin` for `bin/antatlas-viz.ts`, and `.` for a file of the
 * repo root.
 */
export function findModuleFolder(file: string): string {
  return file.split('/').slice(0, -1).slice(0, 2).join('/') || '.';
}

/** The modules of the map and the calls between them. A call inside one module is not a connection. */
export function listModuleConnections(map: ConnectedMap): CodeConnections {
  return connectParts(map, findModuleFolder);
}

/** The files of one module and the calls between them: the user opens the module. A call inside one file is not a connection. */
export function listFileConnections(map: ConnectedMap, folder: string): CodeConnections {
  return connectParts(map, (file) => (findModuleFolder(file) === folder ? file : undefined));
}

/**
 * The files of one module, the calls between them, and the calls between them and the other modules (S74b): an
 * other module is an outside part. A call between two other modules is not in the result.
 */
export function listOpenedModuleConnections(map: ConnectedMap, folder: string): CodeConnections {
  const { parts, connections } = connectParts(map, (file) =>
    findModuleFolder(file) === folder ? file : `${OUTSIDE_PREFIX}${findModuleFolder(file)}`,
  );
  const isOutside = (path: string): boolean => path.startsWith(OUTSIDE_PREFIX);
  const shownConnections = connections
    .filter(({ from, to }) => !isOutside(from) || !isOutside(to))
    .map((connection) => ({
      ...connection,
      from: removeOutsidePrefix(connection.from),
      to: removeOutsidePrefix(connection.to),
    }));
  const shownPaths = new Set(shownConnections.flatMap(({ from, to }) => [from, to]));
  const shownParts = parts.flatMap((part): CodePart[] => {
    if (!isOutside(part.path)) return [part];
    const path = removeOutsidePrefix(part.path);
    return shownPaths.has(path) ? [{ ...part, path, isOutside: true }] : [];
  });
  return {
    parts: shownParts.sort((first, second) => comparePaths(first.path, second.path)),
    connections: shownConnections.sort(
      (first, second) => comparePaths(first.from, second.from) || comparePaths(first.to, second.to),
    ),
  };
}

/** The mark of an outside module while `connectParts` runs: a path of a file cannot start with a newline. */
const OUTSIDE_PREFIX = '\n';

function removeOutsidePrefix(path: string): string {
  return path.startsWith(OUTSIDE_PREFIX) ? path.slice(OUTSIDE_PREFIX.length) : path;
}

/**
 * Each call of the tree and of the unreached functions is one connection of its two parts. A `repeat` or a
 * `recursion` node has no calls below it: the call to it counts one time, and the calls of its `ref` do not count
 * again. The node `repo` makes no call. `findPart` gives `undefined` for a file that is in no part.
 */
function connectParts(
  { root, features, unreached = [] }: ConnectedMap,
  findPart: (file: string) => string | undefined,
): CodeConnections {
  const featureByNode = findNodeFeatures(indexNodes(root), features);
  const featureOrder = new Map(features.map(({ id }, position) => [id, position]));
  const filesByPart = new Map<string, Set<string>>();
  const featuresByPart = new Map<string, Set<string>>();
  const countByConnection = new Map<string, PartConnection>();

  const addNode = (node: TreeNode): string | undefined => {
    if (node.kind === 'repo') return undefined;
    const part = findPart(node.file);
    if (part === undefined) return undefined;
    addToSet(filesByPart, part, node.file);
    const featureId = featureByNode.get(node.id);
    if (featureId !== undefined) addToSet(featuresByPart, part, featureId);
    return part;
  };
  const visit = (node: TreeNode): void => {
    const callerPart = addNode(node);
    for (const child of node.children) {
      const calledPart = addNode(child);
      if (callerPart !== undefined && calledPart !== undefined && callerPart !== calledPart) {
        const key = `${callerPart}\n${calledPart}`;
        const connection = countByConnection.get(key) ?? { from: callerPart, to: calledPart, callCount: 0 };
        connection.callCount += 1;
        countByConnection.set(key, connection);
      }
      visit(child);
    }
  };
  visit(root);
  for (const file of unreached) file.nodes.forEach(visit);

  const parts = [...filesByPart]
    .map(([path, files]) => ({
      path,
      files: [...files].sort(),
      featureIds: [...(featuresByPart.get(path) ?? [])].sort(
        (first, second) => (featureOrder.get(first) ?? 0) - (featureOrder.get(second) ?? 0),
      ),
    }))
    .sort((first, second) => comparePaths(first.path, second.path));
  const connections = [...countByConnection.values()].sort(
    (first, second) => comparePaths(first.from, second.from) || comparePaths(first.to, second.to),
  );
  return { parts, connections };
}

function addToSet(setByKey: Map<string, Set<string>>, key: string, value: string): void {
  const values = setByKey.get(key) ?? new Set<string>();
  values.add(value);
  setByKey.set(key, values);
}

function comparePaths(first: string, second: string): number {
  return first < second ? -1 : first > second ? 1 : 0;
}
