import type { Edge, Node } from '@xyflow/react';
import type { UnreachedItem } from './add-unreached-branch.ts';
import { computeCoveragePercent, formatCoveragePercent } from './count-covered-functions.ts';
import { groupChildren } from './group-features.ts';
import type { FeatureListItem, MarkedItem } from './list-features.ts';

/** The id of the card of the app: the root of the feature tree. No feature has this id: a feature has the id of a node. */
export const APP_CARD_ID = 'feature-tree-app';

/** With this number of features or more, the groups are closed when the map opens. */
export const MANY_FEATURES = 40;

const CARD_WIDTH = 240;
/** The space between two cards of one column, and between two columns. */
const CARD_SPACE = 16;
const COLUMN_SPACE = 64;
// The text of a card is 212 px wide. A serif character of 15 px is about 7.5 px wide, and a sans
// character of 13 px is about 6.2 px wide. The card shows 2 lines of each, at most.
const TEXT_WIDTH = 212;
const NAME_LINE_CHARACTERS = 27;
const SUMMARY_LINE_CHARACTERS = 33;
const NAME_LINE_HEIGHT = 20;
const SUMMARY_LINE_HEIGHT = 18;
const FOOTER_HEIGHT = 26;
const CARD_PADDING = 24;
const TEXT_SPACE = 4;
// The tags of the footer go to a new line when the line is full (qa of S29b). A character of a tag
// (11 px) is about 6 px wide, and its padding and border are 14 px. A character of the actions
// (12 px) is about 6.6 px wide. A new line of the tags is 20 px high, with a space of 4 px.
const TAG_CHARACTER_WIDTH = 6;
const TAG_EDGE_WIDTH = 14;
const TAG_SPACE = 4;
const ACTIONS_CHARACTER_WIDTH = 6.6;
const ACTIONS_SPACE = 6;
const TAG_LINE_HEIGHT = 24;

/** The data of a card of the feature tree. */
export interface FeatureCardData extends Record<string, unknown> {
  /** `app`: the card of the repo. `feature`: the card of a feature. `unreached`: the functions that no code reaches. */
  kind: 'app' | 'feature' | 'unreached';
  name: string;
  /** The first sentence of the description; for the app, the number of its features; for `unreached`, of its functions. */
  summary: string | undefined;
  /** The number of the features directly below this card. */
  actionCount: number;
  /** The cards below this card are visible. */
  isExpanded: boolean;
  /** The marks of the feature of the card, or of «Not reached». Absent on the card of the app. */
  feature?: MarkedItem;
}

/** The cards and the lines that React Flow draws. */
export interface FeatureTreeLayout {
  nodes: Node<FeatureCardData>[];
  edges: Edge[];
}

/**
 * The positions of the feature tree, from the left to the right: the card of the app, then the
 * features at the top, then the features below them (S29b). A line goes from a feature to each
 * feature whose `parent` it is. The cards below a feature are visible only when `expandedIds` has
 * it. The tree has no nodes of the code. Each level is a column, and a card is in the middle of the
 * cards below it: each feature has one parent, so a general graph layout is not necessary.
 * The card of the functions that no code reaches is below the card of the app, without a line (S40c).
 */
