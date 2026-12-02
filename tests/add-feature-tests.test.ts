import { describe, expect, it } from 'vitest';
import type { TestFile, TestType } from '../src/code-map-contract/code-map-schema.ts';
import {
  addFeatureTests,
  findTestNames,
  formatTestCount,
  formatTestTypeCounts,
} from '../src/show-code-map/web-page/map-view/add-feature-tests.ts';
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

  it('gives the test of a function to its nearest feature only, in the order of the tests', () => {
    const tests = [
      testFile('login.e2e.ts', 'e2e', 'n3'),
      testFile('login.test.ts', 'unit', 'n4', 'n5'),
      testFile('cli.test.ts', 'integration'),
      testFile('outside.test.ts', 'unit', 'n6', 'unreached'),
    ];
    const items = addFeatureTests(ROOT, FEATURES, tests);
    expect(items.map((item) => [item.name, item.tests?.map(({ file }) => file)])).toEqual([
      ['Account', ['login.test.ts']],
      ['Log in', ['login.e2e.ts', 'login.test.ts']],
    ]);
  });

  it('gives the test of a part to the feature of the part', () => {
    const [item] = addFeatureTests(ROOT, [{ id: 'n1', nodes: ['n1', 'n6'] }], [testFile('part.test.ts', 'unit', 'n6')]);
    expect(item?.tests?.map(({ file }) => file)).toEqual(['part.test.ts']);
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
