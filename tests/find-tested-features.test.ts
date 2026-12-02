import { describe, expect, it } from 'vitest';
import type { TestFile, TestType } from '../src/code-map-contract/code-map-schema.ts';
import {
  addFeatureTests,
  findTestedFeatures,
  findTestNames,
  formatTestCount,
  formatTestTypeCounts,
} from '../src/show-code-map/web-page/map-view/find-tested-features.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

const node = (id: string, children: FeatureTreeNode[] = [], name?: string): FeatureTreeNode => ({
  id,
  name: id,
  kind: 'function',
  file: 'a.ts',
  line: 1,
  children,
  ...(name !== undefined && { feature: { name, source: 'guessed' as const } }),
});

const testFile = (file: string, type: TestType, ...nodes: string[]): TestFile => ({ file, type, nodes });

// n0 → n1 «Account» → n2 → n3 «Log in» → n4
//                  → n5
//    → n6 (no feature)
const ROOT = node('n0', [
  node('n1', [node('n2', [node('n3', [node('n4')], 'Log in')]), node('n5')], 'Account'),
  node('n6'),
]);
const FEATURES = collectTestFeatures(ROOT);

/** The lines of the list: the name of the feature, its types and its test files. */
function listLines(tests: TestFile[]) {
  const { testedFeatures, otherTests } = findTestedFeatures(ROOT, FEATURES, tests);
  return [
    ...testedFeatures.map(({ feature, types, tests: files }) => [feature.name, types, files.map(({ file }) => file)]),
    ['No feature', otherTests.map(({ file }) => file)],
  ];
}

describe('findTestedFeatures', () => {
  it('gives the test of a function to its nearest feature only', () => {
    expect(listLines([testFile('login.test.ts', 'unit', 'n4')])).toEqual([
      ['Log in', ['unit'], ['login.test.ts']],
      ['No feature', []],
    ]);
  });

  it('gives a test of the code of a feature outside its smaller features to that feature', () => {
    expect(listLines([testFile('a.test.ts', 'unit', 'n2'), testFile('b.test.ts', 'unit', 'n1')])).toEqual([
      ['Account', ['unit'], ['a.test.ts', 'b.test.ts']],
      ['No feature', []],
    ]);
  });

  it('lists the features in the order of the map, and the types in the order of the page', () => {
    const tests = [
      testFile('login.e2e.ts', 'e2e', 'n3'),
      testFile('login.test.ts', 'unit', 'n4', 'n5'),
      testFile('store.test.ts', 'integration', 'n4'),
    ];
    expect(listLines(tests)).toEqual([
      ['Account', ['unit'], ['login.test.ts']],
      ['Log in', ['unit', 'integration', 'e2e'], ['login.e2e.ts', 'login.test.ts', 'store.test.ts']],
      ['No feature', []],
    ]);
  });

  it('keeps the tests that call no function of a feature apart', () => {
    const tests = [
      testFile('cli.test.ts', 'integration'),
      testFile('outside.test.ts', 'unit', 'n6', 'unreached'),
      testFile('both.test.ts', 'unit', 'n6', 'n5'),
    ];
    expect(listLines(tests)).toEqual([
      ['Account', ['unit'], ['both.test.ts']],
      ['No feature', ['cli.test.ts', 'outside.test.ts']],
    ]);
  });

  it('gives the test of a part to the feature of the part', () => {
    const features = [{ id: 'n1', nodes: ['n1', 'n6'] }];
    const { testedFeatures } = findTestedFeatures(ROOT, features, [testFile('part.test.ts', 'unit', 'n6')]);
    expect(testedFeatures.map(({ feature }) => feature.id)).toEqual(['n1']);
  });
});

describe('addFeatureTests', () => {
  const findItem = (tests: TestFile[], name: string) =>
    addFeatureTests(ROOT, FEATURES, tests).find((feature) => feature.name === name);

  it('gives a feature its tests and the functions of its own code that each one calls', () => {
    const tests = [
      testFile('tests/all.test.ts', 'unit', 'n2', 'n4', 'n5'),
      testFile('tests/login.test.ts', 'e2e', 'n4'),
    ];
    expect(findItem(tests, 'Account')?.tests).toEqual([
      {
        file: 'tests/all.test.ts',
        name: 'all.test.ts',
        type: 'unit',
        functions: [
          { id: 'n2', name: 'n2' },
          { id: 'n5', name: 'n5' },
        ],
      },
    ]);
    expect(findItem(tests, 'Log in')?.tests?.map(({ name, functions }) => [name, functions.length])).toEqual([
      ['all.test.ts', 1],
      ['login.test.ts', 1],
    ]);
  });

  it('counts each test file below a feature one time, and gives no field without tests', () => {
    const root = node('r0', [
      node('r1', [node('r2', [node('r3', [], 'C')], 'B'), node('r4', [], 'D')], 'A'),
      node('r5', [], 'E'),
    ]);
    const tests = [testFile('x.test.ts', 'unit', 'r3', 'r4'), testFile('y.test.ts', 'unit', 'r3')];
    const items = addFeatureTests(root, collectTestFeatures(root), tests);
    expect(items.map(({ name, tests: own, testCountBelow }) => [name, own?.length, testCountBelow])).toEqual([
      ['A', undefined, 2],
      ['B', undefined, 2],
      ['C', 2, undefined],
      ['D', 1, undefined],
      ['E', undefined, undefined],
    ]);
    expect(items[4]).not.toHaveProperty('tests');
    expect(items[4]).not.toHaveProperty('testCountBelow');
  });
});

describe('findTestNames', () => {
  it('names the test files of each function, with the folder when two files have the same name', () => {
    const tests = [
      testFile('tests/a/login.test.ts', 'unit', 'n4'),
      testFile('tests/b/login.test.ts', 'unit', 'n4', 'n5'),
      testFile('tests/store.test.ts', 'unit', 'n4'),
    ];
    expect([...findTestNames(tests)]).toEqual([
      ['n4', ['tests/a/login.test.ts', 'tests/b/login.test.ts', 'store.test.ts']],
      ['n5', ['tests/b/login.test.ts']],
    ]);
  });
});

describe('formatTestCount', () => {
  const tests = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      file: `${index}.test.ts`,
      name: `${index}.test.ts`,
      type: 'unit' as const,
      functions: [],
    }));

  it.each([
    [{ tests: tests(1), testCountBelow: 22 }, true, '1 test · 22 below'],
    [{ tests: tests(1), testCountBelow: 22 }, false, '1 test'],
    [{ tests: tests(2) }, true, '2 tests'],
    [{ testCountBelow: 22 }, true, '22 tests below'],
    [{ testCountBelow: 1 }, true, '1 test below'],
    [{ testCountBelow: 1 }, false, undefined],
    [{}, true, undefined],
  ])('tells %o in a closed group (%s) as %s', (item, isClosedGroup, text) => {
    expect(formatTestCount(item, isClosedGroup)).toBe(text);
  });
});

describe('formatTestTypeCounts', () => {
  it('tells the number of the files of each type that has tests', () => {
    const tests = [testFile('a', 'integration'), testFile('b', 'unit'), testFile('c', 'unit')];
    expect(formatTestTypeCounts(tests)).toBe('2 unit · 1 integration');
  });
});
