import { describe, expect, it } from 'vitest';
import {
  CodeMapSchema,
  type Feature,
  isSameFileList,
  listMapEntries,
  type TreeNode,
} from '../src/code-map-contract/code-map-schema.ts';

const node = (id: string, extra: Partial<TreeNode> = {}): TreeNode => ({
  id,
  name: id,
  kind: 'function',
  file: 'a.ts',
  line: 1,
  children: [],
  ...extra,
});

const map = (root: TreeNode, features: Feature[] = []) => ({
  repo: 'r',
  language: 'typescript',
  entry: 'a.ts',
  root,
  features,
});

describe('the map schema', () => {
  it('accepts a tree with a mark that points to a node', () => {
    const root = node('n0', { kind: 'file', children: [node('n1'), node('n2', { mark: 'repeat', ref: 'n1' })] });
    expect(CodeMapSchema.safeParse(map(root)).success).toBe(true);
  });

  it('keeps the features in the list only: a node of the tree has no feature (S15)', () => {
    const root = { ...node('n0'), feature: { name: 'user', source: 'guessed' } };
    expect(CodeMapSchema.parse(map(root)).root).not.toHaveProperty('feature');
  });

  it.each([
    ['two nodes with one id', node('n0', { children: [node('n1'), node('n1')] })],
    ['a ref to a node that does not exist', node('n0', { children: [node('n1', { mark: 'repeat', ref: 'n9' })] })],
    ['a mark without a ref', node('n0', { children: [node('n1', { mark: 'recursion' })] })],
    ['a marked node with children', node('n0', { mark: 'repeat', ref: 'n0', children: [node('n1')] })],
    ['a line number of 0', node('n0', { line: 0 })],
  ])('refuses %s', (_name, root) => {
    expect(CodeMapSchema.safeParse(map(root)).success).toBe(false);
  });
});

describe('the functions that no code reaches in the map schema (S40b)', () => {
  const root = node('n0', { kind: 'file', children: [node('n1')] });
  const withUnreached = (...nodes: TreeNode[]) => ({ ...map(root), unreached: [{ file: 'a.test.ts', nodes }] });

  it('accepts a function with a mark that points to the tree, and a map without the field', () => {
    const unreached = node('n2', { children: [node('n3', { mark: 'repeat', ref: 'n1' })] });
    expect(CodeMapSchema.safeParse(withUnreached(unreached)).success).toBe(true);
    expect(CodeMapSchema.safeParse(map(root)).success).toBe(true);
  });

  it.each([
    ['a node id of the tree', withUnreached(node('n1'))],
    ['a ref to a node that does not exist', withUnreached(node('n2', { mark: 'repeat', ref: 'n9' }))],
    ['a file without functions', withUnreached()],
    [
      'a mark of the tree that points to an unreached function',
      {
        ...withUnreached(node('n2')),
        root: node('n0', { kind: 'file', children: [node('n1', { mark: 'repeat', ref: 'n2' })] }),
      },
    ],
    [
      'a feature on an unreached function',
      {
        ...withUnreached(node('n2')),
        features: [{ id: 'n2', name: 'dead', source: 'guessed', nodes: ['n2'], modules: ['a.test.ts'] }],
      },
    ],
  ])('refuses %s', (_name, wrongMap) => {
    expect(CodeMapSchema.safeParse(wrongMap).success).toBe(false);
  });
});

describe('the list of the tests in the map schema (S42a)', () => {
  const root = node('n0', { kind: 'file', children: [node('n1'), node('n2', { mark: 'repeat', ref: 'n1' })] });
  const withTests = (...tests: unknown[]) => ({
    ...map(root),
    unreached: [{ file: 'b.ts', nodes: [node('n3')] }],
    tests,
  });
  const testFile = (nodes: string[], type = 'unit') => ({ file: 'a.test.ts', type, nodes });

  it('accepts a test of a function of the tree, of an unreached function and of no function', () => {
    expect(CodeMapSchema.safeParse(withTests(testFile(['n1', 'n3']))).success).toBe(true);
    expect(CodeMapSchema.safeParse(withTests(testFile([], 'e2e'))).success).toBe(true);
    expect(CodeMapSchema.safeParse(map(root)).success).toBe(true);
  });

  it.each([
    ['a node id that does not exist', withTests(testFile(['n9']))],
    ['a node with a mark', withTests(testFile(['n2']))],
    ['an unknown type', withTests(testFile([], 'smoke'))],
    ['two tests of one file', withTests(testFile([]), testFile([]))],
    ['an empty list', withTests()],
  ])('refuses %s', (_name, wrongMap) => {
    expect(CodeMapSchema.safeParse(wrongMap).success).toBe(false);
  });
});

