import type { Feature } from './code-map-schema.ts';
import { findFeatureNodes, findFeaturesBelow, type NodeIndex } from './find-feature-branch.ts';
import type { FunctionCall } from './find-function-callers.ts';

// The feature of each node of the map (S53, S56a), and the feature of a call (S57a): the panel «Changes» of the
// page finds the features that call a changed function with them, and the report of the impact of a function finds
// the features of its callers. No `node:` modules: the page and the server can use this file.

/** A feature with only the fields that `findNodeFeatures` reads. */
type NodeOwnerFeature = Pick<Feature, 'id' | 'parent' | 'nodes'>;

/** The feature of each node: the feature whose own nodes (without the features below it) hold the node. */
export function findNodeFeatures(index: NodeIndex, features: readonly NodeOwnerFeature[]): Map<string, string> {
  const featureByNode = new Map<string, string>();
  for (const feature of features) {
    const belowIds = findFeaturesBelow(features, feature.id);
    const belowNodes = new Set(features.filter(({ id }) => belowIds.has(id)).flatMap(({ nodes }) => nodes));
    for (const id of findFeatureNodes(index, feature, belowNodes)) featureByNode.set(id, feature.id);
  }
  return featureByNode;
}

/**
 * The id of the feature that makes a call (S57a): the one rule for the feature of a call. A `repeat` or a
 * `recursion` node has its own feature: it can be a part of another feature than its caller node. The expanded node
 * can be a feature itself: the call is in the feature of its caller. `undefined`: the call is in no feature.
 */
export function findCallFeature(
  featureByNode: ReadonlyMap<string, string>,
  { call, caller }: Pick<FunctionCall, 'call' | 'caller'>,
): string | undefined {
  return featureByNode.get(call.mark === undefined ? caller.id : call.id);
}
