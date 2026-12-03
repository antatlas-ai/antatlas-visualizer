import type { Feature, TestFile, TreeNode, UnreachedFile } from '../../../code-map-contract/code-map-schema.ts';
import { findFeatureNodes, indexNodes } from '../../../code-map-contract/find-feature-branch.ts';
import { isFunctionWithCode } from '../../../code-map-contract/find-features-to-split.ts';
import { type CoveredFunctionCount, findCoveredFunctions } from './count-covered-functions.ts';

/** The test coverage of a feature on the page (S48). */
export interface FeatureCoverage {
  /**
   * The functions with code in the branch of the feature, with the features below it, and the part of them that the
   * tests run. Absent: the branch has no function with code, or the map has no tests.
   */
  coverage?: CoveredFunctionCount | undefined;
}

/**
 * The features of the page with their test coverage (S48). The functions that the tests run come from the full map,
 * by the rule of the header (S44): a test of a function above a feature also runs the code of the feature. The branch
 * of a feature does not have the shared code that another branch expands: a `repeat` node is not a function with code.
 */
export function addFeatureCoverage<Item extends Pick<Feature, 'nodes'>>(
  root: TreeNode,
  unreached: readonly UnreachedFile[],
  features: readonly Item[],
  tests: readonly TestFile[],
): (Item & FeatureCoverage)[] {
  if (tests.length === 0) return [...features];
  const coveredIds = findCoveredFunctions(root, unreached, tests);
  const index = indexNodes(root);
  const isFunction = (id: string): boolean => {
    const node = index.nodeById.get(id);
    return node !== undefined && isFunctionWithCode(node);
  };
  return features.map((feature) => {
    const functionIds = [...findFeatureNodes(index, feature)].filter(isFunction);
    if (functionIds.length === 0) return feature;
    const coveredCount = functionIds.filter((id) => coveredIds.has(id)).length;
    return { ...feature, coverage: { coveredCount, functionCount: functionIds.length } };
  });
}
