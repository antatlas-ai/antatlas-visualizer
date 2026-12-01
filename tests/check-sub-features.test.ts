import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MAP_FILE_PATH, writeMapFile } from '../src/analysed-repo/map-file.ts';
import type { NodeFeature } from '../src/build-code-map/find-features.ts';
import { checkSubFeatures } from '../src/name-and-describe-features/check-sub-features.ts';
import { runSubFeatureCheck } from '../src/name-and-describe-features/index.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

let count = 0;
function node(name: string, children: FeatureTreeNode[] = [], featureName?: string): FeatureTreeNode {
  const feature: { feature?: NodeFeature } =
    featureName === undefined ? {} : { feature: { name: featureName, source: 'file', description: 'Does it.' } };
  return { id: `n${count++}`, name, kind: 'function', file: `src/${name}.ts`, line: 1, children, ...feature };
}

/** `functionCount` functions without calls, each one in its own file. */
const leaves = (prefix: string, functionCount: number): FeatureTreeNode[] =>
  Array.from({ length: functionCount }, (_, index) => node(`${prefix}${index}`));

/** A chain of `functionCount` functions: each one calls the next one. */
const chain = (prefix: string, functionCount: number): FeatureTreeNode[] =>
  functionCount === 0 ? [] : [node(`${prefix}${functionCount}`, chain(prefix, functionCount - 1))];

/**
 * `App` (level 1) has the sub-feature `Search` (level 2) with 11 functions, and `Panel` (level 2)
 * with 3 functions. `Search` has `Filter` (level 3) with 10 functions on one path. The rest of
 * `App` has 4 functions.
 */
function sampleMap() {
  const filter = node('filter', chain('step', 9), 'Filter');
  const search = node('search', [...leaves('match', 10), filter], 'Search');
  const panel = node('panel', leaves('row', 2), 'Panel');
  const app = node('app', [search, panel, ...leaves('util', 3)], 'App');
  const root: FeatureTreeNode = { ...node('main.ts', [app]), kind: 'file' };
  return { repo: 'sample', language: 'typescript', entry: 'main.ts', root, features: collectTestFeatures(root) };
}

describe('the check of the sub-features (S34)', () => {
  it('gives the level, the functions of its own and the need of a split of each feature, in the order of the tree', () => {
    const checks = checkSubFeatures(sampleMap());
    expect(
      checks.map(({ feature, level, ownFunctionCount, split }) => [feature.name, level, ownFunctionCount, split]),
    ).toEqual([
      ['App', 1, 4, 'not-needed'],
      ['Search', 2, 11, 'needed'],
      ['Filter', 3, 10, 'no-separate-nodes'],
      ['Panel', 2, 3, 'not-needed'],
    ]);
  });
});

describe('the check of the features on a load without code (S35)', () => {
  it('marks a feature on a load without code, with the main call where the namer moves it', () => {
    // The entry loads `update-map.ts` (a feature without code), and `runUpdate` calls `updateMap` of it.
    const load: FeatureTreeNode = {
      ...node('update-map'),
      name: 'src/update-map.ts',
      kind: 'file',
      feature: { name: 'Update the map', source: 'file' },
    };
    const updateMap = { ...node('updateMap', [node('storeMap')]), file: 'src/update-map.ts' };
    const root: FeatureTreeNode = { ...node('main.ts', [load, node('runUpdate', [updateMap])]), kind: 'file' };
    const map = { repo: 'sample', language: 'typescript', entry: 'main.ts', root, features: collectTestFeatures(root) };
    expect(checkSubFeatures(map).map(({ feature, emptyLoad }) => [feature.name, emptyLoad])).toEqual([
      ['Update the map', { mainCallName: 'updateMap' }],
    ]);
    // Without the call, the feature stays on the load: the check marks it without a main call.
    root.children = [load];
    const loadOnlyMap = { ...map, features: collectTestFeatures(root) };
    expect(checkSubFeatures(loadOnlyMap).map(({ emptyLoad }) => emptyLoad)).toEqual([{ mainCallName: undefined }]);
    expect(checkSubFeatures(sampleMap()).map(({ emptyLoad }) => emptyLoad)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });
});

describe('the check command (S34)', () => {
  const folders: string[] = [];

  afterEach(() => {
    for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
  });

  function makeRepo(): string {
    const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-check-')));
    folders.push(repo);
    return repo;
  }

  function runCheck(repo: string, reasons: string[] = []) {
    const info: string[] = [];
    const error: string[] = [];
    const exitCode = runSubFeatureCheck(
      repo,
      { reasons },
      { info: (text) => info.push(text), error: (text) => error.push(text) },
    );
    return { exitCode, info, error };
  }

  it('shows the tree of the stored map and gives the exit code 1 when a feature needs a split', () => {
    const repo = makeRepo();
    writeMapFile(repo, { ...sampleMap(), branch: 'main', commit: '0123456789abcdef' });
    expect(runCheck(repo)).toEqual({
      exitCode: 1,
      info: [
        'antatlas-viz: the stored map of sample at main 0123456: 4 features, 3 levels',
        '[1] App — 4 functions',
        '  [2] Search — 11 functions  ← needs a split',
        '    [3] Filter — 10 functions  (large, but no 2 separate nodes for sub-features)',
        '  [2] Panel — 3 functions',
        'antatlas-viz: 1 feature needs a split. `antatlas-viz build` or `antatlas-viz name` splits them.',
      ],
      error: [],
    });
  });

  it('gives the exit code 0 when no feature needs a split, and warns when the stored map is not current', () => {
    const repo = makeRepo();
    const root: FeatureTreeNode = { ...node('main.ts', [node('small', leaves('step', 2), 'Small')]), kind: 'file' };
    const map = { repo: 'sample', language: 'typescript', entry: 'main.ts', root, features: collectTestFeatures(root) };
    writeMapFile(repo, { ...map, branch: 'main', commit: 'fedcba9876543210' });
    const { exitCode, info, error } = runCheck(repo, ['The branch "main" has a new commit.']);
    expect(exitCode).toBe(0);
    expect(info.at(-1)).toBe('antatlas-viz: no feature needs a split.');
    expect(error).toEqual([
      'antatlas-viz: ⚠ the stored map is not current: The branch "main" has a new commit. Run `antatlas-viz build`.',
    ]);
  });

  it('gives the exit code 2 when the repo has no stored map', () => {
    expect(runCheck(makeRepo())).toEqual({
      exitCode: 2,
      info: [],
      error: ['antatlas-viz: the repo has no stored map. Run `antatlas-viz build` first.'],
    });
  });

  it('stops with an error when the stored map is not correct', () => {
    const repo = makeRepo();
    mkdirSync(join(repo, '.antatlas'));
    writeFileSync(join(repo, MAP_FILE_PATH), '{');
    expect(() => runCheck(repo)).toThrow(/is not valid JSON/);
  });
});
