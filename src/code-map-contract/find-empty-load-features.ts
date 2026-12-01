import type { CodeMap, Feature, TreeNode } from './code-map-schema.ts';
import { indexNodes, type NodeIndex } from './find-feature-branch.ts';
import { countOwnFunctions, findOwnFeatureNodes, isFunctionWithCode } from './find-features-to-split.ts';

// A feature on the load of a module without code of its own (S35). An entry of the feature file with
// only `file` finds the load of the module. The load holds only the top-level code of the module. At
// the top of the tree, the parts give the work to the feature: the entry file calls the module.
// Deeper, a function of the parent module calls the module (`runMapUpdate` → `updateMap`). Then the
// load gets no parts and no function, and the rule of the size cannot split the feature. The namer
// moves the entry of such a feature to the main call into its module, and the update of the map runs
// the namer for it.

/** A feature on a load without code of its own, and the main call into its module. */
export interface EmptyLoadFeature {
  feature: Feature;
  /**
   * The call of a function of the file of the load from another file, in the code of the feature
   * above, that is not a feature. Of two calls, the call with the larger branch. Absent when the code
   * has no such call: each function of the module is a feature already, or the module has none.
   */
  mainCall: TreeNode | undefined;
}

/**
 * The features on the load of a file with no parts and no function of their own, in the order of the
 * list. The code of the feature above is the code of its branch without the features below it; for a
 * feature at the top, it is the code outside each feature.
 */
export function findEmptyLoadFeatures(map: Pick<CodeMap, 'root' | 'features'>): EmptyLoadFeature[] {
  const index = indexNodes(map.root);
  const featureById = new Map(map.features.map((feature) => [feature.id, feature]));
  return map.features.flatMap((feature) => {
    const load = index.nodeById.get(feature.id);
    if (load?.kind !== 'file' || feature.nodes.length > 1) return [];
    if (countOwnFunctions(index, map.features, feature) > 0) return [];
    const parent = feature.parent === undefined ? undefined : featureById.get(feature.parent);
    const codeAbove = parent
      ? findOwnFeatureNodes(index, map.features, parent)
      : findNodesOutsideFeatures(index, map.features);
    return [{ feature, mainCall: findMainCall(index, codeAbove, load.file, featureById) }];
  });
}

/** The call into the module of `file` with the largest branch, in the order of the tree for two of one size. */
function findMainCall(
  index: NodeIndex,
  codeAbove: ReadonlySet<string>,
  file: string,
  featureById: ReadonlyMap<string, Feature>,
): TreeNode | undefined {
  let mainCall: TreeNode | undefined;
  let mainCallSize = 0;
  for (const id of codeAbove) {
    const node = index.nodeById.get(id);
    const caller = index.parentById.get(id);
    if (!node || !caller || node.file !== file || caller.file === file) continue;
    if (featureById.has(id) || !isFunctionWithCode(node)) continue;
    const size = countBranchNodes(node);
    if (size > mainCallSize) {
      mainCall = node;
      mainCallSize = size;
    }
  }
  return mainCall;
}

/** The ids of the nodes that are in the branch of no feature, in the order of the tree. */
function findNodesOutsideFeatures(index: NodeIndex, features: readonly Feature[]): Set<string> {
  const nodesInFeatures = new Set(features.flatMap((feature) => [...findOwnFeatureNodes(index, features, feature)]));
  return new Set([...index.nodeById.keys()].filter((id) => !nodesInFeatures.has(id)));
}

function countBranchNodes(node: TreeNode): number {
  return node.children.reduce((count, child) => count + countBranchNodes(child), 1);
}