export function layoutFeatureTree(
  features: readonly FeatureListItem[],
  repoName: string,
  expandedIds: ReadonlySet<string>,
  unreachedItem?: UnreachedItem,
): FeatureTreeLayout {
  const childrenById = groupChildren(features);
  const topFeatures = childrenById.get(undefined) ?? [];
  const cards: Node<FeatureCardData>[] = [];
  const links: { source: string; target: string }[] = [];
  // Places a card and the visible cards below it, from the top `top`. Gives the bottom of the space
  // that they take.
  const placeCard = (
    id: string,
    data: FeatureCardData,
    level: number,
    top: number,
    children: FeatureListItem[],
  ): number => {
    const card = createCard(id, data);
    const height = Number(card.style?.height);
    cards.push(card);
    const visibleChildren = data.isExpanded ? children : [];
    let childTop = top;
    const childBoxes: { top: number; bottom: number }[] = [];
    for (const child of visibleChildren) {
      const grandChildren = childrenById.get(child.id) ?? [];
      links.push({ source: id, target: child.id });
      const childCard = cards.length;
      const bottom = placeCard(
        child.id,
        createFeatureData(child, grandChildren, expandedIds),
        level + 1,
        childTop,
        grandChildren,
      );
      const placed = cards[childCard];
      if (placed) childBoxes.push({ top: placed.position.y, bottom: placed.position.y + Number(placed.style?.height) });
      childTop = bottom + CARD_SPACE;
    }
    const firstChild = childBoxes[0];
    const lastChild = childBoxes[childBoxes.length - 1];
    const childrenBottom = childTop - CARD_SPACE;
    // The card is in the middle of the first and the last card below it, or at the top without them.
    const middle = firstChild && lastChild ? (firstChild.top + lastChild.bottom) / 2 : top + height / 2;
    const cardTop = Math.max(top, middle - height / 2);
    card.position = { x: level * (CARD_WIDTH + COLUMN_SPACE), y: cardTop };
    // A card that is higher than the cards below it moves them down to its middle.
    if (firstChild && lastChild && cardTop + height > childrenBottom) {
      const shift = (cardTop + height - childrenBottom) / 2;
      moveCards(cards.slice(cards.indexOf(card) + 1), shift);
      return cardTop + height;
    }
    return Math.max(cardTop + height, childrenBottom);
  };
  placeCard(
    APP_CARD_ID,
    {
      kind: 'app',
      name: repoName,
      summary: `${topFeatures.length} ${topFeatures.length === 1 ? 'feature' : 'features'}`,
      actionCount: topFeatures.length,
      isExpanded: true,
    },
    0,
    0,
    topFeatures,
  );
  if (unreachedItem) {
    // The app is the only card of its column.
    const appCard = cards[0];
    const appBottom = (appCard?.position.y ?? 0) + Number(appCard?.style?.height ?? 0);
    const card = createCard(unreachedItem.id, createUnreachedData(unreachedItem));
    card.position = { x: 0, y: appBottom + CARD_SPACE };
    cards.push(card);
  }
  return {
    nodes: cards,
    edges: links.map((link) => ({ id: formatLineId(link), source: link.source, target: link.target })),
  };
}

function createFeatureData(
  feature: FeatureListItem,
  children: readonly FeatureListItem[],
  expandedIds: ReadonlySet<string>,
): FeatureCardData {
  return {
    kind: 'feature',
    name: feature.name,
    summary: feature.description === undefined ? undefined : findFirstSentence(feature.description),
    actionCount: children.length,
    isExpanded: children.length > 0 && expandedIds.has(feature.id),
    feature,
  };
}

function createUnreachedData(item: UnreachedItem): FeatureCardData {
  return {
    kind: 'unreached',
    name: item.name,
    summary: item.summary,
    actionCount: 0,
    isExpanded: false,
    feature: item,
  };
}

function moveCards(cards: readonly Node<FeatureCardData>[], shift: number): void {
  for (const card of cards) card.position = { x: card.position.x, y: card.position.y + shift };
}

/** The first sentence of a description: the card shows it, and the panel shows all of the text. */
export function findFirstSentence(text: string): string {
  const match = /^.*?[.!?](?=\s|$)/s.exec(text.trim());
  return match ? match[0] : text.trim();
}

/** The features that have features below them: «Expand all» opens them. */
export function listFeatureGroups(features: readonly FeatureListItem[]): Set<string> {
  const childrenById = groupChildren(features);
  return new Set(
    features.filter((feature) => (childrenById.get(feature.id) ?? []).length > 0).map((feature) => feature.id),
  );
}

/**
 * The groups that are open when a map opens: all of them for a small map. For a large map, only
 * the groups above a new, changed or edited feature: its card is visible (S24).
 */
export function findFirstExpandedGroups(features: readonly FeatureListItem[]): Set<string> {
  if (features.length < MANY_FEATURES) return listFeatureGroups(features);
  return findGroupsAbove(features, (feature) => feature.change !== undefined || feature.editedFiles !== undefined);
}

/** The ids of the features above each feature that `isOpenedFor` selects. */
export function findGroupsAbove(
  features: readonly FeatureListItem[],
  isOpenedFor: (feature: FeatureListItem) => boolean,
): Set<string> {
  const parentById = new Map(features.map((feature) => [feature.id, feature.parent]));
  const ids = new Set<string>();
  for (const feature of features.filter(isOpenedFor)) {
    for (let id = parentById.get(feature.id); id !== undefined && !ids.has(id); id = parentById.get(id)) {
      ids.add(id);
    }
  }
  return ids;
}

/** A mark of a feature as a word on its card: the sign, the word and the class of its color. */
export interface FeatureTag {
  sign: string;
  word: string;
  className: string;
  /** The test coverage of the feature in percent: the tag shows a meter in place of the sign (S48). */
  coveragePercent?: number;
}

/** The width of the meter of the test coverage on a tag, and the space between it and the word (S48). */
export const COVERAGE_METER_WIDTH = 28;
const COVERAGE_METER_SPACE = 4;

/**
 * The marks of a feature as tags on its card: new, changed, edited, an old description, and its test coverage (S48).
 * The coverage counts the features below it, thus an open group and a closed group show the same percent.
 */
