import type { Feature } from './code-map-schema.ts';

// A large feature without smaller features is hard to read: one box holds all of its code (S32).
// The engine finds the features only from the names of the code, thus it does not find the parts of
// a React page or of a large module. The namer then asks the model to choose the sub-features. The
// update of the map uses the same rule: it runs the namer when a feature needs a split.

/** The fewest modules of a feature that the namer splits. */
export const MIN_MODULES_TO_SPLIT = 15;

/**
 * The features with no feature below them and with `MIN_MODULES_TO_SPLIT` modules or more, in the
 * order of the list. After a split, a large sub-feature is in this list too: the next run of the
 * namer splits it.
 */
export function findFeaturesToSplit(features: readonly Feature[]): Feature[] {
  const parentIds = new Set(features.flatMap((feature) => feature.parent ?? []));
  return features.filter((feature) => !parentIds.has(feature.id) && feature.modules.length >= MIN_MODULES_TO_SPLIT);
}
