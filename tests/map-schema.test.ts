import { describe, expect, it } from 'vitest';
import { CodeMapSchema, type TreeNode } from '../src/map/code-map.ts';

const node = (id: string, extra: Partial<TreeNode> = {}): TreeNode => ({
  id,
  name: id,
  kind: 'function',
  file: 'a.ts',
  line: 1,
  children: [],
  ...extra,
});

const map = (root: TreeNode) => ({ repo: 'r', language: 'typescript', entry: 'a.ts', root });
const namer = (parts: string[]) => ({ name: 'namer', source: 'guessed' as const, parts });

describe('the map schema', () => {
  it('accepts a tree with a mark that points to a node', () => {
    const root = node('n0', { kind: 'file', children: [node('n1'), node('n2', { mark: 'repeat', ref: 'n1' })] });
    expect(CodeMapSchema.safeParse(map(root)).success).toBe(true);
  });

  it('accepts a node at the top of a feature', () => {
    const root = node('n0', { children: [node('n1', { feature: { name: 'user', source: 'guessed' } })] });
    expect(CodeMapSchema.safeParse(map(root)).success).toBe(true);
  });

  it('accepts the parts of a feature: the siblings of the feature node', () => {
    const root = node('n0', { children: [node('n1', { kind: 'file', feature: namer(['n2']) }), node('n2')] });
    expect(CodeMapSchema.parse(map(root)).root.children[0]?.feature?.parts).toEqual(['n2']);
  });

  it('keeps the description of a feature', () => {
    const feature = { name: 'Log in', source: 'file' as const, description: 'Checks the password.' };
    const parsed = CodeMapSchema.parse(map(node('n0', { feature })));
    expect(parsed.root.feature).toEqual(feature);
  });

  it.each([
    ['a feature without a name', node('n0', { feature: { name: '', source: 'file' } })],
    ['an empty description', node('n0', { feature: { name: 'user', source: 'file', description: '' } })],
    ['two nodes with one id', node('n0', { children: [node('n1'), node('n1')] })],
    ['a ref to a node that does not exist', node('n0', { children: [node('n1', { mark: 'repeat', ref: 'n9' })] })],
    ['a mark without a ref', node('n0', { children: [node('n1', { mark: 'recursion' })] })],
    ['a marked node with children', node('n0', { mark: 'repeat', ref: 'n0', children: [node('n1')] })],
    ['a line number of 0', node('n0', { line: 0 })],
    [
      'a part that is not a sibling of the feature node',
      node('n0', { children: [node('n1', { feature: namer(['n2']), children: [node('n2')] })] }),
    ],
    ['a feature node that is its own part', node('n0', { children: [node('n1', { feature: namer(['n1']) })] })],
    ['an empty list of parts', node('n0', { children: [node('n1', { feature: namer([]) }), node('n2')] })],
    ['parts on the root', node('n0', { feature: namer(['n0']) })],
  ])('refuses %s', (_name, root) => {
    expect(CodeMapSchema.safeParse(map(root)).success).toBe(false);
  });
});
