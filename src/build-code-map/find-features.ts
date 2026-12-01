import type { NamedFeature } from '../analysed-repo/feature-file-schema.ts';
import { findNamedFeatureNode } from '../analysed-repo/find-named-feature-node.ts';
import type { FeatureSource, TreeNode } from '../code-map-contract/code-map-schema.ts';

// Finds the features in the tree. It uses only the `name` and the `file` of the nodes, thus it
// works for each language.
//
// A dispatch node is a node with 3 or more children that share a word at the start or at the end
// of the name (`routes/userRouter.js`, `routes/profileRouter.js`, …). Each of these children is a
// feature. Its name is the words that the children do not share: `user`, `profile`. A dispatch
// node can have more than one group (`routes/*Router.js` and `commands/*.js`): each group counts.
// Features have 2 levels:
// - a feature: a child of a dispatch node; these children are in 3 or more different files;
// - an action of a feature: a direct child of a feature, in a group of 2 or more
//   (`UserController.login`, `UserController.logout` → `login`, `logout`). An action keeps the end
//   of its name: the end of a method name is a part of the action (`checkOldPassword`).
// Deeper, the same rule finds false features (calls of one helper class), so the search stops there.
// The load of a module without code is not a guessed feature or action: no parts and no function
// below it (S35). It holds only the loads of other modules, and its feature has no function.
//
// The parts of a feature. In an ES module, the load of a module and the calls of its functions are
// different children: the entry loads `src/name-and-describe-features/index.ts`, then it calls
// `runNamer`. The load holds only the top-level code of the module, and the work is in the call. Thus a feature on the load of
// a module also holds the calls of the parent into that module (`findModuleCalls`). The actions of
// the feature are the children of the load and of its parts.
//
// The entry points (S28b). In a map with more than one entry point, the first entry point is the
// main program: the search finds its features as in a map with one entry point. Each other entry
// point (for example, a web page) is one feature on its entry file: below it, the search finds only
// its actions. Its name is the path of the entry file, until the feature file gives one. The entry
// points are not one group: `web/main.tsx` and `admin/main.tsx` share a word, but no code dispatches
// to them. An entry point that another entry point loads is a `repeat` node: it is a feature too,
// and its modules come from the node that expands it.

interface GroupRule {
  minMembers: number;
  minFiles: number;
  /** Remove the words that the group shares at the end of the names. */
  shouldTrimSharedEnd: boolean;
}

/** A group of features: 3 or more children, in 3 or more files. */
const FEATURE_GROUP_RULE: GroupRule = { minMembers: 3, minFiles: 3, shouldTrimSharedEnd: true };
/** A group of actions inside a feature: 2 or more children. */
const ACTION_GROUP_RULE: GroupRule = { minMembers: 2, minFiles: 1, shouldTrimSharedEnd: false };

interface NameWord {
  key: string;
  start: number;
  end: number;
}

/** A node and the name that the engine guessed for it. */
interface GuessedFeature {
  node: TreeNode;
  name: string;
}

interface GroupMember {
  node: TreeNode;
  words: NameWord[];
}

// Words: a run of capital letters before a word or the end, or an optional capital letter and small
// letters or digits. `UserController.getUser` → User, Controller, get, User.
const WORD_PATTERN = /\p{Lu}+(?!\p{Ll})|\p{Lu}?[\p{Ll}\p{N}]+/gu;

/** The words of the name of a node. The name of a file node is its path: the extension is not a word. */
export function splitNameIntoWords(node: Pick<TreeNode, 'name' | 'kind'>): NameWord[] {
  const text = node.kind === 'file' ? node.name.replace(/\.[^./]+$/, '') : node.name;
  return [...text.matchAll(WORD_PATTERN)].map((match) => ({
    key: match[0].toLowerCase(),
    start: match.index,
    end: match.index + match[0].length,
  }));
}

/** The data of the tree that the search for the features uses. */
interface TreeIndex {
  nodeById: ReadonlyMap<string, TreeNode>;
  /** The node of each entry of the feature file. */
  namedFeatureByNode: ReadonlyMap<TreeNode, NamedFeature>;
}

