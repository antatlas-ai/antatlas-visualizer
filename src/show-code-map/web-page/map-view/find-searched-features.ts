import type { Feature, TreeNode } from '../../../code-map-contract/code-map-schema.ts';
import { findBrighterLight, findFileLight, type SearchLight, type SearchLights } from './find-search-lights.ts';

// The boxes and the stations with the light of a search (S31b) or of a read (S39b). The light does not change the
// features or the tree: the page adds a class to the boxes after the layout, and ELK does not
// compute the layout again for each search.

/** The light of each feature: the brightest light of its modules. */
export function findSearchedFeatures(
  features: readonly Pick<Feature, 'id' | 'modules'>[],
  lights: SearchLights,
): Map<string, SearchLight> {
  const lightById = new Map<string, SearchLight>();
  if (!hasLight(lights)) return lightById;
  for (const feature of features) {
    let featureLight: SearchLight | undefined;
    for (const file of feature.modules) {
      const fileLight = findFileLight(lights, file);
      if (fileLight) featureLight = findBrighterLight(featureLight, fileLight);
    }
    if (featureLight) lightById.set(feature.id, featureLight);
  }
  return lightById;
}

/**
 * The light of each box of «Code calls»: the light of its file. The box of a feature also gets the
 * light of the feature: a file in a collapsed branch lights the box of its feature.
 */
export function findSearchedNodes(
  nodes: Iterable<Pick<TreeNode, 'id' | 'file'>>,
  featureLights: ReadonlyMap<string, SearchLight>,
  lights: SearchLights,
): Map<string, SearchLight> {
  const lightById = new Map<string, SearchLight>();
  if (!hasLight(lights)) return lightById;
  for (const node of nodes) {
    const fileLight = findFileLight(lights, node.file);
    const featureLight = featureLights.get(node.id);
    const nodeLight =
      fileLight && featureLight ? findBrighterLight(fileLight, featureLight) : (fileLight ?? featureLight);
    if (nodeLight) lightById.set(node.id, nodeLight);
  }
  return lightById;
}

/** The classes of a light: ` search-light search-light--searching`, or `--trace-<step>`; a read has `--read` too. */
export function formatSearchLightClass(light: SearchLight | undefined): string {
  if (!light) return '';
  const phaseClass = light.kind === 'searching' ? 'searching' : `trace-${light.step}`;
  return ` search-light search-light--${phaseClass}${light.isRead ? ' search-light--read' : ''}`;
}

function hasLight(lights: SearchLights): boolean {
  return lights.files.size > 0;
}
