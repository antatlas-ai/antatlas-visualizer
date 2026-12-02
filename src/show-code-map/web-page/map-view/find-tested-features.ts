import type { Feature, TestFile, TestType, TreeNode } from '../../../code-map-contract/code-map-schema.ts';
import { indexNodes } from '../../../code-map-contract/find-feature-branch.ts';

/** A feature with tests: the test files that call a function of its own code. */
export interface TestedFeature<Item> {
  feature: Item;
  /** The types of the tests, in the order of `TEST_TYPES`. */
  types: TestType[];
  tests: TestFile[];
}

/** A test file that calls functions of a feature. */
export interface FeatureTest extends Pick<TestFile, 'file' | 'type'> {
  /** The name of the file on the page (`findTestFileNames`). */
  name: string;
  /** The functions of the feature that the test calls itself, without the features below it. */
  functions: readonly Pick<TreeNode, 'id' | 'name'>[];
}

/** The tests of a feature on the page (S43a). */
export interface FeatureTests {
  /** The tests that call the own functions of the feature. Absent: none. */
  tests?: readonly FeatureTest[] | undefined;
  /** The number of the test files that call functions of the features below it. Absent: none. */
  testCountBelow?: number | undefined;
}

export interface TestedFeatures<Item> {
  /** The features with tests, in the order of `features`. */
  testedFeatures: TestedFeature<Item>[];
  /** The tests that call no function of a feature. */
  otherTests: TestFile[];
}

/** The types of the tests, in the order of the page. */
export const TEST_TYPES: readonly TestType[] = ['unit', 'integration', 'e2e'];

/**
 * The features with tests (S42b). A function belongs to its nearest feature: a feature above it does not
 * get its tests, else a test of one function covers each feature up to the top.
 */
export function findTestedFeatures<Item extends Pick<Feature, 'id' | 'nodes'>>(
  root: TreeNode,
  features: readonly Item[],
  tests: readonly TestFile[],
): TestedFeatures<Item> {
  const featureIdByNodeId = findNearestFeatures(root, features);
  const testsByFeatureId = new Map<string, TestFile[]>();
  const otherTests: TestFile[] = [];
  for (const test of tests) {
    const featureIds = new Set(test.nodes.flatMap((nodeId) => featureIdByNodeId.get(nodeId) ?? []));
    if (featureIds.size === 0) otherTests.push(test);
    for (const id of featureIds) testsByFeatureId.set(id, [...(testsByFeatureId.get(id) ?? []), test]);
  }
  const testedFeatures = features.flatMap((feature) => {
    const featureTests = testsByFeatureId.get(feature.id);
    if (!featureTests) return [];
    const types = TEST_TYPES.filter((type) => featureTests.some((test) => test.type === type));
    return [{ feature, types, tests: featureTests }];
  });
  return { testedFeatures, otherTests };
}

/**
 * The features of the page with their tests (S43a): the same items when no test calls a function of
 * them. A function belongs to its nearest feature, as in `findTestedFeatures`.
 */
export function addFeatureTests<Item extends Pick<Feature, 'id' | 'nodes' | 'parent'>>(
  root: TreeNode,
  features: readonly Item[],
  tests: readonly TestFile[],
): (Item & FeatureTests)[] {
  const { testedFeatures } = findTestedFeatures(root, features, tests);
  const featureIdByNodeId = findNearestFeatures(root, features);
  const nodeById = indexNodes(root).nodeById;
  const fileNames = findTestFileNames(tests);
  const testsById = new Map(
    testedFeatures.map(({ feature, tests: featureTests }) => [
      feature.id,
      featureTests.map(({ file, type, nodes }): FeatureTest => {
        const functions = nodes.flatMap((id) => {
          const node = featureIdByNodeId.get(id) === feature.id ? nodeById.get(id) : undefined;
          return node ? [{ id, name: node.name }] : [];
        });
        return { file, type, name: fileNames.get(file) ?? file, functions };
      }),
    ]),
  );
  const filesBelowById = findTestFilesBelow(features, testsById);
  return features.map((feature) => {
    const featureTests = testsById.get(feature.id);
    const testCountBelow = filesBelowById.get(feature.id)?.size;
    return {
      ...feature,
      ...(featureTests && { tests: featureTests }),
      ...(testCountBelow !== undefined && { testCountBelow }),
    };
  });
}

