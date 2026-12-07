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
export type CardMap = Pick<CodeMap, 'root' | 'features' | 'tests'>;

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
    callers: findOutsideCallers(map, index, ownFunctions, new Set([featureId, ...featuresBelow])),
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
  functions: readonly TreeNode[],
  insideFeatures: ReadonlySet<string>,
): OutsideCaller[] {
  const featureByNode = findNodeFeatures(index, map.features);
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

function toCardFunction({ name, file, line }: Pick<TreeNode, 'name' | 'file' | 'line'>): CardFunction {
  return { name, file, line };
}
