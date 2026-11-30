import { describe, expect, it } from 'vitest';
import type { Feature } from '../src/code-map-contract/code-map-schema.ts';
import { indexNodes } from '../src/code-map-contract/find-feature-branch.ts';
import {
  findChangedBranches,
  findNewlyMarkedFeatures,
} from '../src/show-code-map/web-page/map-view/find-changed-branches.ts';
import { nestFeatureParts } from '../src/show-code-map/web-page/map-view/nest-feature-parts.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

const node = (id: string, file: string, extra: Partial<FeatureTreeNode> = {}): FeatureTreeNode => ({
  id,
  name: id,
  kind: 'function',
  file,
  line: 1,
  children: [],
  ...extra,
});
const named = (name: string) => ({ name, source: 'file' as const });

// n0 src/index.ts
// ├ n1 «Store» src/store.ts → n2 src/store.ts, n3 src/log.ts → n4 src/log.ts
// ├ n5 «Report» src/report.ts → n6 src/log.ts (`repeat` of n3: the shared code)
// ├ n7 «Audit» src/audit.ts (the load of a module) → n8 src/audit.ts
// ├ n9 (a part of «Audit»: a call into its module) src/audit.ts → n10 src/audit-format.ts
// └ n11 «Other» src/other.ts → n12 src/other.ts
function buildTree(): FeatureTreeNode {
  return node('n0', 'src/index.ts', {
    kind: 'file',
    children: [
      node('n1', 'src/store.ts', {
        feature: named('Store'),
        children: [node('n2', 'src/store.ts'), node('n3', 'src/log.ts', { children: [node('n4', 'src/log.ts')] })],
      }),
      node('n5', 'src/report.ts', {
        feature: named('Report'),
        children: [node('n6', 'src/log.ts', { mark: 'repeat', ref: 'n3' })],
      }),
      node('n7', 'src/audit.ts', {
        kind: 'file',
        feature: { ...named('Audit'), parts: ['n9'] },
        children: [node('n8', 'src/audit.ts')],
      }),
      node('n9', 'src/audit.ts', { children: [node('n10', 'src/audit-format.ts')] }),
      node('n11', 'src/other.ts', { feature: named('Other'), children: [node('n12', 'src/other.ts')] }),
    ],
  });
}

/** The green nodes and the opened nodes, each in order, for the marks by the name of the feature. */
function findForMarks(marks: Record<string, Pick<Feature, 'change' | 'changedModules'>>) {
  const full = buildTree();
  const features = collectTestFeatures(full).map((feature) => ({ ...feature, ...marks[feature.name] }));
  const nested = nestFeatureParts(full, features);
  const { changedNodes, openedNodes } = findChangedBranches(indexNodes(full), indexNodes(nested), features);
  return { changed: [...changedNodes].sort(), opened: [...openedNodes].sort() };
}

describe('the green nodes and the open branches of the new and the changed features (S24)', () => {
  it('makes only the nodes of the changed files of a changed feature green, and opens its branch', () => {
    const { changed, opened } = findForMarks({ Store: { change: 'changed', changedModules: ['src/log.ts'] } });
    expect(changed).toEqual(['n3', 'n4']);
    expect(opened).toEqual(['n0', 'n1', 'n2', 'n3', 'n4']);
  });

  it('makes each node of the branch of a new feature green, also the nodes of its parts', () => {
    const { changed, opened } = findForMarks({ Audit: { change: 'new' } });
    expect(changed).toEqual(['n10', 'n7', 'n8', 'n9']);
    // The page moves the part n9 below the box n7: the path to n10 goes through n7.
    expect(opened).toEqual(['n0', 'n10', 'n7', 'n8', 'n9']);
  });

  it('makes the changed shared code green, and opens the path to it in the other branch', () => {
    const { changed, opened } = findForMarks({ Report: { change: 'changed', changedModules: ['src/log.ts'] } });
    expect(changed).toEqual(['n3', 'n4', 'n6']);
    expect(opened).toEqual(['n0', 'n1', 'n3', 'n4', 'n5', 'n6']);
  });

  it('makes each node of the branch green when a changed feature has no list', () => {
    expect(findForMarks({ Store: { change: 'changed' } }).changed).toEqual(['n1', 'n2', 'n3', 'n4']);
  });

  it('opens the branch of a changed feature with an empty list, and makes no node green', () => {
    const { changed, opened } = findForMarks({ Other: { change: 'changed', changedModules: [] } });
    expect(changed).toEqual([]);
    expect(opened).toEqual(['n0', 'n11', 'n12']);
  });

  it('gives nothing for a feature without a mark, also with an old list', () => {
    expect(findForMarks({ Store: { changedModules: ['src/log.ts'] } })).toEqual({ changed: [], opened: [] });
  });
});

describe('the new marks of a map with the same tree (qa of S24)', () => {
  const feature = (id: string, mark: Pick<Feature, 'change' | 'changedModules'> = {}) => ({ id, nodes: [id], ...mark });
  const findIds = (earlier: ReturnType<typeof feature>[], features: ReturnType<typeof feature>[]) =>
    findNewlyMarkedFeatures(earlier, features).map((item) => item.id);

  it('gives a feature with a new mark, also when an earlier mark opened the same path', () => {
    const earlier = [feature('n1', { change: 'changed', changedModules: ['src/log.ts'] }), feature('n5')];
    const features = [
      feature('n1', { change: 'changed', changedModules: ['src/log.ts'] }),
      feature('n5', { change: 'new' }),
    ];
    expect(findIds(earlier, features)).toEqual(['n5']);
  });

  it('gives a feature with other changed files, and not a feature with the same mark', () => {
    const earlier = [
      feature('n1', { change: 'changed', changedModules: ['src/log.ts'] }),
      feature('n5', { change: 'new' }),
    ];
    const features = [
      feature('n1', { change: 'changed', changedModules: ['src/log.ts', 'src/store.ts'] }),
      feature('n5', { change: 'new' }),
    ];
    expect(findIds(earlier, features)).toEqual(['n1']);
  });

  it('gives no feature after a review: a removed mark opens nothing', () => {
    expect(findIds([feature('n1', { change: 'new' })], [feature('n1')])).toEqual([]);
  });
});