export function listFeatureTags(feature: MarkedItem | undefined): FeatureTag[] {
  if (!feature) return [];
  const tags: FeatureTag[] = [];
  if (feature.change === 'new') tags.push({ sign: '●', word: 'New', className: 'change-mark--new' });
  if (feature.change === 'changed') tags.push({ sign: '●', word: 'Changed', className: 'change-mark--changed' });
  if (feature.editedFiles) tags.push({ sign: '✎', word: 'Edited', className: 'change-mark--edited' });
  if (feature.isStale) tags.push({ sign: '⚠', word: 'Old description', className: 'feature-tag--stale' });
  if (feature.coverage) {
    const word = formatCoveragePercent(feature.coverage);
    const coveragePercent = computeCoveragePercent(feature.coverage);
    tags.push({ sign: '', word, className: 'feature-tag--coverage', coveragePercent });
  }
  return tags;
}

/** The text of a tag for a screen reader and for its title: «64%» alone does not tell the test coverage. */
export function describeFeatureTag(tag: FeatureTag): string {
  return tag.coveragePercent === undefined ? tag.word : `${tag.word} tested`;
}

/** The width of a tag in px: its text, the meter of the coverage, its padding and its border. */
export function measureTagWidth(tag: FeatureTag, characterWidth: number): number {
  const isMeter = tag.coveragePercent !== undefined;
  const text = isMeter ? tag.word : `${tag.sign} ${tag.word}`;
  return text.length * characterWidth + (isMeter ? COVERAGE_METER_WIDTH + COVERAGE_METER_SPACE : 0) + TAG_EDGE_WIDTH;
}

/** The words of the actions of a card: «4 actions». */
export function formatActionCount(count: number): string {
  return `${count} ${count === 1 ? 'action' : 'actions'}`;
}

/** The type of the card of each kind for React Flow. */
const CARD_TYPES = { app: 'appCard', feature: 'featureCard', unreached: 'unreachedCard' } as const;

function createCard(id: string, data: FeatureCardData): Node<FeatureCardData> {
  return {
    id,
    type: CARD_TYPES[data.kind],
    position: { x: 0, y: 0 },
    data,
    style: { width: CARD_WIDTH, height: computeCardHeight(data) },
  };
}

/** The height of a card: 1 or 2 lines of the name, 0 to 2 lines of the summary, and the footer. */
function computeCardHeight(data: FeatureCardData): number {
  const { kind, name, summary, actionCount } = data;
  const nameLines = Math.min(2, Math.max(1, Math.ceil(name.length / NAME_LINE_CHARACTERS)));
  const summaryLines =
    summary === undefined ? 1 : Math.min(2, Math.max(1, Math.ceil(summary.length / SUMMARY_LINE_CHARACTERS)));
  // The card of the app tells the number of its features in its summary: it has no footer.
  const tags = listFeatureTags(data.feature);
  const hasFooter = kind !== 'app' && (actionCount > 0 || tags.length > 0);
  const footerHeight = FOOTER_HEIGHT + (countTagLines(tags, actionCount) - 1) * TAG_LINE_HEIGHT;
  return (
    CARD_PADDING +
    nameLines * NAME_LINE_HEIGHT +
    TEXT_SPACE +
    summaryLines * SUMMARY_LINE_HEIGHT +
    (hasFooter ? TEXT_SPACE + footerHeight : 0)
  );
}

/**
 * The lines of the footer of a card. The actions are at the right of the first line, or on a line of their
 * own when a tag does not fit next to them (S43a).
 */
function countTagLines(tags: readonly FeatureTag[], actionCount: number): number {
  const actionsWidth =
    actionCount > 0 ? `${formatActionCount(actionCount)} ▸`.length * ACTIONS_CHARACTER_WIDTH + ACTIONS_SPACE : 0;
  const tagWidths = tags.map((tag) => measureTagWidth(tag, TAG_CHARACTER_WIDTH));
  const areActionsBelow = actionsWidth > 0 && tagWidths.some((tagWidth) => tagWidth > TEXT_WIDTH - actionsWidth);
  const lineWidth = areActionsBelow ? TEXT_WIDTH : TEXT_WIDTH - actionsWidth;
  let lines = areActionsBelow ? 2 : 1;
  let usedWidth = 0;
  for (const tagWidth of tagWidths) {
    if (usedWidth > 0 && usedWidth + TAG_SPACE + tagWidth > lineWidth) {
      lines += 1;
      usedWidth = tagWidth;
    } else {
      usedWidth += (usedWidth > 0 ? TAG_SPACE : 0) + tagWidth;
    }
  }
  return lines;
}

function formatLineId(link: { source: string; target: string }): string {
  return `${link.source}-${link.target}`;
}
