import { describe, expect, it } from 'vitest';
import type { TestFile } from '../src/code-map-contract/code-map-schema.ts';
import { addFeatureCoverage } from '../src/show-code-map/web-page/map-view/add-feature-coverage.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

const node = (id: string, children: FeatureTreeNode[] = [], other: Partial<FeatureTreeNode> = {}): FeatureTreeNode => ({
  id,
  name: id,
  kind: 'function',
  file: 'a.ts',
  line: 1,
  children,
  ...other,
});
const named = (name: string) => ({ feature: { name, source: 'file' as const } });
const testFile = (...nodes: string[]): TestFile => ({ file: 'tests/a.test.ts', type: 'unit', nodes });

// n0 → n1 «Account» → n2 → n3 «Log in» → n4
//                   → n5 (repeat: n6 expands it)
//    → n6 → n7
//    → s1 «Settings» (the load of a file without code)
const ROOT = node('n0', [
  node(
    'n1',
    [node('n2', [node('n3', [node('n4')], named('Log in'))]), node('n5', [], { mark: 'repeat', ref: 'n6' })],
    named('Account'),
  ),
  node('n6', [node('n7')]),
  node('s1', [], { kind: 'file', file: 'settings.ts', ...named('Settings') }),
]);
const FEATURES = collectTestFeatures(ROOT);

const findCoverage = (tests: TestFile[]) =>
  Object.fromEntries(addFeatureCoverage(ROOT, [], FEATURES, tests).map(({ name, coverage }) => [name, coverage]));

describe('addFeatureCoverage', () => {
  it('counts the functions of the branch with the features below it, and the code that a test above runs', () => {
    expect(findCoverage([testFile('n2')])).toEqual({
      Account: { coveredCount: 3, functionCount: 4 },
      // No test calls a function of «Log in» itself: the test of n2 runs its code.
      'Log in': { coveredCount: 2, functionCount: 2 },
      Settings: undefined,
    });
  });

  it('does not count the shared code that another branch expands', () => {
    expect(findCoverage([testFile('n6')])).toEqual({
      Account: { coveredCount: 0, functionCount: 4 },
      'Log in': { coveredCount: 0, functionCount: 2 },
      Settings: undefined,
    });
  });

  it('gives no coverage to a feature without a function with code, and to each feature of a map without tests', () => {
    const items = addFeatureCoverage(ROOT, [], FEATURES, []);
    expect(items.some((item) => 'coverage' in item)).toBe(false);
    const settings = addFeatureCoverage(ROOT, [], FEATURES, [testFile('n1')]).find((item) => item.name === 'Settings');
    expect(settings).not.toHaveProperty('coverage');
  });

  it('counts the code of the tree that a test of a function that no code reaches runs', () => {
    const call = node('u2', [], { mark: 'repeat', ref: 'n3' });
    const unreached = [{ file: 'b.ts', nodes: [node('u1', [call])] }];
    const items = addFeatureCoverage(ROOT, unreached, FEATURES, [testFile('u1')]);
    expect(items.find((item) => item.name === 'Log in')?.coverage).toEqual({ coveredCount: 2, functionCount: 2 });
  });
});
