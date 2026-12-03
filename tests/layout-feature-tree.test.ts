import { describe, expect, it } from 'vitest';
import { createUnreachedItem } from '../src/show-code-map/web-page/map-view/add-unreached-branch.ts';
import {
  APP_CARD_ID,
  describeFeatureTag,
  findFirstExpandedGroups,
  findFirstSentence,
  layoutFeatureTree,
  listFeatureGroups,
  listFeatureTags,
} from '../src/show-code-map/web-page/map-view/layout-feature-tree.ts';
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
const feature = (name: string, description?: string) => ({
  name,
  source: 'file' as const,
  ...(description === undefined ? {} : { description }),
});

// r0 → r1 «Account» → r2 «Log in» → r3 «Sign in with Google»
//                   → r4 «Log out»
//    → r5 «Chat messages»
//    → r6 «Reports»
function featureItems(): FeatureListItem[] {
  const root = node('r0', {
    children: [
      node('r1', {
        feature: feature('Account', 'The user signs in. The user signs out.'),
        children: [
          node('r2', {
            feature: feature('Log in'),
            children: [node('r3', { feature: feature('Sign in with Google') })],
          }),
          node('r4', { feature: feature('Log out') }),
        ],
      }),
      node('r5', { feature: feature('Chat messages', 'The user sends a message!') }),
      node('r6', { feature: feature('Reports') }),
    ],
  });
  return listFeatures(root, collectTestFeatures(root));
}

