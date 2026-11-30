import type { Feature } from '../../../code-map-contract/code-map-schema.ts';
import type { NodeIndex } from '../../../code-map-contract/find-feature-branch.ts';
import { findNestedFeatureBranch } from './nest-feature-parts.ts';

/** The code that the user did not review (S24), on the tree of the page. */
export interface ChangedBranches {
  /** The nodes of new or changed code: the page makes them green. */
  changedNodes: Set<string>;
  /**
   * The nodes that the page opens: the path from the root to each marked feature, its branch, and
   * the path to each green node of the shared code.
   */
  openedNodes: Set<string>;
}

/**
 * The green nodes and the open branches of the features with the mark `change`:
 * - `new`, or `changed` without `changedModules`: each node of the branch of the feature;
 * - `changed` with `changedModules`: each node of the branch and of the shared code that the
 *   feature runs (`sharedNodes`) whose file is in the list.
 * The page moves the parts of a feature below its box: the paths come from the tree of the page.
 */
export function findChangedBranches(
  mapIndex: NodeIndex,
  nestedIndex: NodeIndex,
  features: readonly Pick<Feature, 'nodes' | 'change' | 'changedModules'>[],
): ChangedBranches {
  const changedNodes = new Set<string>();
  const openedNodes = new Set<string>();
  for (const feature of features) {
    if (!feature.change) continue;
    const { highlighted, featureNodes, sharedNodes } = findNestedFeatureBranch(mapIndex, nestedIndex, feature);
    for (const id of highlighted) openedNodes.add(id);
    const changedFiles = feature.change === 'changed' ? feature.changedModules : undefined;
    if (changedFiles === undefined) {
      for (const id of featureNodes) changedNodes.add(id);
      continue;
    }
    const changedFileSet = new Set(changedFiles);
    const isChangedNode = (id: string): boolean => changedFileSet.has(nestedIndex.nodeById.get(id)?.file ?? '');
    for (const id of featureNodes) if (isChangedNode(id)) changedNodes.add(id);
    // The shared code is in another branch: the page opens the path to it too.
    for (const id of sharedNodes) {
      if (!isChangedNode(id)) continue;
      changedNodes.add(id);
      for (let node = nestedIndex.nodeById.get(id); node; node = nestedIndex.parentById.get(node.id)) {
        openedNodes.add(node.id);
      }
    }
  }
  return { changedNodes, openedNodes };
}

type MarkedFeature = Pick<Feature, 'id' | 'nodes' | 'change' | 'changedModules'>;

/**
 * The features with a mark that the earlier list of the same tree did not have: a new mark, another
 * mark, or other changed files. The page opens their full branches again.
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
      JSON.stringify(earlierFeature.changedModules) !== JSON.stringify(feature.changedModules)
    );
  });
}
