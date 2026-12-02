import type { Feature, TestFile, TestType, TreeNode } from '../../../code-map-contract/code-map-schema.ts';

/** A feature with tests: the test files that call a function of its own code. */
export interface TestedFeature<Item> {
  feature: Item;
  /** The types of the tests, in the order of `TEST_TYPES`. */
  types: TestType[];
  tests: TestFile[];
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

/** «37 unit · 18 integration»: the number of the test files of each type that has tests. */
export function formatTestTypeCounts(tests: readonly Pick<TestFile, 'type'>[]): string {
  return TEST_TYPES.flatMap((type) => {
    const count = tests.filter((test) => test.type === type).length;
    return count > 0 ? [`${count} ${type}`] : [];
  }).join(' · ');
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
