import type { Feature } from '../code-map-contract/code-map-schema.ts';
import { indexNodes } from '../code-map-contract/find-feature-branch.ts';
import { collectFeatureCard, type FeatureCard } from '../make-feature-card/index.ts';

// The adjacent features of the selected features of a task (S68g): the parent feature, the features that call a
// selected feature and the features that a selected feature calls. A task often touches them too: the agent then
// knows their names, their descriptions and their main files without a search. The calls come from the card of each
// selected feature (`collectFeatureCard`): the list has the same calls as the cards above it.

/** The largest number of adjacent features. */
export const MAX_ADJACENT_FEATURES = 8;

/** How an adjacent feature touches a selected feature: its parent, a caller of it, or a feature that it calls. */
export type AdjacentRelation = 'parent' | 'caller' | 'called';

/** A feature next to the selected features. */
export interface AdjacentFeature {
  id: string;
  name: string;
  relation: AdjacentRelation;
  /** The name of the selected feature with the most calls of this relation (for a parent: its child). */
  selectedName: string;
  /** The number of the pairs of a caller and a called function between this feature and the selected features. */
  callCount: number;
  description?: string;
  /** The file of the feature node. */
  mainFile: string;
}

/** The parts of the map that the list reads. */
export type AdjacentFeatureMap = Parameters<typeof collectFeatureCard>[0];

/**
 * The adjacent features of the selected features, at most 8: the parents in the order of the selection, then the
 * callers, then the called features; in a group, the feature with more calls first. A selected feature and a feature
 * that an earlier group has already are not in the list. An id that the map does not have gives no feature.
 */
export function findAdjacentFeatures(map: AdjacentFeatureMap, featureIds: readonly string[]): AdjacentFeature[] {
  const featureById = new Map(map.features.map((feature) => [feature.id, feature]));
  const selectedIds = new Set(featureIds);
  const cards = featureIds.flatMap((featureId) => collectFeatureCard(map, featureId) ?? []);
  const nodeById = indexNodes(map.root).nodeById;
  const found = new Map<string, AdjacentFeature>();
  const add = (feature: Feature, relation: AdjacentRelation, selectedName: string, callCount: number) => {
    if (selectedIds.has(feature.id) || found.has(feature.id)) return;
    found.set(feature.id, {
      id: feature.id,
      name: feature.name,
      relation,
      selectedName,
      callCount,
      ...(feature.description !== undefined && { description: feature.description }),
      mainFile: nodeById.get(feature.id)?.file ?? feature.modules[0] ?? '',
    });
  };
  for (const card of cards) {
    const parentId = featureById.get(card.id)?.parent;
    const parent = parentId === undefined ? undefined : featureById.get(parentId);
    if (parent !== undefined) add(parent, 'parent', card.name, 0);
  }
  const findFeature = (name: string) => findFeatureByName(map.features, name, selectedIds);
  for (const group of [
    countCalls(cards, 'caller', (card) => card.callers.map(({ featureName }) => featureName)),
    countCalls(cards, 'called', (card) => card.calledFeatures.map(({ featureName }) => featureName)),
  ]) {
    for (const { featureName, relation, selectedName, callCount } of group) {
      const feature = findFeature(featureName);
      if (feature !== undefined) add(feature, relation, selectedName, callCount);
    }
  }
  return [...found.values()].slice(0, MAX_ADJACENT_FEATURES);
}

interface CallCount {
  featureName: string;
  relation: AdjacentRelation;
  selectedName: string;
  callCount: number;
}

/**
 * The number of the calls of each other feature with the selected features, the most calls first; equal numbers keep
 * the first order. `selectedName` is the selected feature with the most calls of the other feature.
 */
function countCalls(
  cards: readonly FeatureCard[],
  relation: AdjacentRelation,
  listFeatureNames: (card: FeatureCard) => string[],
): CallCount[] {
  const countByName = new Map<string, { total: number; bySelected: Map<string, number> }>();
  for (const card of cards) {
    for (const featureName of listFeatureNames(card)) {
      const count = countByName.get(featureName) ?? { total: 0, bySelected: new Map<string, number>() };
      count.total += 1;
      count.bySelected.set(card.name, (count.bySelected.get(card.name) ?? 0) + 1);
      countByName.set(featureName, count);
    }
  }
  return [...countByName.entries()]
    .map(([featureName, { total, bySelected }]) => ({
      featureName,
      relation,
      selectedName: [...bySelected.entries()].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0],
      callCount: total,
    }))
    .sort((first, second) => second.callCount - first.callCount);
}

/**
 * The feature with this name. The card names the features of the calls only by name: when more features have the
 * name, the first one in the order of the map that is not selected.
 */
function findFeatureByName(
  features: readonly Feature[],
  name: string,
  selectedIds: ReadonlySet<string>,
): Feature | undefined {
  const named = features.filter((feature) => feature.name === name);
  return named.find(({ id }) => !selectedIds.has(id)) ?? named[0];
}
