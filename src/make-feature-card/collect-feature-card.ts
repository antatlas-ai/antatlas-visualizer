import type {
  ChangedFunction,
  CodeMap,
  Feature,
  FeatureChange,
  TestFile,
  TreeNode,
} from '../code-map-contract/code-map-schema.ts';
import {
  findFeatureBranch,
  findFeaturesBelow,
  indexNodes,
  type NodeIndex,
} from '../code-map-contract/find-feature-branch.ts';
import { isFunctionWithCode } from '../code-map-contract/find-features-to-split.ts';
import { toFunctionKey } from '../code-map-contract/find-function-at-line.ts';
import { findFunctionCallers } from '../code-map-contract/find-function-callers.ts';
import { findFunctionTests } from '../code-map-contract/find-function-tests.ts';
import { findCallFeature, findNodeFeatures } from '../code-map-contract/find-node-features.ts';
import { splitFeatureModules } from '../code-map-contract/split-feature-modules.ts';

// The card of a feature (S62a): what a coding agent must know about one feature before a task. The agent then does
// not search for the code of the feature, its callers and its tests. The card reads only the map.

/** A function of the card: its name, its file and its first line. */
export interface CardFunction {
  name: string;
  file: string;
  line: number;
}

/** A function of the feature itself, with its last line when the map has it. */
export interface OwnFunction extends CardFunction {
  endLine?: number;
}

/** A call of a function of the feature from code of another feature. */
export interface OutsideCaller {
  /** The function of the feature that the caller calls. */
  calledFunction: CardFunction;
  /** The caller: a function, or the top-level code of a file (`isTopLevelCode`: the name is the file). */
  caller: CardFunction & { isTopLevelCode?: true };
  /** The name of the feature of the call (`findCallFeature`). */
  featureName: string;
}

/** A call of a function of the feature into a function of another feature (S68a). */
export interface CalledFeature {
  /** The own function of the feature that makes the call. */
  ownFunction: CardFunction;
  /** The called function, with its last line when the map has it. */
  calledFunction: OwnFunction;
  /** The name of the feature of the called function. */
  featureName: string;
}

/** The files of the feature in two lists (`splitFeatureModules`, S47, S68a). */
export interface CardFiles {
  /** The files that only this feature, with the features below it, uses. */
  ownFiles: readonly string[];
  /** The other files that the feature uses: other code uses them too. */
  usedFiles: readonly string[];
}

/** What a coding agent must know about one feature before a task. */
export interface FeatureCard {
  id: string;
  name: string;
  /** The names of the features from the top feature down to this feature. The last name is the name of this feature. */
  path: string[];
  description?: string;
  /** The description is older than the code of the feature. */
  isStale?: boolean;
  /** The functions with code of the feature itself, without the features below it, in the order of the tree. */
  ownFunctions: OwnFunction[];
  /** The names of the features just below this feature, in the order of the map. */
  subFeatures: string[];
  /** The files of the feature: the own files and the used files. */
  files: CardFiles;
  /**
   * The calls of the own functions into the functions of other features, not of this feature or of a feature below
   * it. Each pair of an own function and a called function one time, in the order of the tree.
   */
  calledFeatures: CalledFeature[];
  /**
   * The calls of the own functions from other features, not from this feature or a feature below it. A call from
   * code in no feature is not in the list. Each pair of a caller and a called function one time, in the order of the
   * tree.
   */
  callers: OutsideCaller[];
  /**
   * The functions with code that the feature runs, which another branch expands: the target of a `repeat` node of the
   * feature itself, and the code below it. The shared code of a feature below this feature is not in the list.
   */
  sharedCode: CardFunction[];
  /** The test files that call the own functions, in the order of the map. */
  tests: Pick<TestFile, 'file' | 'type'>[];
  /** The change of the code that a person did not review. */
  change?: FeatureChange;
  /** The changed functions of the feature itself since the last view. */
  changedFunctions?: ChangedFunction[];
}

/** The parts of the map that the card reads. */
export type CardMap = Pick<CodeMap, 'root' | 'features' | 'tests' | 'unreached'>;

/** The card of the feature with this id. `undefined`: the map has no feature with this id. */
export function collectFeatureCard(map: CardMap, featureId: string): FeatureCard | undefined {
  const featureById = new Map(map.features.map((feature) => [feature.id, feature]));
  const feature = featureById.get(featureId);
  if (!feature) return undefined;
  const index = indexNodes(map.root);
  const featuresBelow = findFeaturesBelow(map.features, featureId);
  const nodesBelow = new Set(map.features.filter(({ id }) => featuresBelow.has(id)).flatMap(({ nodes }) => nodes));
  // `featureNodes` without the nodes of the features below: the own nodes, the rule of `findOwnFeatureNodes`.
  const { featureNodes: ownNodes, sharedNodes } = findFeatureBranch(index, feature, nodesBelow);
  const ownFunctions = listFunctions(index, ownNodes);
  const { change, changedFunctions } = feature;
  const featureByNode = findNodeFeatures(index, map.features);
  const insideFeatures = new Set([featureId, ...featuresBelow]);
  const [{ ownModules = [], otherModules = [] } = {}] = splitFeatureModules(map.root, map.unreached ?? [], [feature]);
  return {
    id: feature.id,
    name: feature.name,
    path: findFeaturePath(featureById, feature),
    ...(feature.description !== undefined && { description: feature.description }),
    ...(feature.isStale !== undefined && { isStale: feature.isStale }),
    ownFunctions: ownFunctions.map(({ name, file, line, endLine }) => ({
      name,
      file,
      line,
      ...(endLine !== undefined && { endLine }),
    })),
    subFeatures: map.features.filter(({ parent }) => parent === featureId).map(({ name }) => name),
    files: { ownFiles: ownModules, usedFiles: otherModules },
    calledFeatures: findCalledFeatures(map, index, featureByNode, ownNodes, insideFeatures),
    callers: findOutsideCallers(map, index, featureByNode, ownFunctions, insideFeatures),
    sharedCode: listFunctions(index, sharedNodes).map(toCardFunction),
    tests: findFunctionTests(map.tests, new Set(ownFunctions.map(({ id }) => id))).map(({ file, type }) => ({
      file,
      type,
    })),
    ...(change !== undefined && { change }),
    ...(changedFunctions !== undefined && { changedFunctions }),
  };
}

