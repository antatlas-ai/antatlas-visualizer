import { describe, expect, it } from 'vitest';
import {
  countMarks,
  type FeatureRow,
  findAncestorIds,
  findGroupsAbove,
  groupFeatures,
  listFeatureGroups,
} from '../src/show-code-map/web-page/map-view/group-features.ts';
import { type FeatureListItem, listFeatures } from '../src/show-code-map/web-page/map-view/list-features.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

const node = (id: string, extra: Partial<FeatureTreeNode> = {}): FeatureTreeNode => ({
  id,
  name: id,
  kind: 'function',
  file: 'a.js',
  line: 1,
  children: [],
  ...extra,
});
const guessed = (name: string) => ({ name, source: 'guessed' as const });
const router = (id: string, file: string, name: string, children: FeatureTreeNode[]): FeatureTreeNode =>
  node(id, { kind: 'file', file, name: file, feature: guessed(name), children });
const action = (
  id: string,
  nodeName: string,
  file: string,
  line: number,
  name: string,
  children: FeatureTreeNode[] = [],
) => node(id, { name: nodeName, file, line, feature: guessed(name), children });

// r0 → r1 «Account» routes/userRouter.js → r2 «Log in» → r3 «Sign in with Google»
//                                        → r4 «Log out»
//    → r5 «Chat messages» routes/messageRouter.js → r6 «Send a message»
//    → r7 «Reports» routes/reportRouter.js
function featureItems(): FeatureListItem[] {
  const root = node('r0', {
    children: [
      router('r1', 'routes/userRouter.js', 'Account', [
        action('r2', 'UserController.login', 'controllers/user.js', 10, 'Log in', [
          action('r3', 'UserController.loginGoogle', 'controllers/user.js', 20, 'Sign in with Google'),
        ]),
        action('r4', 'UserController.logout', 'controllers/user.js', 30, 'Log out'),
      ]),
      router('r5', 'routes/messageRouter.js', 'Chat messages', [
        action('r6', 'MessageController.send', 'controllers/message.js', 5, 'Send a message'),
      ]),
      router('r7', 'routes/reportRouter.js', 'Reports', []),
    ],
  });
  return listFeatures(root, collectTestFeatures(root));
}

/** A short form of a line: the indent of its level, its name, and its state. */
const describeRows = (rows: readonly FeatureRow[]): string[] =>
  rows.map((row) => {
    const chevron = row.featureCountBelow === 0 ? ' ' : row.isExpanded ? '▾' : '▸';
    const count = row.featureCountBelow > 0 ? ` (${row.featureCountBelow})` : '';
    return `${'  '.repeat(row.level - 1)}${chevron} ${row.feature.name}${count}${row.isContext ? ' [context]' : ''}`;
  });