describe('the list of the features in the map schema', () => {
  // n1 is a feature with the part n2; n3 is below n1. n4 is the load of another module.
  const tree = () =>
    node('n0', {
      kind: 'file',
      children: [node('n1', { kind: 'file', children: [node('n3')] }), node('n2'), node('n4', { kind: 'file' })],
    });
  const feature = (id: string, extra: Partial<Feature> = {}): Feature => ({
    id,
    name: id,
    source: 'guessed',
    nodes: [id],
    modules: ['a.ts'],
    ...extra,
  });

  it('accepts a feature with its parts, and an action with the feature as its parent', () => {
    const features = [
      feature('n1', { nodes: ['n1', 'n2'], description: 'Does a thing.' }),
      feature('n3', { parent: 'n1' }),
    ];
    expect(CodeMapSchema.parse(map(tree(), features)).features).toEqual(features);
  });

  it('accepts the changed modules of a changed feature, also an empty list (S24)', () => {
    const features = [
      feature('n1', { change: 'changed', changedModules: ['a.ts'] }),
      feature('n3', { parent: 'n1', change: 'changed', changedModules: [] }),
    ];
    expect(CodeMapSchema.parse(map(tree(), features)).features).toEqual(features);
  });

  it('accepts the changed and the new modules of a new or changed feature (S25)', () => {
    const features = [
      feature('n1', { change: 'new', changedModules: ['a.ts', 'b.ts'], newModules: ['b.ts'] }),
      feature('n3', { parent: 'n1', change: 'changed', changedModules: ['a.ts'] }),
    ];
    expect(CodeMapSchema.parse(map(tree(), features)).features).toEqual(features);
  });

  it.each([
    ['a feature without a name', [feature('n1', { name: '' })]],
    ['an empty description', [feature('n1', { description: '' })]],
    ['two features with one id', [feature('n1'), feature('n1')]],
    ['a feature id that is not a node', [feature('n9')]],
    ['a feature node that is not the first node', [feature('n1', { nodes: ['n2', 'n1'] })]],
    ['a node that does not exist', [feature('n1', { nodes: ['n1', 'n9'] })]],
    ['a node that is not a sibling of the feature node', [feature('n1', { nodes: ['n1', 'n3'] })]],
    ['changed modules on a feature without a mark', [feature('n1', { changedModules: ['a.ts'] })]],
    ['new modules without changed modules', [feature('n1', { change: 'changed', newModules: ['a.ts'] })]],
    [
      'a new module that is not a changed module',
      [feature('n1', { change: 'new', changedModules: ['a.ts'], newModules: ['b.ts'] })],
    ],
    ['a node that comes two times', [feature('n1', { nodes: ['n1', 'n2', 'n2'] })]],
    [
      'a node that is a part of two features',
      [feature('n1', { nodes: ['n1', 'n2'] }), feature('n4', { nodes: ['n4', 'n2'] })],
    ],
    ['a part of the root', [feature('n0', { nodes: ['n0', 'n1'] })]],
    ['a parent that is not a feature', [feature('n3', { parent: 'n1' })]],
    ['a feature that is its own parent', [feature('n1', { parent: 'n1' })]],
    [
      'two features that are the parents of each other',
      [feature('n1', { parent: 'n3' }), feature('n3', { parent: 'n1' })],
    ],
    ['a feature without modules', [feature('n1', { modules: [] })]],
  ])('refuses %s', (_name, features) => {
    expect(CodeMapSchema.safeParse(map(tree(), features)).success).toBe(false);
  });
});

describe('a map with more than one entry file (S28b)', () => {
  const repoRoot = (children: TreeNode[]) => node('n0', { name: 'app', kind: 'repo', file: '.', children });
  const entryNode = (id: string, file: string) => node(id, { name: file, kind: 'file', file });
  const mapWithEntries = (root: TreeNode, entries: string[]) => ({ ...map(root), entry: entries[0], entries });

  it('accepts the root `repo` with one child for each entry file, in the order of `entries`', () => {
    const root = repoRoot([entryNode('n1', 'cli.ts'), entryNode('n2', 'web/main.tsx')]);
    const parsed = CodeMapSchema.parse(mapWithEntries(root, ['cli.ts', 'web/main.tsx']));
    expect(listMapEntries(parsed)).toEqual(['cli.ts', 'web/main.tsx']);
  });

  it('compares two lists of entry files file by file (qa of S28b)', () => {
    expect(isSameFileList(['a.ts', 'b.ts'], ['a.ts', 'b.ts'])).toBe(true);
    expect(isSameFileList(['b.ts', 'a.ts'], ['a.ts', 'b.ts'])).toBe(false);
    // A file name with a new line is one file: a join of the names would make the lists equal.
    expect(isSameFileList(['a.ts\nb.ts'], ['a.ts', 'b.ts'])).toBe(false);
  });

  it('reads an old map without `entries`: its entry file is `entry`', () => {
    const parsed = CodeMapSchema.parse(map(node('n0', { kind: 'file' })));
    expect(parsed).not.toHaveProperty('entries');
    expect(listMapEntries(parsed)).toEqual(['a.ts']);
  });

  it.each([
    ['the root `repo` without `entries`', map(repoRoot([entryNode('n1', 'a.ts')]))],
    ['`entries` with a root that is not `repo`', mapWithEntries(entryNode('n1', 'a.ts'), ['a.ts', 'b.ts'])],
    [
      '`entry` that is not the first of `entries`',
      {
        ...mapWithEntries(repoRoot([entryNode('n1', 'a.ts'), entryNode('n2', 'b.ts')]), ['a.ts', 'b.ts']),
        entry: 'b.ts',
      },
    ],
    ['`entries` with one file only', mapWithEntries(repoRoot([entryNode('n1', 'a.ts')]), ['a.ts'])],
    [
      'an entry file two times',
      mapWithEntries(repoRoot([entryNode('n1', 'a.ts'), entryNode('n2', 'a.ts')]), ['a.ts', 'a.ts']),
    ],
    [
      'children that are not the entry files',
      mapWithEntries(repoRoot([entryNode('n1', 'a.ts'), entryNode('n2', 'c.ts')]), ['a.ts', 'b.ts']),
    ],
    [
      'a node `repo` below the root',
      mapWithEntries(
        repoRoot([entryNode('n1', 'a.ts'), { ...entryNode('n2', 'b.ts'), children: [node('n3', { kind: 'repo' })] }]),
        ['a.ts', 'b.ts'],
      ),
    ],
  ])('refuses %s', (_name, codeMap) => {
    expect(CodeMapSchema.safeParse(codeMap).success).toBe(false);
  });
});
