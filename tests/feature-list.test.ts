import { describe, expect, it } from 'vitest';
import type { TreeNode } from '../src/shared/map.ts';
import { featureLabel, filterFeatures, highlightOf, listFeatures } from '../src/web/lib/features.ts';

const node = (id: string, extra: Partial<TreeNode> = {}): TreeNode => ({
  id,
  name: id,
  kind: 'function',
  file: 'a.js',
  line: 1,
  children: [],
  ...extra,
});
const guessed = (name: string) => ({ name, source: 'guessed' as const });

// n0 → n1 (dispatch) → n2 «user» → n3 «login» → n4, n5 (repeat of n8)
//                    → n6 «profile» → n7 → n8 → n9
//    → n10
function tree(): TreeNode {
  return node('n0', {
    children: [
      node('n1', {
        children: [
          node('n2', {
            name: 'routes/userRouter.js',
            feature: guessed('user'),
            children: [
              node('n3', {
                name: 'UserController.login',
                feature: guessed('login'),
                children: [node('n4'), node('n5', { mark: 'repeat', ref: 'n8' })],
              }),
            ],
          }),
          node('n6', {
            name: 'routes/profileRouter.js',
            feature: guessed('profile'),
            children: [node('n7', { children: [node('n8', { children: [node('n9')] })] })],
          }),
        ],
      }),
      node('n10'),
    ],
  });
}

describe('the feature list of the page', () => {
  it('lists the features in the order of the tree, with the path of names', () => {
    expect(listFeatures(tree()).map(featureLabel)).toEqual(['user', 'user › login', 'profile']);
  });

  it('gives the place and the description of each feature', () => {
    const root = tree();
    const login = root.children[0]?.children[0]?.children[0];
    if (login) login.feature = { name: 'Log in', source: 'file', description: 'Checks the password.' };
    expect(listFeatures(root).map(({ path, where, description }) => [path.at(-1), where, description])).toEqual([
      ['user', 'a.js:1', undefined],
      ['Log in', 'a.js:1', 'Checks the password.'],
      ['profile', 'a.js:1', undefined],
    ]);
  });

  it('finds a feature by a part of its label or of its node name', () => {
    const items = listFeatures(tree());
    expect(filterFeatures(items, 'LOG').map(featureLabel)).toEqual(['user › login']);
    expect(filterFeatures(items, 'profileRouter').map(featureLabel)).toEqual(['profile']);
    expect(filterFeatures(items, '  ')).toHaveLength(3);
  });

  it('highlights the path from the entry point and all of the nodes below the feature', () => {
    const { lit, below } = highlightOf(tree(), 'n3');
    expect([...lit].sort()).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5'].sort());
    expect([...below].sort()).toEqual(['n3', 'n4', 'n5']);
  });

  it('marks the code that a repeat node points to as shared', () => {
    const { lit, shared } = highlightOf(tree(), 'n2');
    expect(lit.has('n8')).toBe(false);
    expect([...shared].sort()).toEqual(['n8', 'n9']);
    expect(lit.has('n6')).toBe(false);
    expect(lit.has('n10')).toBe(false);
  });

  it('highlights nothing for an id that is not in the tree', () => {
    const { lit, below, shared } = highlightOf(tree(), 'n99');
    expect(lit.size + below.size + shared.size).toBe(0);
  });
});
