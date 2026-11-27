import { findNamedFeatureNode } from '../map/named-feature-node.ts';
import type { NamedFeature } from '../shared/feature-file.ts';
import type { TreeNode } from '../shared/map.ts';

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
//
// The parts of a feature. In an ES module, the load of a module and the calls of its functions are
// different children: the entry loads `src/namer/main.ts`, then it calls `runNamer`. The load holds
// only the top-level code of the module, and the work is in the call. Thus a feature on the load of
// a module also holds the calls of the parent into that module (`findModuleCalls`). The actions of
// the feature are the children of the load and of its parts.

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

/**
 * Adds `feature` to the nodes of a new tree (it changes the tree). The guessed features come first.
 * Then the named features replace them or add more. Then each feature on the load of a module gets
 * its parts.
 */
export function addFeatures(root: TreeNode, namedFeatures: readonly NamedFeature[] = []): void {
  markGuessedFeatures(root);
  for (const namedFeature of namedFeatures) {
    const node = findNamedFeatureNode(root, namedFeature);
    if (!node) continue;
    node.feature = { name: namedFeature.name, source: 'file' };
    if (namedFeature.description !== undefined) node.feature.description = namedFeature.description;
  }
  addFeatureParts(root);
}

/**
 * The calls of the parent into the module of each load of the parent. A call goes into a module when
 * its function is in the file of the module, or in a file that the module loads: for example, an
 * `index` file that exports the functions of other files. The file of the module comes first. A
 * call of a function in the file of the parent goes into no module.
 */
function findModuleCalls(parent: TreeNode): Map<TreeNode, TreeNode[]> {
  const loads = parent.children.filter((child) => child.kind === 'file' && !child.mark);
  const callsByLoad = new Map(loads.map((load): [TreeNode, TreeNode[]] => [load, []]));
  for (const child of parent.children) {
    if (child.kind === 'file') continue;
    const load =
      loads.find((candidate) => candidate.file === child.file) ??
      loads.find((candidate) => hasLoadedFile(candidate, child.file));
    if (load) callsByLoad.get(load)?.push(child);
  }
  return callsByLoad;
}

/** True when the branch of the node loads the file. A marked node does not count: another branch expands it. */
function hasLoadedFile(node: TreeNode, file: string): boolean {
  return node.children.some(
    (child) => !child.mark && ((child.kind === 'file' && child.file === file) || hasLoadedFile(child, file)),
  );
}

function markGuessedFeatures(node: TreeNode): void {
  const features = findGuessedFeatures(node.children, FEATURE_GROUP_RULE);
  const featureNodes = new Set(features.map((feature) => feature.node));
  const moduleCalls = features.length > 0 ? findModuleCalls(node) : new Map<TreeNode, TreeNode[]>();
  /** The features and their parts: the search for more features does not go below them. */
  const nodesInFeatures = new Set(featureNodes);
  for (const { node: featureNode, name } of features) {
    featureNode.feature = { name, source: 'guessed' };
    const parts = (moduleCalls.get(featureNode) ?? []).filter((call) => !featureNodes.has(call));
    for (const part of parts) nodesInFeatures.add(part);
    const actionCandidates = [featureNode, ...parts].flatMap((top) => top.children);
    for (const action of findGuessedFeatures(actionCandidates, ACTION_GROUP_RULE))
      action.node.feature = { name: action.name, source: 'guessed' };
  }
  for (const child of node.children) if (!nodesInFeatures.has(child)) markGuessedFeatures(child);
}

/** Gives each feature on the load of a module its parts. A call with a feature of its own is not a part. */
function addFeatureParts(node: TreeNode): void {
  if (node.children.some((child) => child.feature && child.kind === 'file')) {
    for (const [load, calls] of findModuleCalls(node)) {
      const parts = calls.filter((call) => !call.feature);
      if (load.feature && parts.length > 0) load.feature.parts = parts.map((part) => part.id);
    }
  }
  node.children.forEach(addFeatureParts);
}

/**
 * The groups of children that share the first word or the last word of the name, with their names.
 * A child can be in two groups (by its first word and by its last word): it goes to the larger
 * group. A group that has too few children after that is not a group. A marked node is not in a
 * group: another node expands it.
 */
function findGuessedFeatures(children: readonly TreeNode[], rule: GroupRule): GuessedFeature[] {
  const groups = new Map<string, GroupMember[]>();
  for (const node of children) {
    if (node.mark) continue;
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
