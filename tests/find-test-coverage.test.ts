import { describe, expect, it } from 'vitest';
import type { TestFile, UnreachedFile } from '../src/code-map-contract/code-map-schema.ts';
import { addFeatureTests } from '../src/show-code-map/web-page/map-view/add-feature-tests.ts';
import {
  findNewCoveredNodes,
  findTestBranch,
  findTestCoverages,
  formatCoverage,
  formatCoverageStatus,
  keepSelectedTest,
  listCoveredNodes,
  markCoveredItems,
} from '../src/show-code-map/web-page/map-view/find-test-coverage.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

const node = (id: string, children: FeatureTreeNode[] = [], name?: string): FeatureTreeNode => ({
  id,
  name: `${id}()`,
  kind: 'function',
  file: 'a.ts',
  line: 1,
  children,
  ...(name !== undefined && { feature: { name, source: 'guessed' as const } }),
});

// n0 → n1 «Account» → n2 «Log in» → n3
//                  → n4
//    → n5 (no feature)
const ROOT = node('n0', [node('n1', [node('n2', [node('n3')], 'Log in'), node('n4')], 'Account'), node('n5')]);
const UNREACHED: UnreachedFile[] = [{ file: 'b.ts', nodes: [node('u1')] }];

const findCoverage = (...nodes: string[]) => {
  const tests: TestFile[] = [{ file: 'tests/all.test.ts', type: 'unit', nodes }];
  const features = addFeatureTests(ROOT, collectTestFeatures(ROOT), tests);
  const [coverage] = findTestCoverages(ROOT, UNREACHED, features, tests);
  if (!coverage) throw new Error('no coverage');
  return coverage;
};

describe('findTestCoverages', () => {
  it('gives the features of a test with the functions that it calls, and the functions in no feature', () => {
    const coverage = findCoverage('n5', 'n3', 'u1', 'n4');
    expect(coverage.name).toBe('all.test.ts');
    expect(
      coverage.features.map(({ feature, functions }) => [feature.name, functions.map(({ name }) => name)]),
    ).toEqual([
      ['Account', ['n4()']],
      ['Log in', ['n3()']],
    ]);
    expect(coverage.otherFunctions.map(({ name }) => name)).toEqual(['n5()', 'u1()']);
    expect(listCoveredNodes(coverage)).toEqual(['n4', 'n3', 'n5', 'u1']);
  });

  it('tells what a test covers in words', () => {
    expect(formatCoverage(findCoverage('n3', 'n4', 'n5'))).toBe('3 functions · 2 features');
    expect(formatCoverage(findCoverage('n3'))).toBe('1 function · 1 feature');
    expect(formatCoverage(findCoverage())).toBe('No function on the map');
    expect(formatCoverageStatus(findCoverage('n3', 'n4'))).toBe('all.test.ts covers 2 functions in 2 features.');
  });
});

describe('findTestBranch', () => {
  it('highlights the paths to the covered nodes, and opens only the nodes above them', () => {
    const { highlighted, openedIds } = findTestBranch(ROOT, new Set(['n2', 'n5']));
    expect([...highlighted].toSorted()).toEqual(['n0', 'n1', 'n2', 'n5']);
    expect([...openedIds].toSorted()).toEqual(['n0', 'n1']);
  });

  it('opens a covered node above another covered node', () => {
    expect([...findTestBranch(ROOT, new Set(['n1', 'n3'])).openedIds].toSorted()).toEqual(['n0', 'n1', 'n2']);
  });
});

describe('a new map with a selected test', () => {
  const testFile = (file: string, ...nodes: string[]): TestFile => ({ file, type: 'unit', nodes });

  it('keeps the selected test only while it calls a function of the map', () => {
    const tests = [testFile('a.test.ts', 'n1'), testFile('b.test.ts')];
    expect(keepSelectedTest('a.test.ts', tests)).toBe('a.test.ts');
    expect(keepSelectedTest('b.test.ts', tests)).toBeUndefined();
    expect(keepSelectedTest('gone.test.ts', tests)).toBeUndefined();
    expect(keepSelectedTest(undefined, tests)).toBeUndefined();
  });

  it('finds the functions that only the new map gives to the test', () => {
    const earlierTests = [testFile('a.test.ts', 'n1', 'n2'), testFile('b.test.ts', 'n4')];
    const tests = [testFile('a.test.ts', 'n2', 'n3', 'n4'), testFile('b.test.ts', 'n5')];
    expect([...findNewCoveredNodes('a.test.ts', earlierTests, tests)]).toEqual(['n3', 'n4']);
    expect([...findNewCoveredNodes('a.test.ts', [], tests)]).toEqual(['n2', 'n3', 'n4']);
    expect(findNewCoveredNodes(undefined, earlierTests, tests).size).toBe(0);
  });
});

describe('markCoveredItems', () => {
  it('marks only the covered items, and gives the same items without a selected test', () => {
    const items = [{ id: 'a' }, { id: 'b' }];
    expect(markCoveredItems(items, new Set(['b']))).toEqual([{ id: 'a' }, { id: 'b', isCovered: true }]);
    expect(markCoveredItems(items, new Set())).toBe(items);
  });
});
