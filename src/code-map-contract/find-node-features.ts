import type { Feature } from './code-map-schema.ts';
import { findFeatureNodes, findFeaturesBelow, type NodeIndex } from './find-feature-branch.ts';

// The feature of each node of the map (S53, S56a): the panel «Changes» of the page finds the features that call a
// changed function with it. No `node:` modules: the page and the server can use this file.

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
