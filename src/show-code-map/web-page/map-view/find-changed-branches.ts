import type { Feature } from '../../../code-map-contract/code-map-schema.ts';
import type { NodeIndex } from '../../../code-map-contract/find-feature-branch.ts';
import { findNestedFeatureBranch } from './nest-feature-parts.ts';

/** The code that the user did not review (S24, S25), on the tree of the page. */
export interface ChangedBranches {
  /** The nodes of new code: the page makes them green. */
  newNodes: Set<string>;
  /** The nodes of changed code that existed: the page makes them blue. No node is in `newNodes` too. */
  changedNodes: Set<string>;
  /**
   * The nodes that the page opens: the path from the root to each marked feature, its branch, and
   * the path to each colored node of the shared code.
   */
  openedNodes: Set<string>;
}

/**
 * The colored nodes and the open branches of the features with the mark `change`:
 * - with `changedModules`: each node of the branch and of the shared code that the feature runs
 *   (`sharedNodes`) whose file is in the list. A file of `newModules` is green, another file is
 *   blue. A file that did not change has no color, also in the branch of a `new` feature;
 * - without the list: each node of the branch of the feature, green for `new` and blue for
 *   `changed`.
 * A node with the two colors is blue: the changes stay blue. The page moves the parts of a feature
 * below its box: the paths come from the tree of the page.
 */
export function findChangedBranches(
  mapIndex: NodeIndex,
  nestedIndex: NodeIndex,
  features: readonly Pick<Feature, 'nodes' | 'change' | 'changedModules' | 'newModules'>[],
): ChangedBranches {
  const newNodes = new Set<string>();
  const changedNodes = new Set<string>();
  const openedNodes = new Set<string>();
  for (const feature of features) {
    if (!feature.change) continue;
    const { highlighted, featureNodes, sharedNodes } = findNestedFeatureBranch(mapIndex, nestedIndex, feature);
    for (const id of highlighted) openedNodes.add(id);
    if (feature.changedModules === undefined) {
      const coloredNodes = feature.change === 'new' ? newNodes : changedNodes;
      for (const id of featureNodes) coloredNodes.add(id);
      continue;
    }
    const changedFiles = new Set(feature.changedModules);
    const newFiles = new Set(feature.newModules);
    /** Adds the node to the set of its color. `false`: the file of the node did not change. */
    const colorNode = (id: string): boolean => {
      const file = nestedIndex.nodeById.get(id)?.file ?? '';
      if (newFiles.has(file)) newNodes.add(id);
      else if (changedFiles.has(file)) changedNodes.add(id);
      else return false;
      return true;
    };
    for (const id of featureNodes) colorNode(id);
    // The shared code is in another branch: the page opens the path to it too.
    for (const id of sharedNodes) {
      if (!colorNode(id)) continue;
      for (let node = nestedIndex.nodeById.get(id); node; node = nestedIndex.parentById.get(node.id)) {
        openedNodes.add(node.id);
      }
    }
  }
  for (const id of changedNodes) newNodes.delete(id);
  return { newNodes, changedNodes, openedNodes };
}

type MarkedFeature = Pick<Feature, 'id' | 'nodes' | 'change' | 'changedModules' | 'newModules'>;

/**
 * The features with a mark that the earlier list of the same tree did not have: a new mark, another
 * mark, or other changed or new files. The page opens their full branches again.
 */
export function findNewlyMarkedFeatures<Item extends MarkedFeature>(
  earlierFeatures: readonly MarkedFeature[],
  features: readonly Item[],
): Item[] {
  const earlierFeatureById = new Map(earlierFeatures.map((feature) => [feature.id, feature]));
  return features.filter((feature) => {
    if (!feature.change) return false;
    const earlierFeature = earlierFeatureById.get(feature.id);
    return (
      earlierFeature?.change !== feature.change ||
      JSON.stringify(earlierFeature.changedModules) !== JSON.stringify(feature.changedModules) ||
      JSON.stringify(earlierFeature.newModules) !== JSON.stringify(feature.newModules)
    );
  });
}
