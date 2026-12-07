// ◆ Make the card of a feature (S62a): what a coding agent must know about one feature before a task. This file is
// the only entrance of the feature.

import { type CardMap, collectFeatureCard } from './collect-feature-card.ts';
import type { CurrentLinesMap } from './find-current-lines.ts';
import { formatFeatureCard } from './format-feature-card.ts';
import { type FeatureCardReaders, readCardContext } from './read-card-context.ts';

export {
  type CalledFeature,
  type CardFiles,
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
export { type CardCommit, type CardContext, type FeatureCardReaders, readCardContext } from './read-card-context.ts';

/** The stored map: the code that calls it reads `.antatlas/map.json`. */
export type FeatureCardMap = CardMap & CurrentLinesMap;

/**
 * The short text of the card of the feature with this id (S62b, S68a). The entry point gives the readers: the parts
 * of the diff from the commit of the map to the working tree (the current lines), the last commits, the uncommitted
 * files and the command of the tests. `undefined`: the map has no feature with this id, and no reader runs.
 */
export function makeFeatureCard(
  map: FeatureCardMap,
  featureId: string,
  readers: FeatureCardReaders,
): string | undefined {
  const card = collectFeatureCard(map, featureId);
  if (card === undefined) return undefined;
  return formatFeatureCard(card, readCardContext(map, card, readers));
}
