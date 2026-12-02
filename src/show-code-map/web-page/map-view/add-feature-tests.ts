import type { Feature, TestFile, TestType, TreeNode } from '../../../code-map-contract/code-map-schema.ts';
import { indexNodes } from '../../../code-map-contract/find-feature-branch.ts';

/** A function of the map that a test calls itself. */
export type TestedFunction = Pick<TreeNode, 'id' | 'name'>;

/** A test file that calls functions of a feature. */
export interface FeatureTest extends Pick<TestFile, 'file' | 'type'> {
  /** The name of the file on the page (`findTestFileNames`). */
  name: string;
  /** The functions of the feature that the test calls itself, without the features below it. */
  functions: readonly TestedFunction[];
}

/** The tests of a feature on the page (S43a). */
export interface FeatureTests {
  /** The tests that call the own functions of the feature. Absent: none. */
  tests?: readonly FeatureTest[] | undefined;
  /** The number of the test files that call functions of the features below it. Absent: none. */
  testCountBelow?: number | undefined;
  /** The selected test calls functions of the feature (S43b). */
  isCovered?: boolean | undefined;
}

/** The types of the tests, in the order of the page. */
export const TEST_TYPES: readonly TestType[] = ['unit', 'integration', 'e2e'];

/**
 * The features of the page with their tests (S43a). A function belongs to its nearest feature: a feature
 * above it does not get its tests, else a test of one function covers each feature up to the top (S42b).
 */
export function addFeatureTests<Item extends Pick<Feature, 'id' | 'nodes' | 'parent'>>(
  root: TreeNode,
  features: readonly Item[],
  tests: readonly TestFile[],
): (Item & FeatureTests)[] {
  const testsById = findTestsOfFeatures(root, features, tests);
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

/** The tests of the own code of each feature, in the order of `tests`. */
function findTestsOfFeatures(
  root: TreeNode,
  features: readonly Pick<Feature, 'id' | 'nodes'>[],
  tests: readonly TestFile[],
): ReadonlyMap<string, readonly FeatureTest[]> {
  const featureIdByNodeId = findNearestFeatures(root, features);
  const { nodeById } = indexNodes(root);
  const fileNames = findTestFileNames(tests);
  const testsById = new Map<string, FeatureTest[]>();
  for (const { file, type, nodes } of tests) {
    const functionsById = new Map<string, TestedFunction[]>();
    for (const id of nodes) {
      const featureId = featureIdByNodeId.get(id);
      const node = nodeById.get(id);
      if (featureId === undefined || !node) continue;
      functionsById.set(featureId, [...(functionsById.get(featureId) ?? []), { id, name: node.name }]);
    }
    for (const [featureId, functions] of functionsById) {
      const test: FeatureTest = { file, type, name: fileNames.get(file) ?? file, functions };
      testsById.set(featureId, [...(testsById.get(featureId) ?? []), test]);
    }
  }
  return testsById;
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
export function findTestFileNames(tests: readonly Pick<TestFile, 'file'>[]): ReadonlyMap<string, string> {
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
