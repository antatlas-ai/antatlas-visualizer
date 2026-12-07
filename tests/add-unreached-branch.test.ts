import { describe, expect, it } from 'vitest';
import type { TreeNode, UnreachedFile } from '../src/code-map-contract/code-map-schema.ts';
import {
  addUnreachedBranch,
  countUnreachedFunctions,
  createUnreachedItem,
  findUnreachedGroups,
  formatUnreachedLabel,
  openUnreachedBranch,
  type PageNode,
  updateUnreachedCollapse,
} from '../src/show-code-map/web-page/map-view/add-unreached-branch.ts';
import { buildVisibleTree, findBranchesBelowRoot } from '../src/show-code-map/web-page/map-view/collapse-branches.ts';
import { hideEditedMarks, layoutTree } from '../src/show-code-map/web-page/map-view/layout-tree.ts';

const node = (id: string, extra: Partial<TreeNode> = {}): TreeNode => ({
  id,
  name: id,
  kind: 'function',
  file: 'a.ts',
  line: 1,
  children: [],
  ...extra,
});

const ROOT = node('n0', { name: 'index.ts', kind: 'file', file: 'index.ts', children: [node('n1')] });

// scripts.ts                       → n2
// tests/login.test.ts              → n3 → n1 (repeat)
// tests/fixtures/app/src/main.ts   → n5, n6 (no code)
// tests/support/git.ts             → n7
const UNREACHED: UnreachedFile[] = [
  { file: 'scripts.ts', nodes: [node('n2', { file: 'scripts.ts' })] },
  {
    file: 'tests/fixtures/app/src/main.ts',
    nodes: [node('n5', { kind: 'method' }), node('n6', { kind: 'method', isAbstract: true })],
  },
  {
    file: 'tests/login.test.ts',
    nodes: [node('n3', { children: [node('n4', { mark: 'repeat', ref: 'n1' })] })],
  },
  { file: 'tests/support/git.ts', nodes: [node('n7')] },
];

/** The names of the nodes, with two spaces for each level. */
function listNames(root: PageNode, level = 0): string[] {
  return [`${'  '.repeat(level)}${root.name}`, ...root.children.flatMap((child) => listNames(child, level + 1))];
}