/** The names of the test files that call a function, by the id of its node: the box of the function shows them. */
export function findTestNames(tests: readonly TestFile[]): ReadonlyMap<string, readonly string[]> {
  const fileNames = findTestFileNames(tests);
  const namesByNodeId = new Map<string, string[]>();
  for (const { file, nodes } of tests) {
    for (const nodeId of nodes) {
      namesByNodeId.set(nodeId, [...(namesByNodeId.get(nodeId) ?? []), fileNames.get(file) ?? file]);
    }
  }
  return namesByNodeId;
}

/**
 * The words of the tests of a feature: «2 tests». A closed group also counts the tests of the features
 * below it: «1 test · 22 below», «22 tests below». Absent: no test.
 */
export function formatTestCount(
  { tests = [], testCountBelow }: FeatureTests,
  isClosedGroup: boolean,
): string | undefined {
  const countBelow = isClosedGroup ? (testCountBelow ?? 0) : 0;
  if (tests.length === 0) return countBelow > 0 ? `${formatTests(countBelow)} below` : undefined;
  return countBelow > 0 ? `${formatTests(tests.length)} · ${countBelow} below` : formatTests(tests.length);
}

/** «37 unit · 18 integration»: the number of the test files of each type that has tests. */
export function formatTestTypeCounts(tests: readonly Pick<TestFile, 'type'>[]): string {
  return TEST_TYPES.flatMap((type) => {
    const count = tests.filter((test) => test.type === type).length;
    return count > 0 ? [`${count} ${type}`] : [];
  }).join(' · ');
}

/** «1 test», «2 tests». */
export function formatTests(count: number): string {
  return `${count} ${count === 1 ? 'test' : 'tests'}`;
}

/** The name of each test file on the page: without its folder, but with it when two files have the same name. */
function findTestFileNames(tests: readonly Pick<TestFile, 'file'>[]): ReadonlyMap<string, string> {
  const findName = (file: string): string => file.slice(file.lastIndexOf('/') + 1);
  const counts = new Map<string, number>();
  for (const { file } of tests) counts.set(findName(file), (counts.get(findName(file)) ?? 0) + 1);
  return new Map(tests.map(({ file }) => [file, counts.get(findName(file)) === 1 ? findName(file) : file]));
}

/** The test files of the features below each feature. A test of two of them counts one time. */
function findTestFilesBelow(
  features: readonly Pick<Feature, 'id' | 'parent'>[],
  testsById: ReadonlyMap<string, readonly FeatureTest[]>,
): ReadonlyMap<string, ReadonlySet<string>> {
  const parentById = new Map(features.map(({ id, parent }) => [id, parent]));
  const filesById = new Map<string, Set<string>>();
  for (const [featureId, tests] of testsById) {
    for (let id = parentById.get(featureId); id !== undefined; id = parentById.get(id)) {
      const files = filesById.get(id) ?? new Set();
      for (const { file } of tests) files.add(file);
      filesById.set(id, files);
    }
  }
  return filesById;
}

/** The id of the nearest feature of each node: the node is the feature node, a part of it, or below one of them. */
function findNearestFeatures(
  root: TreeNode,
  features: readonly Pick<Feature, 'id' | 'nodes'>[],
): ReadonlyMap<string, string> {
  const startFeatureIds = new Map<string, string>();
  for (const { id, nodes } of features) for (const nodeId of nodes) startFeatureIds.set(nodeId, id);
  // A part can be a feature of its own: that feature is nearer.
  for (const { id } of features) startFeatureIds.set(id, id);
  const featureIdByNodeId = new Map<string, string>();
  const visit = (node: TreeNode, featureIdAbove: string | undefined): void => {
    const featureId = startFeatureIds.get(node.id) ?? featureIdAbove;
    if (featureId !== undefined) featureIdByNodeId.set(node.id, featureId);
    for (const child of node.children) visit(child, featureId);
  };
  visit(root, undefined);
  return featureIdByNodeId;
}
