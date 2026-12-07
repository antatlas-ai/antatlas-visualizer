import { type CodeMap, CodeMapSchema } from '../../src/code-map-contract/code-map-schema.ts';
import { collectTestFeatures, type FeatureTreeNode } from './feature-tree.ts';

// A small map for the adjacent features of a task (S68g). «Show the board» is below «Show the page». «Show the page»
// (its parent) calls `showBoard` one time, «Show the sidebar» calls it from 2 functions, «Command line» calls it one
// time. `showBoard` calls `loadMap` of «Read the map». «Command line» calls `loadMap` too.

export const ADJACENT_MAP_COMMIT = '0123456789abcdef0123456789abcdef01234567';

/** The changes of the map. */
export interface AdjacentMapOptions {
  /** The number of other features that each call `showBoard` one time. */
  callerCount?: number;
  /** The start of the description of each other caller: a long text makes long lines. */
  descriptionText?: string;
  /** More functions in «Show the board», «Show the page» and «Show the sidebar»: their cards have more lines. */
  ownFunctionCount?: number;
}

function node(
  id: string,
  name: string,
  file: string,
  line: number,
  extra: Partial<FeatureTreeNode> = {},
): FeatureTreeNode {
  return { id, name, kind: 'function', file, line, endLine: line + 5, children: [], ...extra };
}

/** A `repeat` node: a call of a function that the node `ref` expands. */
function repeat(id: string, ref: string, name: string, file: string, line: number): FeatureTreeNode {
  return node(id, name, file, line, { mark: 'repeat', ref });
}

const callShowBoard = (id: string) => repeat(id, 'board', 'showBoard', 'src/page/show-board.ts', 1);
const callLoadMap = (id: string) => repeat(id, 'read', 'loadMap', 'src/map/load-map.ts', 1);

function makeRoot({
  callerCount = 0,
  descriptionText = 'Calls the board',
  ownFunctionCount = 0,
}: AdjacentMapOptions): FeatureTreeNode {
  const addFunctions = (prefix: string, file: string) =>
    Array.from({ length: ownFunctionCount }, (_, index) =>
      node(`${prefix}-${index}`, `${prefix}LongFunctionName${index}`, file, 100 + index * 10),
    );
  const otherCallers = Array.from({ length: callerCount }, (_, index) =>
    node(`other-${index}`, `runOther${index}`, `src/other/run-other-${index}.ts`, 1, {
      feature: { name: `Other caller ${index}`, source: 'file', description: `${descriptionText} ${index}.` },
      children: [callShowBoard(`other-${index}-board`)],
    }),
  );
  return node('main', 'src/main.ts', 'src/main.ts', 1, {
    kind: 'file',
    children: [
      node('cli', 'runCli', 'src/cli/run-cli.ts', 1, {
        feature: { name: 'Command line', source: 'file', description: 'Reads the options. Then it starts a command.' },
        children: [callShowBoard('cli-board'), callLoadMap('cli-load')],
      }),
      node('page', 'App', 'src/page/App.tsx', 1, {
        feature: { name: 'Show the page', source: 'file', description: 'Shows the page of the map! It has two parts.' },
        children: [
          node('board', 'showBoard', 'src/page/show-board.ts', 1, {
            feature: { name: 'Show the board', source: 'file', description: 'Shows the board.' },
            children: [
              node('draw', 'drawNode', 'src/page/draw-node.ts', 1),
              callLoadMap('board-load'),
              ...addFunctions('board', 'src/page/show-board.ts'),
            ],
          }),
          node('sidebar', 'showSidebar', 'src/page/show-sidebar.ts', 1, {
            feature: { name: 'Show the sidebar', source: 'file' },
            children: [
              callShowBoard('sidebar-board'),
              node('list', 'renderList', 'src/page/show-sidebar.ts', 20, { children: [callShowBoard('list-board')] }),
              ...addFunctions('sidebar', 'src/page/show-sidebar.ts'),
            ],
          }),
          ...addFunctions('page', 'src/page/App.tsx'),
        ],
      }),
      node('read', 'loadMap', 'src/map/load-map.ts', 1, {
        feature: { name: 'Read the map', source: 'file', description: 'Reads the map file.' },
        children: [node('parse', 'parseMap', 'src/map/parse-map.ts', 1)],
      }),
      ...otherCallers,
    ],
  });
}

/** The map of the adjacent feature tests, at the commit `ADJACENT_MAP_COMMIT` of `main`. */
export function makeAdjacentMap(options: AdjacentMapOptions = {}): CodeMap & { commit: string } {
  const root = makeRoot(options);
  return {
    ...CodeMapSchema.parse({
      repo: 'sample',
      language: 'typescript',
      entry: 'src/main.ts',
      root,
      features: collectTestFeatures(root),
    }),
    commit: ADJACENT_MAP_COMMIT,
    branch: 'main',
  };
}
