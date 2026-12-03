import type { Feature, TreeNode } from '../../../code-map-contract/code-map-schema.ts';
import {
  findFeatureBranch,
  findFeaturesBelow,
  type NodeIndex,
} from '../../../code-map-contract/find-feature-branch.ts';

/**
 * Why a module (a file) is in a feature (S51). A file can be in many features: each feature runs some
 * functions of it. The lists can be empty, but not all three.
 */
export interface ModuleReason {
  /** The functions of the feature itself in the file: its branch without the features below it. */
  ownFunctions: string[];
  /**
   * The functions of the file that the feature calls as shared code: another branch of the tree has
   * their code (a `repeat` node), or they have no code (`isAbstract`: an interface member).
   */
  calledFunctions: string[];
  /** The features just below it that have the file in their modules. */
  belowFeatures: string[];
}

/** The name of the code at the top of a file: the load of a module. */
const TOP_LEVEL_CODE = 'the code at the top of the file';

/** The number of the names that a line tells before «+N». */
const SHOWN_NAME_LIMIT = 4;

type ExplainedFeature = Pick<Feature, 'id' | 'name' | 'parent' | 'nodes' | 'modules'>;

/**
 * The reason of each module of the feature, by the calls of the map (S51): its own code in the file, the
 * functions of the file that it calls as shared code, or the features below it that have the file. `index`
 * is the index of the tree of the map, not of the tree of the page.
 */
export function explainFeatureModules(
  index: NodeIndex,
  features: readonly ExplainedFeature[],
  feature: ExplainedFeature,
): Map<string, ModuleReason> {
  const belowIds = findFeaturesBelow(features, feature.id);
  const belowNodes = new Set(features.filter(({ id }) => belowIds.has(id)).flatMap(({ nodes }) => nodes));
  const { featureNodes, sharedNodes } = findFeatureBranch(index, feature, belowNodes);
  const ownByFile = new Map<string, Set<string>>();
  const calledByFile = new Map<string, Set<string>>();
  const addName = (byFile: Map<string, Set<string>>, node: TreeNode): void => {
    const names = byFile.get(node.file) ?? new Set<string>();
    names.add(node.kind === 'file' ? TOP_LEVEL_CODE : node.name);
    byFile.set(node.file, names);
  };
  for (const id of featureNodes) {
    const node = index.nodeById.get(id);
    // A `repeat` node is a call: its target is in the shared code.
    if (!node || node.mark !== undefined) continue;
    addName(node.isAbstract ? calledByFile : ownByFile, node);
  }
  for (const id of sharedNodes) {
    const node = index.nodeById.get(id);
    if (node && node.mark === undefined) addName(calledByFile, node);
  }
  const children = features.filter((candidate) => candidate.parent === feature.id);
  return new Map(
    feature.modules.map((file) => [
      file,
      {
        ownFunctions: [...(ownByFile.get(file) ?? [])],
        calledFunctions: [...(calledByFile.get(file) ?? [])].filter((name) => !ownByFile.get(file)?.has(name)),
        belowFeatures: children.filter((child) => child.modules.includes(file)).map((child) => child.name),
      },
    ]),
  );
}

/** «its code: listFeatureTags, formatActionCount · through: Show a metro station», at most 4 names in each part. */
export function describeModuleReason({ ownFunctions, calledFunctions, belowFeatures }: ModuleReason): string {
  return [
    ownFunctions.length > 0 && `its code: ${listNames(ownFunctions)}`,
    calledFunctions.length > 0 && `calls: ${listNames(calledFunctions)}`,
    belowFeatures.length > 0 && `through: ${listNames(belowFeatures)}`,
  ]
    .filter((part) => part !== false)
    .join(' · ');
}

function listNames(names: readonly string[]): string {
  const shown = names.slice(0, SHOWN_NAME_LIMIT).join(', ');
  return names.length > SHOWN_NAME_LIMIT ? `${shown} +${names.length - SHOWN_NAME_LIMIT}` : shown;
}