/** The feature that the engine found at a node. `collectFeatures` makes the list of the map from them. */
export interface NodeFeature {
  name: string;
  /** `guessed` — from the names of the code; `file` — from an entry of the feature file. */
  source: FeatureSource;
  /** What the feature does. Only the feature file gives it. */
  description?: string;
  /** The ids of the sibling nodes that the feature holds: the calls of the parent into its module. */
  parts?: string[];
}

/**
 * The features of the tree, by the id of the feature node. The tree does not change. The search for
 * the guessed features comes first. A node of an entry of the feature file is a feature in this
 * search too, also when the engine does not guess it. Then the named features replace the guessed
 * names or add more features. Then each feature on the load of a module gets its parts.
 */
export function findFeatures(root: TreeNode, namedFeatures: readonly NamedFeature[] = []): Map<string, NodeFeature> {
  const tree = indexTree(root, namedFeatures);
  const featureByNodeId = new Map<string, NodeFeature>();
  if (root.kind === 'repo') markEntryFeatures(root, tree, featureByNodeId);
  else markGuessedFeatures(root, tree, featureByNodeId);
  for (const [node, namedFeature] of tree.namedFeatureByNode) {
    const feature: NodeFeature = { name: namedFeature.name, source: 'file' };
    if (namedFeature.description !== undefined) feature.description = namedFeature.description;
    featureByNodeId.set(node.id, feature);
  }
  addFeatureParts(root, tree, featureByNodeId);
  return featureByNodeId;
}

function indexTree(root: TreeNode, namedFeatures: readonly NamedFeature[]): TreeIndex {
  const nodeById = new Map<string, TreeNode>();
  const visit = (node: TreeNode): void => {
    nodeById.set(node.id, node);
    node.children.forEach(visit);
  };
  visit(root);
  const namedFeatureByNode = new Map<TreeNode, NamedFeature>();
  for (const namedFeature of namedFeatures) {
    const node = findNamedFeatureNode(root, namedFeature);
    if (node) namedFeatureByNode.set(node, namedFeature);
  }
  return { nodeById, namedFeatureByNode };
}

/**
 * The calls of the parent into the module of each load of the parent. A call goes into a module when
 * its function is in the file of the module, or in a file that the module loads: for example, an
 * `index` file that exports the functions of other files. The nearest load wins: the file of the
 * module comes first. A call goes into no module when its function is in the file of the parent,
 * or when the parent loads the file of the function itself and another node expands that load.
 */
function findModuleCalls(parent: TreeNode, tree: TreeIndex): Map<TreeNode, TreeNode[]> {
  const loads = parent.children.filter((child) => child.kind === 'file' && !child.mark);
  const fileDepthsByLoad = new Map(loads.map((load) => [load, findLoadedFileDepths(load, tree.nodeById)]));
  /** The modules that the parent loads, but another node expands: the parent uses them itself. */
  const markedLoadFiles = new Set(
    parent.children.filter((child) => child.kind === 'file' && child.mark).map((child) => child.file),
  );
  const callsByLoad = new Map(loads.map((load): [TreeNode, TreeNode[]] => [load, []]));
  for (const call of parent.children) {
    if (call.kind === 'file' || call.file === parent.file || markedLoadFiles.has(call.file)) continue;
    let nearestLoad: TreeNode | undefined;
    let nearestDepth = Number.POSITIVE_INFINITY;
    for (const [load, fileDepths] of fileDepthsByLoad) {
      const depth = fileDepths.get(call.file);
      if (depth !== undefined && depth < nearestDepth) {
        nearestLoad = load;
        nearestDepth = depth;
      }
    }
    if (nearestLoad) callsByLoad.get(nearestLoad)?.push(call);
  }
  return callsByLoad;
}

/**
 * The depth of each file that the branch of the load loads: 0 for the file of the load. The search
 * follows a `repeat` node to the node that expands it: an `index` file can export a module that
 * another branch loads first. A `recursion` node loads a module above the load: it does not count.
 */