describe('the grouped feature list', () => {
  it('shows only the features at the top without a query, collapsed, with the number of the features below', () => {
    expect(describeRows(groupFeatures(featureItems(), '', new Set()))).toEqual([
      '▸ Account (3)',
      '▸ Chat messages (1)',
      '  Reports',
    ]);
  });

  it('shows the features below an open group, and keeps a group below it collapsed until it opens', () => {
    const items = featureItems();
    expect(describeRows(groupFeatures(items, '', new Set(['r1'])))).toEqual([
      '▾ Account (3)',
      '  ▸ Log in (1)',
      '    Log out',
      '▸ Chat messages (1)',
      '  Reports',
    ]);
    expect(describeRows(groupFeatures(items, '', new Set(['r1', 'r2'])))).toContain('      Sign in with Google');
  });

  it('shows the sum of the marks below a collapsed group, and no sum for an open group', () => {
    const items = featureItems().map((item) => {
      if (item.name === 'Log out') return { ...item, change: 'changed' as const };
      if (item.name === 'Sign in with Google') return { ...item, change: 'new' as const, editedFiles: ['a.js'] };
      return item;
    });
    const [account] = groupFeatures(items, '', new Set());
    expect(account?.marksBelow).toEqual({ new: 1, changed: 1, edited: 1 });
    const openRows = groupFeatures(items, '', new Set(['r1']));
    expect(openRows[0]?.marksBelow).toBeUndefined();
    expect(openRows.find((row) => row.feature.name === 'Log in')?.marksBelow).toEqual({
      new: 1,
      changed: 0,
      edited: 1,
    });
    expect(
      groupFeatures(items, '', new Set()).find((row) => row.feature.name === 'Reports')?.marksBelow,
    ).toBeUndefined();
  });

  it('opens each group with a match for a query, and shows a group above a match as context', () => {
    expect(describeRows(groupFeatures(featureItems(), 'google', new Set()))).toEqual([
      '▾ Account (3) [context]',
      '  ▾ Log in (1) [context]',
      '      Sign in with Google',
    ]);
  });

  it('shows all of the features below a group that matches by its name, its node name or its file', () => {
    const allOfAccount = ['▾ Account (3)', '  ▾ Log in (1)', '      Sign in with Google', '    Log out'];
    expect(describeRows(groupFeatures(featureItems(), 'ACCOUNT', new Set()))).toEqual(allOfAccount);
    expect(describeRows(groupFeatures(featureItems(), 'userRouter', new Set()))).toEqual(allOfAccount);
  });

  it('finds the features of a file, also when their group is at another file', () => {
    expect(describeRows(groupFeatures(featureItems(), 'controllers/message', new Set()))).toEqual([
      '▾ Chat messages (1) [context]',
      '    Send a message',
    ]);
  });

  it('shows only the features with a mark and the groups above them, also below a group that matches the query', () => {
    const items = featureItems().map((item) => {
      if (item.name === 'Log out') return { ...item, change: 'changed' as const };
      if (item.name === 'Sign in with Google') return { ...item, change: 'new' as const, editedFiles: ['a.js'] };
      if (item.name === 'Reports') return { ...item, change: 'changed' as const };
      return item;
    });
    expect(describeRows(groupFeatures(items, '', new Set(), 'changed'))).toEqual([
      '▾ Account (3) [context]',
      '    Log out',
      '  Reports',
    ]);
    expect(describeRows(groupFeatures(items, '', new Set(), 'edited'))).toEqual([
      '▾ Account (3) [context]',
      '  ▾ Log in (1) [context]',
      '      Sign in with Google',
    ]);
    expect(describeRows(groupFeatures(items, 'account', new Set(), 'changed'))).toEqual([
      '▾ Account (3) [context]',
      '    Log out',
    ]);
    expect(groupFeatures(items, 'chat', new Set(), 'new')).toEqual([]);
  });

  it('counts the features with each mark, and gives nothing without a mark', () => {
    const items = featureItems();
    expect(countMarks(items)).toBeUndefined();
    const marked = items.map((item) => (item.name === 'Log in' ? { ...item, change: 'new' as const } : item));
    expect(countMarks(marked)).toEqual({ new: 1, changed: 0, edited: 0 });
  });

  it('shows no line when nothing matches', () => {
    expect(groupFeatures(featureItems(), 'nothing like this', new Set())).toEqual([]);
  });

  it('gives the ids of the features above a feature, from its parent to the top', () => {
    const items = featureItems();
    expect(findAncestorIds(items, 'r3')).toEqual(['r2', 'r1']);
    expect(findAncestorIds(items, 'r1')).toEqual([]);
    expect(findAncestorIds(items, 'n99')).toEqual([]);
  });
});

describe('the groups of the features (S55: before, in `layout-feature-tree.ts`)', () => {
  it('lists the features with features below them', () => {
    expect(listFeatureGroups(featureItems())).toEqual(new Set(['r1', 'r2', 'r5']));
  });

  it('finds the features above each selected feature', () => {
    const items = featureItems();
    expect(findGroupsAbove(items, (item) => item.name === 'Sign in with Google')).toEqual(new Set(['r2', 'r1']));
    expect(findGroupsAbove(items, (item) => item.name === 'Reports')).toEqual(new Set());
  });
});
