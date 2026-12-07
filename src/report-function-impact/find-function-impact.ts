import type { CodeMap, TestFile, TreeNode } from '../code-map-contract/code-map-schema.ts';
import { indexNodes, type NodeIndex } from '../code-map-contract/find-feature-branch.ts';
import { toFunctionKey } from '../code-map-contract/find-function-at-line.ts';
import { findFunctionCallers } from '../code-map-contract/find-function-callers.ts';
import { findFunctionTests } from '../code-map-contract/find-function-tests.ts';
import { findCallFeature, findNodeFeatures } from '../code-map-contract/find-node-features.ts';

// What a change of a function affects (S57a): its callers, the features of the callers and the test files that
// call it. A coding agent gets it after an edit of the function. The map can miss a caller: the code can call a
// function through a table or an interface. Thus an empty list of the callers is «no caller on the map».

/** A feature of the report: its id and its name. */
export interface ImpactFeature {
  id: string;
  name: string;
}

/** A function that calls the function, or the top-level code of a file (`isTopLevelCode`). */
export interface FunctionCaller {
  name: string;
  file: string;
  line: number;
  /** The feature of the call (`findCallFeature`). Absent: the call is in no feature, for example in `unreached`. */
  feature?: ImpactFeature;
  /** True when the caller node has the kind `file`: the top-level code of the file (S57b). Absent: a function. */
  isTopLevelCode?: boolean;
}

/** The impact of a change of one function of the map. */
export interface FunctionImpact {
  /**
   * The key of the function (`toFunctionKey`): the file, the first line and the name. Two functions can have one key,
   * for example a getter and a setter on one line: each function has its own item.
   */
  functionKey: string;
  name: string;
  file: string;
  line: number;
  /** The feature that holds the node of the function. Absent: the function is in no feature. */
  feature?: ImpactFeature;
  /** Each caller one time, in the order of the map. The function itself is not a caller in a direct recursion. */
  callers: FunctionCaller[];
  /** The features of the callers without the feature of the function, each feature one time. */
  callingFeatures: ImpactFeature[];
  /** The test files that call the function, in the order of the map. */
  tests: Pick<TestFile, 'file' | 'type'>[];
  /**
   * The test files of the callers (S64), one level up: only for a function without a test file of its own, else an
   * empty list. Each test file one time, with its first caller in the order of `callers`.
   */
  callerTests: CallerTest[];
}

/** A test file that calls a caller of the function (S64): a test of the function through this caller. */
export interface CallerTest extends Pick<TestFile, 'file' | 'type'> {
  caller: FunctionCaller;
}

type ImpactMap = Pick<CodeMap, 'root' | 'unreached' | 'features' | 'tests'>;

/**
 * The impact of each function with one of the keys, in the order of the map: the tree first, then `unreached`. The
 * node of a function is a node of the kind `function` or `method` without a mark. A key that is not on the map, or
 * the key of a node of a file, gives no item. Each node of a function with the key gives one item (qa of S57a): the
 * callers and the tests come from the id of the node, not from the key.
 */
export function findFunctionImpact(map: ImpactMap, functionKeys: ReadonlySet<string>): FunctionImpact[] {
  const index = indexMapNodes(map);
  const featureByNode = findNodeFeatures(index, map.features);
  const featureById = new Map(map.features.map(({ id, name }) => [id, { id, name }]));
  const findFeature = (featureId: string | undefined): ImpactFeature | undefined =>
    featureId === undefined ? undefined : featureById.get(featureId);
  /** The callers of each node of a function, by the id of the caller node. */
  const callersByNode = new Map<string, Map<string, FunctionCaller>>();
  for (const functionCall of findFunctionCallers(index, functionKeys)) {
    const { call, caller } = functionCall;
    // A `repeat` or a `recursion` node points to the node of its function with `ref`.
    const functionNodeId = call.ref ?? call.id;
    const callers = callersByNode.get(functionNodeId) ?? new Map<string, FunctionCaller>();
    callersByNode.set(functionNodeId, callers);
    if (caller.id === functionNodeId || callers.has(caller.id)) continue;
    const feature = findFeature(findCallFeature(featureByNode, functionCall));
    callers.set(caller.id, {
      name: caller.name,
      file: caller.file,
      line: caller.line,
      ...(feature && { feature }),
      ...(caller.kind === 'file' && { isTopLevelCode: true }),
    });
  }
  const impacts: FunctionImpact[] = [];
  for (const node of index.nodeById.values()) {
    const functionKey = toFunctionKey(node);
    if (!isFunctionNode(node) || !functionKeys.has(functionKey)) continue;
    const feature = findFeature(featureByNode.get(node.id));
    const callerById = callersByNode.get(node.id) ?? new Map<string, FunctionCaller>();
    const callers = [...callerById.values()];
    const tests = findFunctionTests(map.tests, new Set([node.id])).map(({ file, type }) => ({ file, type }));
    impacts.push({
      functionKey,
      name: node.name,
      file: node.file,
      line: node.line,
      ...(feature && { feature }),
      callers,
      callingFeatures: listCallingFeatures(callers, feature),
      tests,
      callerTests: tests.length === 0 ? findCallerTests(map.tests, callerById) : [],
    });
  }
  return impacts;
}

/**
 * The test files of the callers, by the id of each caller node (S64): also the top-level code of a file and the code
 * of `unreached`. Each test file one time, with its first caller in the order of the callers.
 */
function findCallerTests(tests: ImpactMap['tests'], callerById: ReadonlyMap<string, FunctionCaller>): CallerTest[] {
  const callerTests = new Map<string, CallerTest>();
  for (const [callerId, caller] of callerById) {
    for (const { file, type } of findFunctionTests(tests, new Set([callerId]))) {
      if (!callerTests.has(file)) callerTests.set(file, { file, type, caller });
    }
  }
  return [...callerTests.values()];
}

/**
 * The index of the tree and of the trees of `unreached`, in the order of the map. A function can be only in
 * `unreached`, and the code of `unreached` (for example a migration) can call a function too. A top node of
 * `unreached` has no parent: no code of the map calls it.
 */
function indexMapNodes({ root, unreached = [] }: Pick<CodeMap, 'root' | 'unreached'>): NodeIndex {
  const indexes = [root, ...unreached.flatMap(({ nodes }) => nodes)].map(indexNodes);
  return {
    nodeById: new Map(indexes.flatMap(({ nodeById }) => [...nodeById])),
    parentById: new Map(indexes.flatMap(({ parentById }) => [...parentById])),
  };
}

/** The node of a function: a function or a method without a mark. A node of `repo` or of a file is not one. */
function isFunctionNode(node: TreeNode): boolean {
  return node.mark === undefined && (node.kind === 'function' || node.kind === 'method');
}

/** The features of the callers without the feature of the function, each feature one time. */
function listCallingFeatures(callers: readonly FunctionCaller[], feature: ImpactFeature | undefined): ImpactFeature[] {
  const callingFeatures = new Map<string, ImpactFeature>();
  for (const { feature: callerFeature } of callers) {
    if (callerFeature && callerFeature.id !== feature?.id) callingFeatures.set(callerFeature.id, callerFeature);
  }
  return [...callingFeatures.values()];
}