function findLoadedFileDepths(load: TreeNode, nodeById: ReadonlyMap<string, TreeNode>): Map<string, number> {
  const depthByFile = new Map<string, number>();
  const visited = new Set<TreeNode>([load]);
  let level = [load];
  for (let depth = 0; level.length > 0; depth++) {
    const nextLevel: TreeNode[] = [];
    for (const node of level) {
      if (node.kind === 'file' && !depthByFile.has(node.file)) depthByFile.set(node.file, depth);
      const expandedNode = node.mark === 'repeat' && node.ref !== undefined ? nodeById.get(node.ref) : node;
      for (const child of expandedNode?.children ?? []) {
        if (child.mark === 'recursion' || visited.has(child)) continue;
        visited.add(child);
        nextLevel.push(child);
      }
    }
    level = nextLevel;
  }
  return depthByFile;
}

function markGuessedFeatures(node: TreeNode, tree: TreeIndex, featureByNodeId: Map<string, NodeFeature>): void {
  const guessedFeatures = findGuessedFeatures(findChildrenWithCode(node, tree), FEATURE_GROUP_RULE);
  for (const { node: featureNode, name } of guessedFeatures)
    featureByNodeId.set(featureNode.id, { name, source: 'guessed' });
  // A node of the feature file is a feature too: the search finds its parts and its actions.
  const featureNodes = new Set([
    ...guessedFeatures.map((feature) => feature.node),
    ...node.children.filter((child) => tree.namedFeatureByNode.has(child)),
  ]);
  const moduleCalls = featureNodes.size > 0 ? findModuleCalls(node, tree) : new Map<TreeNode, TreeNode[]>();
  /** The features and their parts: the search for more features does not go below them. */
  const nodesInFeatures = new Set(featureNodes);
  for (const featureNode of featureNodes) {
    const parts = (moduleCalls.get(featureNode) ?? []).filter((call) => !featureNodes.has(call));
    for (const part of parts) nodesInFeatures.add(part);
    markActions(featureNode, parts, tree, featureByNodeId);
  }
  for (const child of node.children) if (!nodesInFeatures.has(child)) markGuessedFeatures(child, tree, featureByNodeId);
}

/**
 * The features of the root `repo`: the search in the tree of the main entry point is the same as in
 * a map with one entry point. Each other entry point is a feature with its actions.
 */
function markEntryFeatures(root: TreeNode, tree: TreeIndex, featureByNodeId: Map<string, NodeFeature>): void {
  const [mainEntry, ...otherEntries] = root.children;
  if (mainEntry) markGuessedFeatures(mainEntry, tree, featureByNodeId);
  for (const entry of otherEntries) {
    featureByNodeId.set(entry.id, { name: entry.name, source: 'guessed' });
    markActions(entry, [], tree, featureByNodeId);
  }
}

/** The actions of a feature: a group of the children of the feature node and of its parts. */
function markActions(
  featureNode: TreeNode,
  parts: readonly TreeNode[],
  tree: TreeIndex,
  featureByNodeId: Map<string, NodeFeature>,
): void {
  const actionCandidates = [featureNode, ...parts].flatMap((top) => findChildrenWithCode(top, tree));
  for (const action of findGuessedFeatures(actionCandidates, ACTION_GROUP_RULE))
    featureByNodeId.set(action.node.id, { name: action.name, source: 'guessed' });
}

/**
 * The children of a node without the loads that hold no code: a load with no parts and no function
 * with code in its branch. Such a load holds only the loads of other modules: a guessed feature there
 * has no function of its own (S35). A load whose module the node calls has parts: it stays. A call
 * with an entry of the feature file is a feature of its own, not a part (qa of S36).
 */
function findChildrenWithCode(node: TreeNode, tree: TreeIndex): TreeNode[] {
  const loadsWithoutFunctions = node.children.filter(
    (child) => child.kind === 'file' && !child.mark && !hasFunctionWithCode(child),
  );
  if (loadsWithoutFunctions.length === 0) return node.children;
  const moduleCalls = findModuleCalls(node, tree);
  const hasParts = (load: TreeNode): boolean =>
    (moduleCalls.get(load) ?? []).some((call) => !tree.namedFeatureByNode.has(call));
  return node.children.filter((child) => !loadsWithoutFunctions.includes(child) || hasParts(child));
}

