import type { CodeMap } from '../code-map-contract/code-map-schema.ts';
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
import type { SelectionWay } from './select-task-features.ts';

// The card of a task (S68b): a head, then the card of each selected feature. The full text has at most 8,192 bytes in
// UTF-8. A longer text cuts the third card first, then the second card, then the first card.

/** The largest size of the full text in UTF-8. */
const MAX_TASK_CARD_BYTES = 8192;
/** The smallest limit of one card in a cut: the card keeps its name, its path and its first lines. */
const MIN_FEATURE_CARD_BYTES = 512;

/** The stored map: the cards, and the branch of the map for the head. */
export type TaskCardMap = FeatureCardMap & Pick<CodeMap, 'branch'>;

const WAY_TEXT: Readonly<Record<SelectionWay, string>> = {
  name: 'a name in the prompt',
  model: 'the model',
};

const textEncoder = new TextEncoder();

/** The text of the card of the task, at most 8,192 bytes. An id that the map does not have gives no card. */
export function makeTaskCard({
  map,
  selection,
  readers,
}: {
  map: TaskCardMap;
  selection: { featureIds: readonly string[]; way: SelectionWay };
  readers: FeatureCardReaders;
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
  const texts = parts.map(({ card, context }) => formatFeatureCard(card, context));
  const join = () => [head, ...texts].join('\n\n');
  for (let index = texts.length - 1; index >= 0; index -= 1) {
    const overBytes = measureBytes(join()) - MAX_TASK_CARD_BYTES;
    if (overBytes <= 0) break;
    const part = parts[index];
    const text = texts[index];
    if (part === undefined || text === undefined) continue;
    const limit = Math.max(MIN_FEATURE_CARD_BYTES, measureBytes(text) - overBytes);
    texts[index] = formatFeatureCard(part.card, part.context, limit);
  }
  return join();
}

function measureBytes(text: string): number {
  return textEncoder.encode(text).length;
}
