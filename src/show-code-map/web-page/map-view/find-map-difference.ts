import type { CodeMap } from '../../../code-map-contract/code-map-schema.ts';

/**
 * How a map from the server is different from the map on the page:
 * - `none`: it is the same map;
 * - `features`: only the commit, the texts and the marks of the features, or the functions that no
 *   code reaches, changed: a review, the names of the namer, or a commit that does not change the tree
 *   (for example, a commit of the docs or of the migrations). The page keeps the view, the selected feature
 *   and the collapsed nodes;
 * - `tree`: the tree or the features changed. The page shows the map from the start.
 */
export type MapDifference = 'none' | 'features' | 'tree';

export function findMapDifference(shownMap: CodeMap, newMap: CodeMap): MapDifference {
  if (JSON.stringify(shownMap) === JSON.stringify(newMap)) return 'none';
  return JSON.stringify(removeChangeableParts(shownMap)) === JSON.stringify(removeChangeableParts(newMap))
    ? 'features'
    : 'tree';
}

/**
 * The map without the parts that the page can change in place: the commit, the texts of the features,
 * the functions that no code reaches (S40c) and the list of the tests (S42a).
 */
function removeChangeableParts({
  branch: _branch,
  commit: _commit,
  unreached: _unreached,
  tests: _tests,
  ...map
}: CodeMap): unknown {
  return {
    ...map,
    features: map.features.map((feature) => ({ id: feature.id, nodes: feature.nodes, parent: feature.parent })),
  };
}
