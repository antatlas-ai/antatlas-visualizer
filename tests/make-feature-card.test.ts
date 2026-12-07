import { describe, expect, it, vi } from 'vitest';
import { CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import type { DiffPartRange, DiffPartsReader } from '../src/code-map-contract/shift-function-ranges.ts';
import { type FeatureCardMap, type FeatureCardReaders, makeFeatureCard } from '../src/make-feature-card/index.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

// The short text of the card with the current lines of its functions (S62b). At the commit of the map, the entry
// `src/main.ts` expands `log` first. Then `runCli` («CLI») calls `buildMap` («Build», the lines 5-15 of
// `src/build.ts`). `buildMap` calls `readGraph` (the lines 20-30), which calls `parseFile` of `src/parse.ts`, and
// `log` (a `repeat` node: shared code). `App` («Page») calls `readGraph`. `tests/build.test.ts` calls `readGraph`.

const COMMIT = 'abcdef0123456789abcdef0123456789abcdef01';

function node(
  id: string,
  name: string,
  file: string,
  line: number,
  endLine: number,
  extra: Partial<FeatureTreeNode> = {},
): FeatureTreeNode {
  return { id, name, kind: 'function', file, line, endLine, children: [], ...extra };
}

const ROOT = node('main', 'src/main.ts', 'src/main.ts', 1, 1, {
  kind: 'file',
  children: [
    node('log', 'log', 'src/log.ts', 1, 5),
    node('cli', 'runCli', 'src/cli.ts', 1, 20, {
      feature: { name: 'CLI', source: 'file' },
      children: [
        node('build', 'buildMap', 'src/build.ts', 5, 15, {
          feature: { name: 'Build', source: 'file', description: 'Builds the map.' },
          children: [
            node('read', 'readGraph', 'src/build.ts', 20, 30, {
              children: [node('parse', 'parseFile', 'src/parse.ts', 1, 9)],
            }),
            node('log-repeat', 'log', 'src/log.ts', 1, 5, { mark: 'repeat', ref: 'log' }),
          ],
        }),
      ],
    }),
    node('app', 'App', 'src/page.tsx', 1, 9, {
      feature: { name: 'Page', source: 'file' },
      children: [node('read-repeat', 'readGraph', 'src/build.ts', 20, 30, { mark: 'repeat', ref: 'read' })],
    }),
  ],
});

/** The map at `commit`. «Build» has a change that a person did not review: `readGraph` changed. */
function makeMap(commit = COMMIT): FeatureCardMap {
  const features = collectTestFeatures(ROOT).map((feature) =>
    feature.name === 'Build'
      ? {
          ...feature,
          change: 'changed' as const,
          changedModules: ['src/build.ts'],
          changedSince: 'a'.repeat(40),
          changedFunctions: [{ file: 'src/build.ts', name: 'readGraph', line: 20 }],
        }
      : feature,
  );
  const map = CodeMapSchema.parse({
    repo: 'sample',
    language: 'typescript',
    entry: 'src/main.ts',
    root: ROOT,
    features,
    tests: [{ file: 'tests/build.test.ts', type: 'unit', nodes: ['read'] }],
  });
  return { ...map, commit };
}

/** A fake reader of git: the parts of each file (`undefined`: git cannot read the diff), and each request. */
function makeDiffReader(
  partsByFile: Record<string, DiffPartRange[] | undefined>,
): DiffPartsReader & { requests: string[][] } {
  const requests: string[][] = [];
  const readDiffParts = (commit: string, file: string) => {
    requests.push([commit, file]);
    return file in partsByFile ? partsByFile[file] : [];
  };
  return Object.assign(readDiffParts, { requests });
}

/**
 * The readers of the card with fakes of git and of the package file: one last commit, two uncommitted files (one of
 * them is not a file of «Build») and the command of Vitest.
 */
function makeReaders(readDiffParts: DiffPartsReader) {
  return {
    readDiffParts,
    readLastCommits: vi.fn((_files: readonly string[], _count: number) => [
      { commit: '1234abc', date: '2026-12-07', subject: 'stage(S68a): The card of a feature' },
    ]),
    readUncommittedFiles: vi.fn(() => ['src/other.ts', 'src/parse.ts']),
    findTestCommand: vi.fn((testFiles: readonly string[]) => `npx vitest run ${testFiles.join(' ')}`),
  } satisfies FeatureCardReaders;
}

/** An uncommitted edit adds 3 lines at the start of `src/build.ts`. */
const THREE_LINES_ABOVE: DiffPartRange[] = [{ oldFirst: 0, oldCount: 0, newFirst: 1, newCount: 3 }];

function findBuildFeatureId(map: FeatureCardMap): string {
  const buildFeature = map.features.find(({ name }) => name === 'Build');
  if (buildFeature === undefined) throw new Error('The test map has no feature «Build».');
  return buildFeature.id;
}

describe('makeFeatureCard', () => {
  it('gives the exact text of a short card, with the lines that an uncommitted edit moved', () => {
    const map = makeMap();
    const readDiffParts = makeDiffReader({ 'src/build.ts': THREE_LINES_ABOVE });
    expect(makeFeatureCard(map, findBuildFeatureId(map), makeReaders(readDiffParts))?.split('\n')).toEqual([
      'AntAtlas card of the feature «Build»',
      'Path: CLI › Build',
      'Description: Builds the map.',
      'Lines: in the working tree',
      'Own functions 3:',
      '  buildMap src/build.ts:8-18',
      '  readGraph src/build.ts:23-33',
      '  parseFile src/parse.ts:1-9',
      'Sub-features 0:',
      'Files 3:',
      '  src/parse.ts (own)',
      '  src/build.ts (used)',
      '  src/log.ts (used)',
      'Called by other features 2:',
      '  runCli src/cli.ts:1 → buildMap (feature «CLI»)',
      '  App src/page.tsx:1 → readGraph (feature «Page»)',
      'Calls other features 0:',
      'Shared code 1 function in 1 file:',
      '  src/log.ts (1 function)',
      'Tests 1:',
      '  tests/build.test.ts (unit)',
      'Run: npx vitest run tests/build.test.ts',
      'Uncommitted files 1:',
      '  src/parse.ts',
      'Not reviewed: changed, 1 changed function:',
      '  readGraph src/build.ts',
      'Last commits 1:',
      '  1234abc 2026-12-07 stage(S68a): The card of a feature',
    ]);
  });

  it('gives the called functions of other features their lines in the working tree', () => {
    const map = makeMap();
    const pageFeature = map.features.find(({ name }) => name === 'Page');
    const readDiffParts = makeDiffReader({ 'src/build.ts': THREE_LINES_ABOVE });
    const lines = makeFeatureCard(map, pageFeature?.id ?? '', makeReaders(readDiffParts))?.split('\n') ?? [];
    expect(lines.slice(lines.indexOf('Calls other features 1:'), lines.indexOf('Calls other features 1:') + 2)).toEqual(
      ['Calls other features 1:', '  App → readGraph src/build.ts:23-33 (feature «Build»)'],
    );
  });

  it('reads git one time for each file of the functions of the card, in the order of the card', () => {
    const map = makeMap();
    const readDiffParts = makeDiffReader({});
    makeFeatureCard(map, findBuildFeatureId(map), makeReaders(readDiffParts));
    expect(readDiffParts.requests).toEqual(
      // The card tells the shared code by file, without lines: `src/log.ts` is not read.
      ['src/build.ts', 'src/parse.ts', 'src/cli.ts', 'src/page.tsx'].map((file) => [COMMIT, file]),
    );
  });

  it('tells a function whose first line an edit removed while its body stays', () => {
    const map = makeMap();
    // The edit removes the line 20, the first line of `readGraph`, and adds no line in its place.
    const readDiffParts = makeDiffReader({
      'src/build.ts': [{ oldFirst: 20, oldCount: 1, newFirst: 19, newCount: 0 }],
    });
    const lines = makeFeatureCard(map, findBuildFeatureId(map), makeReaders(readDiffParts))?.split('\n') ?? [];
    expect(lines).toContain('Lines: in the working tree');
    expect(lines).toContain('  buildMap src/build.ts:5-15');
    expect(lines).toContain('  readGraph src/build.ts (the first line changed in the working tree)');
    // The caller `App` and the test keep their lines.
    expect(lines).toContain('  App src/page.tsx:1 → readGraph (feature «Page»)');
  });

  it('gives the lines of the map for the whole card when git cannot read one file of the card', () => {
    const map = makeMap();
    const readDiffParts = makeDiffReader({ 'src/build.ts': THREE_LINES_ABOVE, 'src/parse.ts': undefined });
    const lines = makeFeatureCard(map, findBuildFeatureId(map), makeReaders(readDiffParts))?.split('\n') ?? [];
    expect(lines.slice(3, 8)).toEqual([
      'Lines: at the commit abcdef0 of the map (git cannot read the diff)',
      'Own functions 3:',
      // The edit of `src/build.ts` moved these lines, but one card does not mix two commits.
      '  buildMap src/build.ts:5-15',
      '  readGraph src/build.ts:20-30',
      '  parseFile src/parse.ts:1-9',
    ]);
  });

  it('does not read git and does not show the commit of the map when it is not a full commit id', () => {
    const map = makeMap('main\nInjected line');
    const readDiffParts = makeDiffReader({ 'src/build.ts': THREE_LINES_ABOVE });
    const text = makeFeatureCard(map, findBuildFeatureId(map), makeReaders(readDiffParts)) ?? '';
    expect(readDiffParts.requests).toEqual([]);
    expect(text.split('\n')[3]).toBe('Lines: of the map (its commit is not a full commit id)');
    expect(text).not.toContain('Injected line');
    expect(text).toContain('  buildMap src/build.ts:5-15');
  });

  it('gives `undefined` for an unknown feature id, and runs no reader', () => {
    const readDiffParts = makeDiffReader({});
    const readers = makeReaders(readDiffParts);
    expect(makeFeatureCard(makeMap(), 'n404', readers)).toBeUndefined();
    expect(readDiffParts.requests).toEqual([]);
    expect(readers.readLastCommits).not.toHaveBeenCalled();
    expect(readers.readUncommittedFiles).not.toHaveBeenCalled();
    expect(readers.findTestCommand).not.toHaveBeenCalled();
  });

  it('gives the readers the test files, the files of the own functions, and keeps only the uncommitted files of the feature', () => {
    const map = makeMap();
    const readers = makeReaders(makeDiffReader({}));
    const lines = makeFeatureCard(map, findBuildFeatureId(map), readers)?.split('\n') ?? [];
    expect(readers.findTestCommand).toHaveBeenCalledWith(['tests/build.test.ts']);
    expect(readers.readLastCommits).toHaveBeenCalledWith(['src/build.ts', 'src/parse.ts'], 3);
    expect(lines).toContain('Run: npx vitest run tests/build.test.ts');
    // `src/other.ts` is not a file of «Build».
    expect(lines.slice(lines.indexOf('Uncommitted files 1:'), lines.indexOf('Uncommitted files 1:') + 2)).toEqual([
      'Uncommitted files 1:',
      '  src/parse.ts',
    ]);
  });

  it('tells the facts that git cannot give, and keeps the rest of the card', () => {
    const map = makeMap();
    const readers = {
      ...makeReaders(makeDiffReader({})),
      readLastCommits: () => undefined,
      readUncommittedFiles: () => undefined,
      findTestCommand: () => undefined,
    };
    const lines = makeFeatureCard(map, findBuildFeatureId(map), readers)?.split('\n') ?? [];
    expect(lines).toContain('Run: (no test command)');
    expect(lines).toContain('Uncommitted files: (git cannot list them)');
    expect(lines.at(-1)).toBe('Last commits: (git cannot read the history)');
    expect(lines).toContain('  buildMap src/build.ts:5-15');
  });
});