describe('the branch of the functions that no code reaches', () => {
  it('is the last child of the root: the folders, the files, then the functions with their calls', () => {
    expect(listNames(addUnreachedBranch(ROOT, UNREACHED))).toEqual([
      'index.ts',
      '  n1',
      '  Not reached · 4 functions',
      '    tests/',
      '      tests/fixtures/app/src/',
      '        tests/fixtures/app/src/main.ts',
      '          n5',
      '          n6',
      '      tests/support/',
      '        tests/support/git.ts',
      '          n7',
      '      tests/login.test.ts',
      '        n3',
      '          n4',
      '    scripts.ts',
      '      n2',
    ]);
    expect(ROOT.children).toHaveLength(1);
  });

  it('does not change a map without these functions', () => {
    expect(addUnreachedBranch(ROOT, [])).toBe(ROOT);
    expect(findUnreachedGroups([])).toEqual(new Set());
    expect(countUnreachedFunctions([])).toBe(0);
  });

  it('counts the functions with code one time: not a repeat, and not a function without code', () => {
    expect(countUnreachedFunctions(UNREACHED)).toBe(4);
    expect(createUnreachedItem(1, [])?.summary).toBe('1 function that the app does not call');
    expect(createUnreachedItem(4, [])?.summary).toBe('4 functions that the app does not call');
  });

  it('opens one level at a time: the branch, its folders and its files are closed at first', () => {
    const root = addUnreachedBranch(ROOT, UNREACHED);
    const closed = findUnreachedGroups(UNREACHED);
    expect(listNames(buildVisibleTree(root, closed).root)).toEqual(['index.ts', '  n1', '  Not reached · 4 functions']);
    closed.delete('unreached');
    expect(listNames(buildVisibleTree(root, closed).root)).toEqual([
      'index.ts',
      '  n1',
      '  Not reached · 4 functions',
      '    tests/',
      '    scripts.ts',
    ]);
    const allClosed = findBranchesBelowRoot(root);
    for (const id of findUnreachedGroups(UNREACHED)) expect(allClosed).toContain(id);
  });

  it('keeps the id of a folder and of a file when the functions change: a closed folder stays closed', () => {
    const changed = UNREACHED.map(({ file }, index) => ({ file, nodes: [node(`m${index}`)] }));
    expect(findUnreachedGroups(changed)).toEqual(findUnreachedGroups(UNREACHED));
  });

  it('opens by one level after a click on the card, also below a closed root and with open folders', () => {
    const oneLevel = ['index.ts', '  n1', '  Not reached · 4 functions', '    tests/', '    scripts.ts'];
    const root = addUnreachedBranch(ROOT, UNREACHED);
    for (const collapsed of [new Set(['n0', ...findUnreachedGroups(UNREACHED)]), new Set<string>()]) {
      const opened = openUnreachedBranch(collapsed, 'n0', UNREACHED);
      expect(listNames(buildVisibleTree(root, opened).root)).toEqual(oneLevel);
    }
    // The other collapsed nodes of the map stay.
    expect(openUnreachedBranch(new Set(['n1']), 'n0', UNREACHED)).toContain('n1');
  });

  it('closes a new folder, and no function of other code, when the functions change below the same tree', () => {
    const next: UnreachedFile[] = [...UNREACHED, { file: 'tools/new.ts', nodes: [node('n8')] }];
    // The user closed the function `n3` and the node `n1` of the map, and opened `tests/`.
    const collapsed = new Set(['n1', 'n3', 'unreached:scripts.ts']);
    expect(updateUnreachedCollapse(collapsed, UNREACHED, next)).toEqual(
      new Set(['n1', 'unreached:scripts.ts', 'unreached:tools/', 'unreached:tools/new.ts']),
    );
  });

  it('has dashed lines, which are not calls, and one number on its closed box', async () => {
    const { root, hiddenCounts } = buildVisibleTree(
      addUnreachedBranch(ROOT, UNREACHED),
      new Set(['unreached:tests/', 'unreached:scripts.ts']),
    );
    const { nodes, edges } = await layoutTree(root, [], hiddenCounts);
    const dashedTargets = edges.filter((edge) => edge.className === 'tree-edge--group').map((edge) => edge.target);
    expect(dashedTargets).toEqual(['unreached', 'unreached:tests/', 'unreached:scripts.ts']);
    expect(nodes.find((item) => item.id === 'unreached:tests/')?.data.label).toBe('tests/\n▸ +10');
    const closed = buildVisibleTree(addUnreachedBranch(ROOT, UNREACHED), new Set(['unreached']));
    const closedLayout = await layoutTree(closed.root, [], closed.hiddenCounts);
    const branch = closedLayout.nodes.find((item) => item.id === 'unreached');
    expect(branch?.data.label).toBe('Not reached · 4 functions\n▸');
    expect(branch?.domAttributes).toEqual({ 'aria-expanded': false });
  });

  it('has a dashed line to each function of a file, and a normal line from a function to its calls', async () => {
    const { edges } = await layoutTree(addUnreachedBranch(ROOT, UNREACHED), []);
    const findClass = (target: string) => edges.find((edge) => edge.target === target)?.className;
    expect(findClass('n3')).toBe('tree-edge--group');
    expect(findClass('n4')).toBeUndefined();
    expect(findClass('n1')).toBeUndefined();
  });

  it('shows a changed file that is in no feature: the mark of its box and of its card (S39a)', async () => {
    const { nodes } = await layoutTree(addUnreachedBranch(ROOT, UNREACHED, true), []);
    const branch = nodes.find((item) => item.id === 'unreached');
    expect(branch?.data).toMatchObject({ label: 'Not reached · 4 functions ✎ edited', isEdited: true });
    expect(branch?.className).toContain('tree-node--edited');
    const hidden = hideEditedMarks({ nodes, edges: [], width: 0, height: 0 }).nodes;
    expect(hidden.find((item) => item.id === 'unreached')?.data.label).toBe('Not reached · 4 functions');
    const item = createUnreachedItem(4, ['tests/new.test.ts']);
    expect(item).toMatchObject({ editedFiles: ['tests/new.test.ts'], outsideFiles: ['tests/new.test.ts'] });
    expect(formatUnreachedLabel(item?.summary ?? '', ['Edited'])).toBe(
      'Not reached, 4 functions that the app does not call, Edited. Enter shows them in «Code calls».',
    );
  });

  it('has its branch and its card for a changed file also in a map without these functions (S39a)', () => {
    expect(listNames(addUnreachedBranch(ROOT, [], true))).toEqual(['index.ts', '  n1', '  Not reached · 0 functions']);
    expect(createUnreachedItem(0, ['tools/new.ts'])?.summary).toBe('0 functions that the app does not call');
    expect(createUnreachedItem(0, [])).toBeUndefined();
  });
});
