import type { Edge, Node } from '@xyflow/react';
import { groupChildren } from './group-features.ts';
import type { FeatureListItem } from './list-features.ts';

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
const NAME_LINE_CHARACTERS = 27;
const SUMMARY_LINE_CHARACTERS = 33;
const NAME_LINE_HEIGHT = 20;
const SUMMARY_LINE_HEIGHT = 18;
const FOOTER_HEIGHT = 26;
const CARD_PADDING = 24;
const TEXT_SPACE = 4;

/** The data of a card of the feature tree. */
export interface FeatureCardData extends Record<string, unknown> {
  /** `app`: the card of the repo. `feature`: the card of a feature. */
  kind: 'app' | 'feature';
  name: string;
  /** The first sentence of the description; for the app, the number of its features. */
  summary: string | undefined;
  /** The number of the features directly below this card. */
  actionCount: number;
  /** The cards below this card are visible. */
  isExpanded: boolean;
  /** The feature of the card, with its marks. Absent on the card of the app. */
  feature?: FeatureListItem;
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
 */
export function layoutFeatureTree(
  features: readonly FeatureListItem[],
  repoName: string,
  expandedIds: ReadonlySet<string>,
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

/** The card of the feature shows its marks as tags: new, changed, edited, or an old description. */
export function hasFeatureTags(feature: FeatureListItem | undefined): boolean {
  return (
    feature !== undefined &&
    (feature.change !== undefined || feature.editedFiles !== undefined || feature.isStale === true)
  );
}

function createCard(id: string, data: FeatureCardData): Node<FeatureCardData> {
  return {
    id,
    type: data.kind === 'app' ? 'appCard' : 'featureCard',
    position: { x: 0, y: 0 },
    data,
    style: { width: CARD_WIDTH, height: computeCardHeight(data) },
  };
}

/** The height of a card: 1 or 2 lines of the name, 0 to 2 lines of the summary, and the footer. */
function computeCardHeight({ kind, name, summary, actionCount, feature }: FeatureCardData): number {
  const nameLines = Math.min(2, Math.max(1, Math.ceil(name.length / NAME_LINE_CHARACTERS)));
  const summaryLines =
    summary === undefined ? 1 : Math.min(2, Math.max(1, Math.ceil(summary.length / SUMMARY_LINE_CHARACTERS)));
  // The card of the app tells the number of its features in its summary: it has no footer.
  const hasFooter = kind === 'feature' && (actionCount > 0 || hasFeatureTags(feature));
  return (
    CARD_PADDING +
    nameLines * NAME_LINE_HEIGHT +
    TEXT_SPACE +
    summaryLines * SUMMARY_LINE_HEIGHT +
    (hasFooter ? TEXT_SPACE + FOOTER_HEIGHT : 0)
  );
}

function formatLineId(link: { source: string; target: string }): string {
  return `${link.source}-${link.target}`;
}
