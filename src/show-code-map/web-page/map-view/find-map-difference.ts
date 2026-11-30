import type { CodeMap } from '../../../code-map-contract/code-map-schema.ts';

/**
 * How a map from the server is different from the map on the page:
 * - `none`: it is the same map;
 * - `features`: only the texts and the marks of the features changed (a review, or the names of
 *   the namer at the same commit). The page keeps the view, the selected feature and the
 *   collapsed nodes;
 * - `tree`: the tree or the features changed. The page shows the map from the start.
 */
export type MapDifference = 'none' | 'features' | 'tree';

export function findMapDifference(shownMap: CodeMap, newMap: CodeMap): MapDifference {
  if (JSON.stringify(shownMap) === JSON.stringify(newMap)) return 'none';
  return JSON.stringify(removeFeatureTexts(shownMap)) === JSON.stringify(removeFeatureTexts(newMap))
    ? 'features'
    : 'tree';
}

/** The map without the parts of the features that the page can change in place. */
function removeFeatureTexts(map: CodeMap): unknown {
  return {
    ...map,
    features: map.features.map((feature) => ({ id: feature.id, nodes: feature.nodes, parent: feature.parent })),
  };
}