/** The fields of a feature that its path needs. */
export type PathFeature = Pick<Feature, 'id' | 'name' | 'parent'>;

/**
 * The names of the features from the top feature down to the feature, through `parent`. The last name is the name of
 * the feature. The card and the list of the features with one name (S62c) use it.
 */
export function findFeaturePath(featureById: ReadonlyMap<string, PathFeature>, feature: PathFeature): string[] {
  const path: string[] = [];
  const visited = new Set<string>();
  for (let current: PathFeature | undefined = feature; current && !visited.has(current.id); ) {
    visited.add(current.id);
    path.unshift(current.name);
    current = current.parent === undefined ? undefined : featureById.get(current.parent);
  }
  return path;
}

/** The functions with code of the nodes, one node for each key of `toFunctionKey`, in the order of the tree. */
function listFunctions(index: NodeIndex, nodeIds: ReadonlySet<string>): TreeNode[] {
  const functionByKey = new Map<string, TreeNode>();
  // The index holds the nodes in the order of the tree.
  for (const node of index.nodeById.values()) {
    if (!nodeIds.has(node.id) || !isFunctionWithCode(node)) continue;
    const key = toFunctionKey(node);
    if (!functionByKey.has(key)) functionByKey.set(key, node);
  }
  return [...functionByKey.values()];
}

/**
 * The calls of the functions from features that are not in `insideFeatures`, each pair of a caller and a called
 * function one time.
 */
function findOutsideCallers(
  map: CardMap,
  index: NodeIndex,
  featureByNode: ReadonlyMap<string, string>,
  functions: readonly TreeNode[],
  insideFeatures: ReadonlySet<string>,
): OutsideCaller[] {
  const nameByFeature = new Map(map.features.map(({ id, name }) => [id, name]));
  const callers = new Map<string, OutsideCaller>();
  for (const functionCall of findFunctionCallers(index, new Set(functions.map(toFunctionKey)))) {
    const featureId = findCallFeature(featureByNode, functionCall);
    const featureName = featureId === undefined ? undefined : nameByFeature.get(featureId);
    if (featureId === undefined || featureName === undefined || insideFeatures.has(featureId)) continue;
    const { call, caller } = functionCall;
    const pairKey = `${toFunctionKey(caller)}\n${functionCall.functionKey}`;
    if (callers.has(pairKey)) continue;
    callers.set(pairKey, {
      calledFunction: toCardFunction(call),
      caller: { ...toCardFunction(caller), ...(caller.kind === 'file' && { isTopLevelCode: true as const }) },
      featureName,
    });
  }
  return [...callers.values()];
}

/**
 * The calls of the own functions into the functions of the features that are not in `insideFeatures` (S68a). The
 * feature of a called function is the feature whose own nodes hold its expanded node: the same rule as the list
 * «Called by other features» of the card of that feature. A call into code of no feature is shared code, not a call
 * of a feature. Each pair of an own function and a called function one time, in the order of the tree.
 */
function findCalledFeatures(
  map: CardMap,
  index: NodeIndex,
  featureByNode: ReadonlyMap<string, string>,
  ownNodes: ReadonlySet<string>,
  insideFeatures: ReadonlySet<string>,
): CalledFeature[] {
  const nameByFeature = new Map(map.features.map(({ id, name }) => [id, name]));
  // The expanded node of each function of another feature: a `repeat` node can have other lines than its target.
  const outsideFunctions = new Map<string, { node: TreeNode; featureName: string }>();
  for (const node of index.nodeById.values()) {
    const featureId = featureByNode.get(node.id);
    const featureName = featureId === undefined ? undefined : nameByFeature.get(featureId);
    if (!isFunctionWithCode(node) || featureId === undefined || featureName === undefined) continue;
    if (insideFeatures.has(featureId) || outsideFunctions.has(toFunctionKey(node))) continue;
    outsideFunctions.set(toFunctionKey(node), { node, featureName });
  }
  const calls = new Map<string, CalledFeature>();
  for (const { functionKey, caller } of findFunctionCallers(index, new Set(outsideFunctions.keys()))) {
    const outsideFunction = outsideFunctions.get(functionKey);
    const pairKey = `${toFunctionKey(caller)}\n${functionKey}`;
    if (!ownNodes.has(caller.id) || !isFunctionWithCode(caller) || !outsideFunction || calls.has(pairKey)) continue;
    const { node, featureName } = outsideFunction;
    calls.set(pairKey, {
      ownFunction: toCardFunction(caller),
      calledFunction: { ...toCardFunction(node), ...(node.endLine !== undefined && { endLine: node.endLine }) },
      featureName,
    });
  }
  return [...calls.values()];
}

function toCardFunction({ name, file, line }: Pick<TreeNode, 'name' | 'file' | 'line'>): CardFunction {
  return { name, file, line };
}