/** True when a function with code is below the node: the search goes through the loads, not through a mark. */
function hasFunctionWithCode(node: TreeNode): boolean {
  return node.children.some(
    (child) => !child.mark && (child.kind === 'file' ? hasFunctionWithCode(child) : !child.isAbstract),
  );
}

/** Gives each feature on the load of a module its parts. A call with a feature of its own is not a part. */
function addFeatureParts(node: TreeNode, tree: TreeIndex, featureByNodeId: Map<string, NodeFeature>): void {
  if (node.children.some((child) => featureByNodeId.has(child.id) && child.kind === 'file')) {
    for (const [load, calls] of findModuleCalls(node, tree)) {
      const parts = calls.filter((call) => !featureByNodeId.has(call.id));
      const loadFeature = featureByNodeId.get(load.id);
      if (loadFeature && parts.length > 0) loadFeature.parts = parts.map((part) => part.id);
    }
  }
  for (const child of node.children) addFeatureParts(child, tree, featureByNodeId);
}

/**
 * The groups of children that share the first word or the last word of the name, with their names.
 * A child can be in two groups (by its first word and by its last word): it goes to the larger
 * group. A group that has too few children after that is not a group. A marked node is not in a
 * group: another node expands it. A node without code (`isAbstract`: a call through an interface)
 * is not in a group: the calls `output.info()` and `output.error()` are not two actions.
 */
function findGuessedFeatures(children: readonly TreeNode[], rule: GroupRule): GuessedFeature[] {
  const groups = new Map<string, GroupMember[]>();
  for (const node of children) {
    if (node.mark || node.isAbstract) continue;
    const words = splitNameIntoWords(node);
    const first = words[0];
    const last = words.at(-1);
    // A name of one word has no word to share and no word to keep.
    if (!first || !last || words.length < 2) continue;
    for (const key of [`<${first.key}`, `>${last.key}`]) {
      const members = groups.get(key);
      if (members) members.push({ node, words });
      else groups.set(key, [{ node, words }]);
    }
  }
  // The larger group comes first. For two groups of one size, the order of the code decides: a
  // stable sort keeps the order in which the groups started.
  const groupedNodes = new Set<TreeNode>();
  const guessedFeatures: GuessedFeature[] = [];
  for (const members of [...groups.values()].sort((a, b) => b.length - a.length)) {
    const group = members.filter((member) => !groupedNodes.has(member.node));
    const fileCount = new Set(group.map((member) => member.node.file)).size;
    if (group.length < rule.minMembers || fileCount < rule.minFiles) continue;
    for (const member of group) groupedNodes.add(member.node);
    guessedFeatures.push(...nameGroupMembers(group, rule));
  }
  // The order of the children is the order of the code.
  const order = new Map(children.map((child, index) => [child, index]));
  return guessedFeatures.sort((a, b) => (order.get(a.node) ?? 0) - (order.get(b.node) ?? 0));
}

/** The name of each member: the words that the members of the group do not share. */
function nameGroupMembers(group: readonly GroupMember[], rule: GroupRule): GuessedFeature[] {
  const sharedAtStart = countSharedWords(group, (words, index) => words[index]);
  const sharedAtEnd = rule.shouldTrimSharedEnd
    ? countSharedWords(group, (words, index) => words[words.length - 1 - index], sharedAtStart)
    : 0;
  return group.map(({ node, words }) => {
    const first = words[sharedAtStart] as NameWord;
    const last = words[words.length - 1 - sharedAtEnd] as NameWord;
    return { node, name: node.name.slice(first.start, last.end) };
  });
}

// The number of words that all members share, from one end. Each member keeps one word or more:
// `removedAtOtherEnd` words at the other end are already removed.
function countSharedWords(
  group: readonly GroupMember[],
  wordAt: (words: NameWord[], index: number) => NameWord | undefined,
  removedAtOtherEnd = 0,
): number {
  const [head] = group;
  if (!head) return 0;
  let count = 0;
  for (;;) {
    const key = wordAt(head.words, count)?.key;
    const shared = group.every(
      ({ words }) => words.length - removedAtOtherEnd - count > 1 && wordAt(words, count)?.key === key,
    );
    if (key === undefined || !shared) return count;
    count++;
  }
}
