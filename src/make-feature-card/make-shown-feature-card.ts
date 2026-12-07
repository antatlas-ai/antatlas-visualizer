import { type CodeMap, isSameFileList, listMapEntries } from '../code-map-contract/code-map-schema.ts';
import type { DiffPartsReader } from '../code-map-contract/shift-function-ranges.ts';
import { type CardMap, collectFeatureCard } from './collect-feature-card.ts';
import { type CurrentLinesMap, findCurrentLines } from './find-current-lines.ts';
import { formatFeatureCard } from './format-feature-card.ts';

/** The stored map, with its entry files: the page tells the map that it shows by its commit and its entry files. */
export type ShownCardMap = CardMap & CurrentLinesMap & Pick<CodeMap, 'entry' | 'entries'>;

/** The feature of the panel of the page, in the map that the page shows (S62d). */
export interface ShownFeatureCardRequest {
  /** The stored map. `undefined`: the repo has no stored map now. */
  map: ShownCardMap | undefined;
  /** The commit of the map that the page shows. */
  commit: string;
  /** The entry files of the map that the page shows. */
  entries: readonly string[];
  featureId: string;
  /** The parts of the diff from the commit of the map to the working tree, for one file. */
  readDiffParts: DiffPartsReader;
}

/**
 * The text of the card, or why the server cannot give it. `isMapChanged`: the page shows another map, and must load
 * the stored map again.
 */
export type ShownFeatureCardResult = { text: string } | { problem: string; isMapChanged: boolean };

/**
 * The card of the feature that the page shows in its panel: the button «Copy for the agent» (S62d). The ids of the
 * nodes come from the map that the page shows: no stored map, another commit or other entry files → `isMapChanged`.
 * A pure function: the caller reads the stored map.
 */
export function makeShownFeatureCard({
  map,
  commit,
  entries,
  featureId,
  readDiffParts,
}: ShownFeatureCardRequest): ShownFeatureCardResult {
  if (map === undefined || map.commit !== commit || !isSameFileList(listMapEntries(map), entries)) {
    return { problem: 'The stored map changed after the page loaded it. Reload the page.', isMapChanged: true };
  }
  const card = collectFeatureCard(map, featureId);
  if (card === undefined) {
    return { problem: `The stored map has no feature with the id ${featureId}.`, isMapChanged: false };
  }
  return { text: formatFeatureCard(card, findCurrentLines(map, card, readDiffParts)) };
}
