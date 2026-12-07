import { findFeaturePath, type PathFeature } from './collect-feature-card.ts';

// The command `card` (S62c) finds the feature of `--feature`: the id of a feature, or its exact name. Two features
// can have one name below different parents: then the person gives the id.

/** A feature with the id or the name: its id, and the names from the top feature down to it. */
export interface FoundFeature {
  id: string;
  /** The names of the features from the top feature down to this feature. The last name is the name of the feature. */
  path: string[];
}

/**
 * The feature whose `id` is the value. When no id is the value: each feature whose `name` is the value exactly, in the
 * order of the map. An empty list: no feature has the id or the name.
 */
export function findFeaturesByName(map: { features: readonly PathFeature[] }, nameOrId: string): FoundFeature[] {
  const featureById = new Map(map.features.map((feature) => [feature.id, feature]));
  const featureWithId = featureById.get(nameOrId);
  const features = featureWithId ? [featureWithId] : map.features.filter(({ name }) => name === nameOrId);
  return features.map((feature) => ({ id: feature.id, path: findFeaturePath(featureById, feature) }));
}
