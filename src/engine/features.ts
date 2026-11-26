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

interface GroupRule {
  size: number;
  files: number;
  /** Remove the words that the group shares at the end of the names. */
  end: boolean;
}

/** A group of features: 3 or more children, in 3 or more files. */
const FEATURES: GroupRule = { size: 3, files: 3, end: true };
/** A group of actions inside a feature: 2 or more children. */
const ACTIONS: GroupRule = { size: 2, files: 1, end: false };

interface Word {
  key: string;
  start: number;
  end: number;
}

interface Member {
  node: TreeNode;
  words: Word[];
}

// Words: a run of capital letters before a word or the end, or an optional capital letter and small
// letters or digits. `UserController.getUser` → User, Controller, get, User.
const WORD = /\p{Lu}+(?!\p{Ll})|\p{Lu}?[\p{Ll}\p{N}]+/gu;

/** The words of the name of a node. The name of a file node is its path: the extension is not a word. */
export function wordsOf(node: Pick<TreeNode, 'name' | 'kind'>): Word[] {
  const text = node.kind === 'file' ? node.name.replace(/\.[^./]+$/, '') : node.name;
  return [...text.matchAll(WORD)].map((match) => ({
    key: match[0].toLowerCase(),
    start: match.index,
    end: match.index + match[0].length,
  }));
}

/**
 * Adds `feature` to the nodes of a new tree (it changes the tree). The guessed features come first.
 * Then the named features replace them or add more.
 */
export function addFeatures(root: TreeNode, named: readonly NamedFeature[] = []): void {
  findDispatch(root);
  for (const entry of named) {
    const node = nodeOfEntry(root, entry);
    if (!node) continue;
    node.feature = { name: entry.name, source: 'file' };
    if (entry.description !== undefined) node.feature.description = entry.description;
  }
}

function findDispatch(node: TreeNode): void {
  const features = dispatchOf(node.children, FEATURES);
  const members = new Set(features.map((feature) => feature.node));
  for (const { node: top, name } of features) {
    top.feature = { name, source: 'guessed' };
    for (const action of dispatchOf(top.children, ACTIONS))
      action.node.feature = { name: action.name, source: 'guessed' };
  }
  for (const child of node.children) if (!members.has(child)) findDispatch(child);
}

/**
 * The groups of children that share the first word or the last word of the name, with their names.
 * A child can be in two groups (by its first word and by its last word): it goes to the larger
 * group. A group that has too few children after that is not a group. A marked node is not in a
 * group: another node expands it.
 */
function dispatchOf(children: readonly TreeNode[], rule: GroupRule): { node: TreeNode; name: string }[] {
  const groups = new Map<string, Member[]>();
  for (const node of children) {
    if (node.mark) continue;
    const words = wordsOf(node);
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
  const taken = new Set<TreeNode>();
  const named: { node: TreeNode; name: string }[] = [];
  for (const members of [...groups.values()].sort((a, b) => b.length - a.length)) {
    const group = members.filter((member) => !taken.has(member.node));
    const files = new Set(group.map((member) => member.node.file)).size;
    if (group.length < rule.size || files < rule.files) continue;
    for (const member of group) taken.add(member.node);
    named.push(...namesOf(group, rule));
  }
  // The order of the children is the order of the code.
  const order = new Map(children.map((child, index) => [child, index]));
  return named.sort((a, b) => (order.get(a.node) ?? 0) - (order.get(b.node) ?? 0));
}

/** The name of each member: the words that the members of the group do not share. */
function namesOf(group: readonly Member[], rule: GroupRule): { node: TreeNode; name: string }[] {
  const start = sharedCount(group, (words, index) => words[index]);
  const end = rule.end ? sharedCount(group, (words, index) => words[words.length - 1 - index], start) : 0;
  return group.map(({ node, words }) => {
    const first = words[start] as Word;
    const last = words[words.length - 1 - end] as Word;
    return { node, name: node.name.slice(first.start, last.end) };
  });
}

// The number of words that all members share, from one end. Each member keeps one word or more:
// `taken` words at the other end are already removed.
function sharedCount(
  group: readonly Member[],
  at: (words: Word[], index: number) => Word | undefined,
  taken = 0,
): number {
  const [head] = group;
  if (!head) return 0;
  let count = 0;
  for (;;) {
    const key = at(head.words, count)?.key;
    const shared = group.every(({ words }) => words.length - taken - count > 1 && at(words, count)?.key === key);
    if (key === undefined || !shared) return count;
    count++;
  }
}

/**
 * The node that an entry of the feature file points to: the first one in the order of the tree.
 * With `line`, only a node on that line counts. A marked node is not a match: another node expands it.
 */
export function nodeOfEntry(node: TreeNode, entry: NamedFeature): TreeNode | undefined {
  const match =
    entry.function === undefined ? node.kind === 'file' && node.file === entry.file : node.name === entry.function;
  const line = entry.line === undefined || node.line === entry.line;
  if (!node.mark && node.file === entry.file && match && line) return node;
  for (const child of node.children) {
    const found = nodeOfEntry(child, entry);
    if (found) return found;
  }
  return undefined;
}
