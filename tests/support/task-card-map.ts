import { vi } from 'vitest';
import { type CodeMap, CodeMapSchema } from '../../src/code-map-contract/code-map-schema.ts';
import type { FeatureCardReaders } from '../../src/make-feature-card/index.ts';
import { collectTestFeatures, type FeatureTreeNode } from './feature-tree.ts';

// A small map for the card of a task (S68b). The entry `src/main.ts` calls `checkMapFile` (in no feature, in the file
// of «Build the map»), `runCli` («Command line»), `buildMap` («Build the map») and `App` («Show the page»).
// `buildMap` calls `readGraph`, `run` (a plain word) and `TreeWalker.walkTree` (a method). `App` calls `renderTree`.

export const TASK_MAP_COMMIT = 'abcdef0123456789abcdef0123456789abcdef01';

function node(
  id: string,
  name: string,
  file: string,
  line: number,
  extra: Partial<FeatureTreeNode> = {},
): FeatureTreeNode {
  return { id, name, kind: 'function', file, line, endLine: line + 5, children: [], ...extra };
}

/**
 * The tree of the map. `ownFunctionCount` adds this number of functions to each feature: the card of each feature
 * then has more lines.
 */
function makeRoot(ownFunctionCount: number): FeatureTreeNode {
  const addFunctions = (prefix: string, file: string) =>
    Array.from({ length: ownFunctionCount }, (_, index) =>
      node(`${prefix}-${index}`, `${prefix}LongFunctionName${index}`, file, 100 + index * 10),
    );
  return node('main', 'src/main.ts', 'src/main.ts', 1, {
    kind: 'file',
    children: [
      node('check', 'checkMapFile', 'src/build/build-map.ts', 40),
      node('cli', 'runCli', 'src/cli/run-cli.ts', 1, {
        feature: { name: 'Command line', source: 'file', description: 'Reads the options. Then it starts a command.' },
        children: addFunctions('cli', 'src/cli/run-cli.ts'),
      }),
      node('build', 'buildMap', 'src/build/build-map.ts', 1, {
        feature: { name: 'Build the map', source: 'file', description: 'Builds the map of the calls.' },
        children: [
          node('read', 'readGraph', 'src/build/read-graph.ts', 1),
          node('run', 'run', 'src/build/run.ts', 1),
          node('walk', 'TreeWalker.walkTree', 'src/build/tree-walker.ts', 1, { kind: 'method' }),
          ...addFunctions('build', 'src/build/build-map.ts'),
        ],
      }),
      node('app', 'App', 'src/page/App.tsx', 1, {
        feature: { name: 'Show the page', source: 'file' },
        children: [
          node('render', 'renderTree', 'src/page/render-tree.ts', 1),
          ...addFunctions('app', 'src/page/App.tsx'),
        ],
      }),
    ],
  });
}

/** The map of the task card tests, at the commit `TASK_MAP_COMMIT` of the branch `main`. */
export function makeTaskMap(ownFunctionCount = 0): CodeMap & { commit: string } {
  const root = makeRoot(ownFunctionCount);
  return {
    ...CodeMapSchema.parse({
      repo: 'sample',
      language: 'typescript',
      entry: 'src/main.ts',
      root,
      features: collectTestFeatures(root),
      tests: [{ file: 'tests/build.test.ts', type: 'unit', nodes: ['read'] }],
    }),
    commit: TASK_MAP_COMMIT,
    branch: 'main',
  };
}

/** The id of the feature with the name. */
export function findFeatureId(map: CodeMap, name: string): string {
  const feature = map.features.find((candidate) => candidate.name === name);
  if (feature === undefined) throw new Error(`The test map has no feature «${name}».`);
  return feature.id;
}

/** The readers of the card with fakes of git and of the package file: no diff, no commits, no uncommitted files. */
export function makeTaskCardReaders(): FeatureCardReaders {
  return {
    readDiffParts: vi.fn(() => []),
    readLastCommits: vi.fn(() => []),
    readUncommittedFiles: vi.fn(() => []),
    findTestCommand: vi.fn((testFiles: readonly string[]) => `npx vitest run ${testFiles.join(' ')}`),
  };
}
