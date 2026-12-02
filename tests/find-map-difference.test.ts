import { describe, expect, it } from 'vitest';
import type { CodeMap } from '../src/code-map-contract/code-map-schema.ts';
import { findMapDifference } from '../src/show-code-map/web-page/map-view/find-map-difference.ts';

const MAP: CodeMap = {
  repo: 'my-repo',
  language: 'typescript',
  entry: 'index.ts',
  branch: 'main',
  commit: 'a1',
  root: {
    id: 'n0',
    name: 'index.ts',
    kind: 'file',
    file: 'index.ts',
    line: 1,
    children: [{ id: 'n1', name: 'login', kind: 'function', file: 'login.ts', line: 3, children: [] }],
  },
  features: [{ id: 'n1', name: 'login', source: 'guessed', nodes: ['n1'], modules: ['login.ts'], change: 'new' }],
};

/** The map with other values of the feature `n1`. */
function changeFeature(change: Partial<CodeMap['features'][number]>): CodeMap {
  return { ...MAP, features: [{ ...(MAP.features[0] as CodeMap['features'][number]), ...change }] };
}

describe('findMapDifference', () => {
  it('finds no difference in the same map', () => {
    expect(findMapDifference(MAP, structuredClone(MAP))).toBe('none');
  });

  it('keeps the view when only the texts and the marks of the features changed: a review, or the names of the namer', () => {
    const { change: _reviewed, ...reviewedFeature } = MAP.features[0] as CodeMap['features'][number];
    expect(findMapDifference(MAP, { ...MAP, features: [reviewedFeature] })).toBe('features');
    expect(findMapDifference(MAP, changeFeature({ name: 'Log in', description: 'Logs in.', source: 'file' }))).toBe(
      'features',
    );
    expect(findMapDifference(MAP, changeFeature({ isStale: true }))).toBe('features');
  });

  it('keeps the view after a commit that does not change the tree: for example, a commit of the docs', () => {
    expect(findMapDifference(MAP, { ...MAP, commit: 'b2' })).toBe('features');
    expect(findMapDifference(MAP, changeFeature({ change: 'changed', changedModules: ['login.ts'] }))).toBe('features');
  });

  it('keeps the view after a commit that changes only the functions that no code reaches: for example, a test', () => {
    const test = { id: 'n2', name: 'test', kind: 'function', file: 'a.test.ts', line: 1, children: [] } as const;
    const unreached = [{ file: 'a.test.ts', nodes: [{ ...test, children: [] }] }];
    expect(findMapDifference(MAP, { ...MAP, unreached })).toBe('features');
    expect(findMapDifference({ ...MAP, unreached }, { ...MAP, unreached })).toBe('none');
  });

  it('keeps the view after a commit that changes only the list of the tests (S42a)', () => {
    expect(findMapDifference(MAP, { ...MAP, tests: [{ file: 'a.test.ts', type: 'unit', nodes: ['n1'] }] })).toBe(
      'features',
    );
  });

  it('shows the map from the start when the entry, the tree or the nodes of a feature changed', () => {
    expect(findMapDifference(MAP, { ...MAP, entry: 'main.ts' })).toBe('tree');
    expect(findMapDifference(MAP, { ...MAP, root: { ...MAP.root, children: [] } })).toBe('tree');
    expect(findMapDifference(MAP, changeFeature({ nodes: ['n1', 'n0'] }))).toBe('tree');
    expect(findMapDifference(MAP, changeFeature({ parent: 'n0' }))).toBe('tree');
    expect(findMapDifference(MAP, { ...MAP, features: [] })).toBe('tree');
  });
});
