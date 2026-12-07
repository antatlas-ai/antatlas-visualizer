// ◆ Make the card of a feature (S62a): what a coding agent must know about one feature before a task. This file is
// the only entrance of the feature.

import type { DiffPartsReader } from '../code-map-contract/shift-function-ranges.ts';
import { type CardMap, collectFeatureCard } from './collect-feature-card.ts';
import { type CurrentLinesMap, findCurrentLines } from './find-current-lines.ts';
import { formatFeatureCard } from './format-feature-card.ts';

export {
  type CardFunction,
  collectFeatureCard,
  type FeatureCard,
  type OutsideCaller,
  type OwnFunction,
} from './collect-feature-card.ts';
export { type CurrentLines, type FunctionLines, findCurrentLines } from './find-current-lines.ts';
export { type FoundFeature, findFeaturesByName } from './find-features-by-name.ts';
export { formatFeatureCard } from './format-feature-card.ts';
export {
  makeShownFeatureCard,
  type ShownCardMap,
  type ShownFeatureCardRequest,
  type ShownFeatureCardResult,
} from './make-shown-feature-card.ts';

/** The stored map: the code that calls it reads `.antatlas/map.json`. */
export type FeatureCardMap = CardMap & CurrentLinesMap;

/**
 * The short text of the card of the feature with this id (S62b), with the current lines of its functions:
 * `readDiffParts` gives the parts of the diff from the commit of the map to the working tree. `undefined`: the map has
 * no feature with this id.
 */
export function makeFeatureCard(
  map: FeatureCardMap,
  featureId: string,
  readDiffParts: DiffPartsReader,
): string | undefined {
  const card = collectFeatureCard(map, featureId);
  if (card === undefined) return undefined;
  return formatFeatureCard(card, findCurrentLines(map, card, readDiffParts));
}
