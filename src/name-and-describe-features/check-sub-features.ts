import type { Feature } from '../code-map-contract/code-map-schema.ts';
import { indexNodes } from '../code-map-contract/find-feature-branch.ts';
import { countOwnFunctions, MIN_FUNCTIONS_TO_SPLIT } from '../code-map-contract/find-features-to-split.ts';
import type { FeatureMap } from './find-feature-groups.ts';
import { findGroupsToSplit } from './name-features.ts';

// The check of the sub-features (S34): which features of a map the namer splits, at each depth. It
// uses the rules of the namer and does not ask the model.

/**
 * What the namer does with a feature: `needed` — it splits the feature; `no-separate-nodes` — the
 * feature is large, but the model cannot choose 2 sub-features in it (`hasSeparateNodes`);
 * `not-needed` — the feature has fewer than `MIN_FUNCTIONS_TO_SPLIT` functions of its own.
 */
export type SplitNeed = 'needed' | 'no-separate-nodes' | 'not-needed';

export interface FeatureSplitCheck {
  feature: Feature;
  /** The level in the tree of the features: 1 for a feature at the top. */
  level: number;
  /** The functions of the feature without the functions of the features below it (`countOwnFunctions`). */
  ownFunctionCount: number;
  split: SplitNeed;
}

/**
 * The check of each feature of the map, in the order of the tree of the features: a feature, then
 * the features below it.
 */
export function checkSubFeatures(map: FeatureMap): FeatureSplitCheck[] {
  const index = indexNodes(map.root);
  const featureIdsToSplit = new Set(findGroupsToSplit(map).map((group) => group.topFeature.id));
  const featureIds = new Set(map.features.map((feature) => feature.id));
  const childrenByParent = new Map<string | undefined, Feature[]>();
  for (const feature of map.features) {
    // A feature with a parent that is not in the list is at the top: the check shows each feature.
    const parent = feature.parent !== undefined && featureIds.has(feature.parent) ? feature.parent : undefined;
    childrenByParent.set(parent, [...(childrenByParent.get(parent) ?? []), feature]);
  }
  const checks: FeatureSplitCheck[] = [];
  const addChecks = (parent: string | undefined, level: number): void => {
    for (const feature of childrenByParent.get(parent) ?? []) {
      const ownFunctionCount = countOwnFunctions(index, map.features, feature);
      const split: SplitNeed = featureIdsToSplit.has(feature.id)
        ? 'needed'
        : ownFunctionCount >= MIN_FUNCTIONS_TO_SPLIT
          ? 'no-separate-nodes'
          : 'not-needed';
      checks.push({ feature, level, ownFunctionCount, split });
      addChecks(feature.id, level + 1);
    }
  };
  addChecks(undefined, 1);
  return checks;
}
