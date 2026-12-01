import type { NamedFeature } from '../analysed-repo/feature-file-schema.ts';
import { findNamedFeatureNode } from '../analysed-repo/find-named-feature-node.ts';
import type { TreeNode } from '../code-map-contract/code-map-schema.ts';
import type { EmptyLoadFeature } from '../code-map-contract/find-empty-load-features.ts';
import { findSameNameNodesInFile } from './name-features.ts';

// The move of an entry of the feature file from a load without code to the main call into its module
// (S35). The engine then makes the feature at the call: the feature holds the code of its module, and
// the rule of the size can split it. The name and the description of the entry stay. The namer does
// it without the model.

/** An entry that moved: its name and the call where its feature is now. */
export interface MovedEntry {
  name: string;
  file: string;
  mainCall: TreeNode;
}

/**
 * The entries with each entry of a feature on a load without code at the main call into its module:
 * the entry gets `function`, and `line` when another node has the same file and name. An entry with
 * `function`, an entry of a feature without a main call, and the other entries do not change. An
 * entry also stays when its new fields find another node than the main call: for example, two
 * functions with one name on one line (qa of S36). `root` is the tree of the map of
 * `emptyLoadFeatures`.
 */
export function moveEmptyLoadEntries(
  root: TreeNode,
  namedFeatures: readonly NamedFeature[],
  emptyLoadFeatures: readonly EmptyLoadFeature[],
): { namedFeatures: NamedFeature[]; movedEntries: MovedEntry[] } {
  const mainCallByLoadId = new Map(
    emptyLoadFeatures.flatMap(({ feature, mainCall }) => (mainCall ? [[feature.id, mainCall] as const] : [])),
  );
  const sameNameNodes = findSameNameNodesInFile(root);
  const movedEntries: MovedEntry[] = [];
  const movedFeatures = namedFeatures.map((namedFeature) => {
    if (namedFeature.function !== undefined) return namedFeature;
    const load = findNamedFeatureNode(root, namedFeature);
    const mainCall = load && mainCallByLoadId.get(load.id);
    if (!mainCall) return namedFeature;
    // A line of a load entry has no use: only the line of the call can select a node.
    const { line: _loadLine, ...entry } = namedFeature;
    const line = sameNameNodes.has(mainCall) ? { line: mainCall.line } : {};
    const movedFeature = { ...entry, function: mainCall.name, ...line };
    if (findNamedFeatureNode(root, movedFeature) !== mainCall) return namedFeature;
    movedEntries.push({ name: namedFeature.name, file: namedFeature.file, mainCall });
    return movedFeature;
  });
  return { namedFeatures: movedFeatures, movedEntries };
}
