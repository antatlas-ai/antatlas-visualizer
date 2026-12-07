import type { CodeMap } from '../code-map-contract/code-map-schema.ts';
import { findFirstSentence } from '../code-map-contract/find-first-sentence.ts';
import { toOneLineValue } from '../code-map-contract/to-one-line-value.ts';
import {
  type CardContext,
  collectFeatureCard,
  type FeatureCard,
  type FeatureCardMap,
  type FeatureCardReaders,
  formatFeatureCard,
  readCardContext,
} from '../make-feature-card/index.ts';
import { type AdjacentFeature, findAdjacentFeatures } from './find-adjacent-features.ts';
import type { SelectionWay } from './select-task-features.ts';

// The card of a task (S68b): a head, then the card of each selected feature. The full text has at most 8,192 bytes in
// UTF-8. A longer text cuts the third card first, then the second card, then the first card. A card that the context
// of the agent already has, with the same text, becomes one short line (S68c). After the cards, the list of the
// adjacent features (S68g) has at most 1,200 bytes; the same rule of one line applies to it.

/** The largest size of the full text in UTF-8. */
const MAX_TASK_CARD_BYTES = 8192;
/** The smallest limit of one card in a cut: the card keeps its name, its path and its first lines. */
const MIN_FEATURE_CARD_BYTES = 512;
/** The largest size of the list of the adjacent features in UTF-8: a longer list loses its last lines. */
export const MAX_ADJACENT_SECTION_BYTES = 1200;
/** The list of the adjacent features when the context already has the same list. */
const ADJACENT_ABOVE_LINE = 'Adjacent features: the list is above, with no change';

/** The stored map: the cards, and the branch of the map for the head. */
export type TaskCardMap = FeatureCardMap & Pick<CodeMap, 'branch'>;

const WAY_TEXT: Readonly<Record<SelectionWay, string>> = {
  name: 'a name in the prompt',
  model: 'the model',
};

const textEncoder = new TextEncoder();

/**
 * The text of the card of the task, at most 8,192 bytes. An id that the map does not have gives no card.
 * `earlierContexts` are the texts that the agent got before in the same context: a card whose full text or cut text
 * is in one of them becomes the line `<feature>: the card is above, with no change`.
 */
export function makeTaskCard({
  map,
  selection,
  readers,
  earlierContexts = [],
}: {
  map: TaskCardMap;
  selection: { featureIds: readonly string[]; way: SelectionWay };
  readers: FeatureCardReaders;
  earlierContexts?: readonly string[];
}): string {
  const parts: { card: FeatureCard; context: CardContext }[] = [];
  for (const featureId of selection.featureIds) {
    const card = collectFeatureCard(map, featureId);
    if (card !== undefined) parts.push({ card, context: readCardContext(map, card, readers) });
  }
  const head = [
    'AntAtlas card of the task',
    `Map: ${toOneLineValue(map.commit.slice(0, 7))} of ${toOneLineValue(map.branch ?? '(no branch)')} · lines in the working tree`,
    `Features ${parts.length} (${WAY_TEXT[selection.way]})`,
  ].join('\n');
  const isAbove = (text: string) => earlierContexts.some((earlierText) => earlierText.includes(text));
  const aboveLine = (card: FeatureCard) => `${toOneLineValue(card.name)}: the card is above, with no change`;
  // The cut skips a card that is one line already.
  const isLineAbove = parts.map(() => false);
  const texts = parts.map(({ card, context }, index) => {
    const text = formatFeatureCard(card, context);
    if (!isAbove(text)) return text;
    isLineAbove[index] = true;
    return aboveLine(card);
  });
  // The list of the adjacent features stays in the text: the cut below makes only the cards shorter.
  const selectedIds = parts.map(({ card }) => card.id);
  const adjacentList = formatAdjacentFeatures(findAdjacentFeatures(map, selectedIds));
  const adjacentText = adjacentList !== undefined && isAbove(adjacentList) ? ADJACENT_ABOVE_LINE : adjacentList;
  const join = () => [head, ...texts, ...(adjacentText === undefined ? [] : [adjacentText])].join('\n\n');
  for (let index = texts.length - 1; index >= 0; index -= 1) {
    const overBytes = measureBytes(join()) - MAX_TASK_CARD_BYTES;
    if (overBytes <= 0) break;
    const part = parts[index];
    const text = texts[index];
    if (part === undefined || text === undefined || isLineAbove[index]) continue;
    const limit = Math.max(MIN_FEATURE_CARD_BYTES, measureBytes(text) - overBytes);
    const cutText = formatFeatureCard(part.card, part.context, limit);
    texts[index] = isAbove(cutText) ? aboveLine(part.card) : cutText;
  }
  return join();
}

const RELATION_TEXT: Readonly<Record<AdjacentFeature['relation'], string>> = {
  parent: 'parent of',
  caller: 'calls',
  called: 'called by',
};

/**
 * The list `Adjacent features N:`, at most `MAX_ADJACENT_SECTION_BYTES`: the last lines go first. `undefined`: no
 * adjacent feature.
 */
function formatAdjacentFeatures(features: readonly AdjacentFeature[]): string | undefined {
  const lines = features.map((feature) => {
    const description =
      feature.description === undefined ? '(no description)' : toOneLineValue(findFirstSentence(feature.description));
    return (
      `  «${toOneLineValue(feature.name)}» (${RELATION_TEXT[feature.relation]} «${toOneLineValue(feature.selectedName)}»)` +
      ` — ${description} — ${toOneLineValue(feature.mainFile)}`
    );
  });
  const format = () => [`Adjacent features ${lines.length}:`, ...lines].join('\n');
  while (lines.length > 0 && measureBytes(format()) > MAX_ADJACENT_SECTION_BYTES) lines.pop();
  return lines.length === 0 ? undefined : format();
}

function measureBytes(text: string): number {
  return textEncoder.encode(text).length;
}