describe('the layout of the feature tree', () => {
  it('has the card of the functions that no code reaches below the card of the app, without a line', () => {
    const withoutCard = layoutFeatureTree(featureItems(), 'cc_api', new Set());
    const { nodes, edges } = layoutFeatureTree(featureItems(), 'cc_api', new Set(), createUnreachedItem(12, []));
    const app = nodes[0];
    const card = nodes[nodes.length - 1];
    expect(card).toMatchObject({
      id: 'unreached',
      type: 'unreachedCard',
      data: { kind: 'unreached', name: 'Not reached', summary: '12 functions that the app does not call' },
    });
    expect(card?.position.x).toBe(app?.position.x);
    expect(card?.position.y).toBeGreaterThan(Number(app?.position.y) + Number(app?.style?.height));
    expect(edges).toEqual(withoutCard.edges);
    expect(nodes.slice(0, -1)).toEqual(withoutCard.nodes);
  });

  it('gives the card of the functions that no code reaches the space of its mark (S39a)', () => {
    const findHeight = (editedFiles: string[]) => {
      const { nodes } = layoutFeatureTree([], 'cc_api', new Set(), createUnreachedItem(12, editedFiles));
      return Number(nodes[nodes.length - 1]?.style?.height);
    };
    expect(findHeight(['tests/new.test.ts'])).toBeGreaterThan(findHeight([]));
  });

  it('starts at the card of the app, then the features at the top, without the nodes of the code', () => {
    const { nodes, edges } = layoutFeatureTree(featureItems(), 'cc_api', new Set());
    expect(nodes.map((card) => card.data.name)).toEqual(['cc_api', 'Account', 'Chat messages', 'Reports']);
    expect(nodes[0]?.data).toMatchObject({ kind: 'app', summary: '3 features', actionCount: 3 });
    expect(nodes[1]?.data).toMatchObject({
      kind: 'feature',
      summary: 'The user signs in.',
      actionCount: 2,
      isExpanded: false,
    });
    expect(nodes[3]?.data.summary).toBeUndefined();
    expect(edges.map((edge) => `${edge.source}→${edge.target}`)).toEqual([
      `${APP_CARD_ID}→r1`,
      `${APP_CARD_ID}→r5`,
      `${APP_CARD_ID}→r6`,
    ]);
  });

  it('shows the features below an open group, from the left to the right', () => {
    const { nodes, edges } = layoutFeatureTree(featureItems(), 'cc_api', new Set(['r1']));
    expect(nodes.map((card) => card.data.name)).toEqual([
      'cc_api',
      'Account',
      'Log in',
      'Log out',
      'Chat messages',
      'Reports',
    ]);
    expect(edges.map((edge) => `${edge.source}→${edge.target}`)).toContain('r1→r2');
    const x = (id: string) => nodes.find((card) => card.id === id)?.position.x ?? 0;
    expect(x(APP_CARD_ID)).toBeLessThan(x('r1'));
    expect(x('r1')).toBeLessThan(x('r2'));
    const y = (id: string) => nodes.find((card) => card.id === id)?.position.y ?? 0;
    expect(y('r2')).toBeLessThan(y('r4'));
  });

  it('shows only the card of the app when the map has no features', () => {
    const { nodes, edges } = layoutFeatureTree([], 'empty', new Set());
    expect(nodes.map((card) => card.data.summary)).toEqual(['0 features']);
    expect(edges).toEqual([]);
  });

  it('shows one feature below the app', () => {
    const [account] = featureItems();
    const { nodes } = layoutFeatureTree(account ? [account] : [], 'one', new Set());
    expect(nodes.map((card) => `${card.data.name}: ${card.data.summary}`)).toEqual([
      'one: 1 feature',
      'Account: The user signs in.',
    ]);
  });

  it('gives a card with a mark a footer, and the marks to the card', () => {
    const items = featureItems().map((item) => (item.name === 'Reports' ? { ...item, change: 'new' as const } : item));
    const { nodes } = layoutFeatureTree(items, 'cc_api', new Set());
    const reports = nodes.find((card) => card.data.name === 'Reports');
    const chat = nodes.find((card) => card.data.name === 'Chat messages');
    expect(reports?.data.feature?.change).toBe('new');
    expect(Number(reports?.style?.height)).toBeGreaterThan(Number(chat?.style?.height));
  });

  it('gives a card a new line of tags when its tags and its actions do not fit on one line', () => {
    const findHeight = (name: string, marks: Partial<FeatureListItem>): number => {
      const items = featureItems().map((item) => (item.name === name ? { ...item, ...marks } : item));
      const card = layoutFeatureTree(items, 'cc_api', new Set()).nodes.find((item) => item.data.name === name);
      return Number(card?.style?.height);
    };
    const changed = { change: 'changed' as const };
    const changedAndStale = { change: 'changed' as const, isStale: true };
    // «Account» has 2 actions: «● Changed» and «⚠ Old description» need a second line.
    expect(findHeight('Account', changedAndStale)).toBeGreaterThan(findHeight('Account', changed));
    // «Reports» has no actions: the two tags fit on one line.
    expect(findHeight('Reports', changedAndStale)).toBe(findHeight('Reports', changed));
    expect(listFeatureTags({ ...featureItems()[0], ...changedAndStale } as FeatureListItem)).toEqual([
      { sign: '●', word: 'Changed', className: 'change-mark--changed' },
      { sign: '⚠', word: 'Old description', className: 'feature-tag--stale' },
    ]);
  });

  it('gives a feature the tag of its test coverage with a meter, the same in an open and a closed group', () => {
    const coverage = { coveredCount: 2, functionCount: 3 };
    const withMarks = (marks: Partial<FeatureListItem>): FeatureListItem[] =>
      featureItems().map((item) => (item.name === 'Account' ? { ...item, ...marks } : item));
    const account = withMarks({ coverage }).find((item) => item.name === 'Account');
    const tags = listFeatureTags(account);
    expect(tags).toEqual([{ sign: '', word: '66%', className: 'feature-tag--coverage', coveragePercent: 66 }]);
    expect(tags.map(describeFeatureTag)).toEqual(['66% tested']);
    expect(listFeatureTags(featureItems().find((item) => item.name === 'Account'))).toEqual([]);
    const findHeight = (expandedIds: ReadonlySet<string>, list: FeatureListItem[]): number =>
      Number(
        layoutFeatureTree(list, 'cc_api', expandedIds).nodes.find((card) => card.data.name === 'Account')?.style
          ?.height,
      );
    expect(findHeight(new Set(), withMarks({ coverage }))).toBe(findHeight(new Set(['r1']), withMarks({ coverage })));
    // The width of the meter counts: «● Changed», the meter with «66%» and the 2 actions do not fit on one line.
    const changed = { change: 'changed' as const };
    expect(findHeight(new Set(), withMarks({ ...changed, coverage }))).toBeGreaterThan(
      findHeight(new Set(), withMarks(changed)),
    );
  });

  it('finds the first sentence of a description', () => {
    expect(findFirstSentence('The user signs in. Then the page opens.')).toBe('The user signs in.');
    expect(findFirstSentence('It sends v1.2 of the file? Yes.')).toBe('It sends v1.2 of the file?');
    expect(findFirstSentence('No full stop')).toBe('No full stop');
  });

  it('opens all of the groups of a small map, and only the groups above a mark in a large map', () => {
    const items = featureItems();
    expect(listFeatureGroups(items)).toEqual(new Set(['r1', 'r2']));
    expect(findFirstExpandedGroups(items)).toEqual(new Set(['r1', 'r2']));
    const many = [
      ...items.map((item) => (item.name === 'Sign in with Google' ? { ...item, change: 'changed' as const } : item)),
      ...Array.from(
        { length: 40 },
        (_, index) => ({ ...items[5], id: `x${index}`, name: `Extra ${index}` }) as FeatureListItem,
      ),
    ];
    expect(findFirstExpandedGroups(many)).toEqual(new Set(['r2', 'r1']));
  });
});
