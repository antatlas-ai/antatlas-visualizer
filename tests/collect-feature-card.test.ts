import { describe, expect, it } from 'vitest';
import { CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import { collectFeatureCard } from '../src/make-feature-card/index.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

// The card of a feature (S62a): what a coding agent must know about one feature before a task.
//
// The entry `index.ts` expands `log` and `trim` (in no feature) first. Then `runCli` («CLI») calls `buildMap`
// («Build») and `printHelp`. `buildMap` calls `readGraph` (which calls `parseFile`), `writeMap` («Write», a feature
// below «Build»), `log` (a `repeat` node: shared code) and the abstract `Reader`. `writeMap` calls `serialize`, which
// calls `formatLine`, `parseFile` and `trim` (`repeat` nodes). `App` («Page») calls `readGraph` two times and
// `formatLine`. The top-level code of `config.ts` («Config») calls `parseFile`. At the end, the top-level code of
// `index.ts` (in no feature) calls `readGraph`.

function node(
  id: string,
  name: string,
  file: string,
  children: FeatureTreeNode[] = [],
  extra: Partial<FeatureTreeNode> = {},
): FeatureTreeNode {
  return { id, name, kind: 'function', file, line: 1, endLine: 9, children, ...extra };
}

const repeat = (id: string, name: string, file: string, ref: string, line = 1): FeatureTreeNode =>
  node(id, name, file, [], { line, mark: 'repeat', ref });

const feature = (name: string, description?: string): Partial<FeatureTreeNode> => ({
  feature: { name, source: 'file', ...(description && { description }) },
});

const ROOT = node(
  'n0',
  'index.ts',
  'index.ts',
  [
    node('l1', 'log', 'log.ts'),
    node('u1', 'trim', 'util.ts'),
    node(
      'n1',
      'runCli',
      'cli.ts',
      [
        node(
          'n2',
          'buildMap',
          'build.ts',
          [
            node('n3', 'readGraph', 'build.ts', [node('n4', 'parseFile', 'parse.ts')], { line: 10, endLine: 20 }),
            node(
              'n5',
              'writeMap',
              'write.ts',
              [
                node(
                  'n6',
                  'serialize',
                  'write.ts',
                  [
                    node('n7', 'formatLine', 'format.ts'),
                    repeat('n17', 'parseFile', 'parse.ts', 'n4'),
                    repeat('n18', 'trim', 'util.ts', 'u1'),
                  ],
                  { line: 12, endLine: 18 },
                ),
              ],
              { endLine: 20, ...feature('Write') },
            ),
            repeat('n8', 'log', 'log.ts', 'l1'),
            node('n9', 'Reader', 'build.ts', [], { kind: 'method', line: 40, isAbstract: true }),
          ],
          { endLine: 30, ...feature('Build', 'Builds the map.') },
        ),
        node('n11', 'printHelp', 'cli.ts', [], { line: 50, endLine: 60 }),
      ],
      { endLine: 40, ...feature('CLI') },
    ),
    node(
      'p1',
      'App',
      'page.tsx',
      [
        repeat('p3', 'readGraph', 'build.ts', 'n3', 10),
        repeat('p4', 'readGraph', 'build.ts', 'n3', 10),
        repeat('p5', 'formatLine', 'format.ts', 'n7'),
      ],
      feature('Page'),
    ),
    node('c1', 'config.ts', 'config.ts', [repeat('c2', 'parseFile', 'parse.ts', 'n4')], {
      kind: 'file',
      ...feature('Config'),
    }),
    repeat('i1', 'readGraph', 'build.ts', 'n3', 10),
  ],
  { kind: 'file' },
);

/** The features of the tree; «Build» has a stale description and a change that a person did not review. */
const FEATURES = collectTestFeatures(ROOT).map((testFeature) =>
  testFeature.name === 'Build'
    ? {
        ...testFeature,
        isStale: true,
        change: 'changed' as const,
        changedModules: ['build.ts'],
        changedSince: 'a'.repeat(40),
        changedFunctions: [{ file: 'build.ts', name: 'readGraph', line: 10 }],
      }
    : testFeature,
);

/** The map of the tree: the schema of the map checks it. */
const MAP = CodeMapSchema.parse({
  repo: 'sample',
  language: 'typescript',
  entry: 'index.ts',
  root: ROOT,
  features: FEATURES,
  tests: [
    { file: 'tests/build.test.ts', type: 'unit', nodes: ['n3'] },
    { file: 'tests/cli.e2e.ts', type: 'e2e', nodes: ['n1', 'n2'] },
    { file: 'tests/write.test.ts', type: 'unit', nodes: ['n6'] },
  ],
});

describe('collectFeatureCard', () => {
  it('gives the full card of a feature with callers from other features, a sub-feature, shared code and tests', () => {
    expect(collectFeatureCard(MAP, 'n2')).toStrictEqual({
      id: 'n2',
      name: 'Build',
      path: ['CLI', 'Build'],
      description: 'Builds the map.',
      isStale: true,
      ownFunctions: [
        { name: 'buildMap', file: 'build.ts', line: 1, endLine: 30 },
        { name: 'readGraph', file: 'build.ts', line: 10, endLine: 20 },
        { name: 'parseFile', file: 'parse.ts', line: 1, endLine: 9 },
      ],
      subFeatures: ['Write'],
      // Only «Write», a feature below «Build», has code in `write.ts`. Other code calls the functions of `build.ts`.
      files: { ownFiles: ['write.ts'], usedFiles: ['build.ts', 'format.ts', 'log.ts', 'parse.ts', 'util.ts'] },
      // `buildMap` calls `writeMap` of «Write», a feature below «Build»: not a call of another feature.
      calledFeatures: [],
      callers: [
        {
          calledFunction: { name: 'buildMap', file: 'build.ts', line: 1 },
          caller: { name: 'runCli', file: 'cli.ts', line: 1 },
          featureName: 'CLI',
        },
        {
          calledFunction: { name: 'readGraph', file: 'build.ts', line: 10 },
          caller: { name: 'App', file: 'page.tsx', line: 1 },
          featureName: 'Page',
        },
        {
          calledFunction: { name: 'parseFile', file: 'parse.ts', line: 1 },
          caller: { name: 'config.ts', file: 'config.ts', line: 1, isTopLevelCode: true },
          featureName: 'Config',
        },
      ],
      sharedCode: [{ name: 'log', file: 'log.ts', line: 1 }],
      tests: [
        { file: 'tests/build.test.ts', type: 'unit' },
        { file: 'tests/cli.e2e.ts', type: 'e2e' },
      ],
      change: 'changed',
      changedFunctions: [{ file: 'build.ts', name: 'readGraph', line: 10 }],
    });
  });

  it('keeps the functions, the calls, the shared code and the tests of a sub-feature out of the card', () => {
    const card = collectFeatureCard(MAP, 'n2');
    // `writeMap`, `serialize` and `formatLine` are functions of «Write»; the abstract `Reader` has no code.
    expect(card?.ownFunctions.map(({ name }) => name)).toEqual(['buildMap', 'readGraph', 'parseFile']);
    // The call of `parseFile` in `serialize` is in «Write»: a feature below «Build».
    expect(card?.callers.map(({ featureName }) => featureName)).not.toContain('Write');
    // `serialize` runs `trim`, but that shared code is the code of «Write».
    expect(card?.sharedCode.map(({ name }) => name)).toEqual(['log']);
    expect(card?.tests.map(({ file }) => file)).not.toContain('tests/write.test.ts');
  });

  it('gives a sub-feature its path, the calls from the feature above it and its own shared code', () => {
    expect(collectFeatureCard(MAP, 'n5')).toStrictEqual({
      id: 'n5',
      name: 'Write',
      path: ['CLI', 'Build', 'Write'],
      ownFunctions: [
        { name: 'writeMap', file: 'write.ts', line: 1, endLine: 20 },
        { name: 'serialize', file: 'write.ts', line: 12, endLine: 18 },
        { name: 'formatLine', file: 'format.ts', line: 1, endLine: 9 },
      ],
      subFeatures: [],
      files: { ownFiles: ['write.ts'], usedFiles: ['format.ts', 'parse.ts', 'util.ts'] },
      // A call into the feature above is a call of another feature. `trim` is in no feature: shared code.
      calledFeatures: [
        {
          ownFunction: { name: 'serialize', file: 'write.ts', line: 12 },
          calledFunction: { name: 'parseFile', file: 'parse.ts', line: 1, endLine: 9 },
          featureName: 'Build',
        },
      ],
      callers: [
        {
          calledFunction: { name: 'writeMap', file: 'write.ts', line: 1 },
          caller: { name: 'buildMap', file: 'build.ts', line: 1 },
          featureName: 'Build',
        },
        {
          calledFunction: { name: 'formatLine', file: 'format.ts', line: 1 },
          caller: { name: 'App', file: 'page.tsx', line: 1 },
          featureName: 'Page',
        },
      ],
      // In the order of the tree: the entry expands `trim` before `parseFile`.
      sharedCode: [
        { name: 'trim', file: 'util.ts', line: 1 },
        { name: 'parseFile', file: 'parse.ts', line: 1 },
      ],
      tests: [{ file: 'tests/write.test.ts', type: 'unit' }],
    });
  });

  it('gives a feature without tests and without callers from other features', () => {
    const card = collectFeatureCard(MAP, 'p1');
    expect(card?.tests).toEqual([]);
    // The top-level code of `index.ts` calls `App`, but it is in no feature.
    expect(card?.callers).toEqual([]);
    expect(card?.ownFunctions).toEqual([{ name: 'App', file: 'page.tsx', line: 1, endLine: 9 }]);
    // Two calls of `readGraph` give one function of the shared code.
    expect(card?.sharedCode.map(({ name }) => name)).toEqual(['readGraph', 'parseFile', 'formatLine']);
  });

  it('gives each call of an own function into another feature one time, with the feature of the called function', () => {
    // `App` calls `readGraph` of «Build» two times, and `formatLine` of «Write».
    expect(collectFeatureCard(MAP, 'p1')?.calledFeatures).toStrictEqual([
      {
        ownFunction: { name: 'App', file: 'page.tsx', line: 1 },
        calledFunction: { name: 'readGraph', file: 'build.ts', line: 10, endLine: 20 },
        featureName: 'Build',
      },
      {
        ownFunction: { name: 'App', file: 'page.tsx', line: 1 },
        calledFunction: { name: 'formatLine', file: 'format.ts', line: 1, endLine: 9 },
        featureName: 'Write',
      },
    ]);
    // The top-level code of `config.ts` is not an own function: its call of `parseFile` is not in the list.
    expect(collectFeatureCard(MAP, 'c1')?.calledFeatures).toEqual([]);
  });

  it('gives a call from code in no feature no place in the card', () => {
    // `index.ts` calls `readGraph`, and `config.ts` is a feature: only «Config» calls `parseFile` from outside.
    const callers = collectFeatureCard(MAP, 'n2')?.callers ?? [];
    expect(callers.filter(({ caller }) => caller.file === 'index.ts')).toEqual([]);
  });

  it('gives `undefined` for an unknown feature id', () => {
    expect(collectFeatureCard(MAP, 'n404')).toBeUndefined();
    // A node that is not a feature node.
    expect(collectFeatureCard(MAP, 'n3')).toBeUndefined();
  });
});
