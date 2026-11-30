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

type ChangeMark = Pick<Feature, 'change' | 'changedModules' | 'newModules'>;

/** The green, the blue and the opened nodes, each in order, for the marks by the name of the feature. */
function findForMarks(marks: Record<string, ChangeMark>) {
  const full = buildTree();
  const features = collectTestFeatures(full).map((feature) => ({ ...feature, ...marks[feature.name] }));
  const nested = nestFeatureParts(full, features);
  const { newNodes, changedNodes, openedNodes } = findChangedBranches(indexNodes(full), indexNodes(nested), features);
  return { green: [...newNodes].sort(), blue: [...changedNodes].sort(), opened: [...openedNodes].sort() };
}

describe('the colored nodes and the open branches of the new and the changed features (S24, S25)', () => {
  it('makes only the nodes of the changed files of a changed feature blue, and opens its branch', () => {
    const { green, blue, opened } = findForMarks({ Store: { change: 'changed', changedModules: ['src/log.ts'] } });
    expect(green).toEqual([]);
    expect(blue).toEqual(['n3', 'n4']);
    expect(opened).toEqual(['n0', 'n1', 'n2', 'n3', 'n4']);
  });

  it('makes the nodes of a new file of a changed feature green, and the other changed files blue', () => {
    const { green, blue } = findForMarks({
      Store: { change: 'changed', changedModules: ['src/log.ts', 'src/store.ts'], newModules: ['src/log.ts'] },
    });
    expect(green).toEqual(['n3', 'n4']);
    expect(blue).toEqual(['n1', 'n2']);
  });

  it('makes each node of the branch of a new feature without a list green, also the nodes of its parts', () => {
    const { green, blue, opened } = findForMarks({ Audit: { change: 'new' } });
    expect(green).toEqual(['n10', 'n7', 'n8', 'n9']);
    expect(blue).toEqual([]);
    // The page moves the part n9 below the box n7: the path to n10 goes through n7.
    expect(opened).toEqual(['n0', 'n10', 'n7', 'n8', 'n9']);
  });

  it('colors in the branch of a new feature only the new and the changed files, and opens the full branch', () => {
    const { green, blue, opened } = findForMarks({
      Audit: {
        change: 'new',
        changedModules: ['src/audit-format.ts', 'src/audit.ts'],
        newModules: ['src/audit-format.ts'],
      },
    });
    expect(green).toEqual(['n10']);
    expect(blue).toEqual(['n7', 'n8', 'n9']);
    expect(opened).toEqual(['n0', 'n10', 'n7', 'n8', 'n9']);
    // A file that existed and did not change has no color, also in the branch of a new feature.
    const unchanged = findForMarks({
      Audit: { change: 'new', changedModules: ['src/audit-format.ts'], newModules: ['src/audit-format.ts'] },
    });
    expect(unchanged).toMatchObject({ green: ['n10'], blue: [] });
  });

  it('makes the changed shared code blue, and opens the path to it in the other branch', () => {
    const { blue, opened } = findForMarks({ Report: { change: 'changed', changedModules: ['src/log.ts'] } });
    expect(blue).toEqual(['n3', 'n4', 'n6']);
    expect(opened).toEqual(['n0', 'n1', 'n3', 'n4', 'n5', 'n6']);
  });

  it('makes a node with the two colors blue: the changes stay blue', () => {
    const { green, blue } = findForMarks({
      Store: { change: 'new', changedModules: ['src/log.ts'], newModules: ['src/log.ts'] },
      Report: { change: 'changed', changedModules: ['src/log.ts'] },
    });
    expect(green).toEqual([]);
    expect(blue).toEqual(['n3', 'n4', 'n6']);
  });

  it('makes each node of the branch blue when a changed feature has no list', () => {
    expect(findForMarks({ Store: { change: 'changed' } })).toMatchObject({ green: [], blue: ['n1', 'n2', 'n3', 'n4'] });
  });

  it('opens the branch of a changed feature with an empty list, and colors no node', () => {
    const { green, blue, opened } = findForMarks({ Other: { change: 'changed', changedModules: [] } });
    expect([...green, ...blue]).toEqual([]);
    expect(opened).toEqual(['n0', 'n11', 'n12']);
  });

  it('gives nothing for a feature without a mark, also with an old list', () => {
    expect(findForMarks({ Store: { changedModules: ['src/log.ts'], newModules: ['src/log.ts'] } })).toEqual({
      green: [],
      blue: [],
      opened: [],
    });
  });
});

// n0 src/index.ts
// ├ x1 src/log.ts → x2 src/log.ts (the code of `log` outside of the features)
// └ p1 «Engine» src/engine.ts → p2 src/engine.ts
//   └ c1 «Reader» src/reader.ts → c2 src/reader.ts, c3 src/log.ts (`repeat` of x1)
function buildNestedTree(): FeatureTreeNode {
  return node('n0', 'src/index.ts', {
    kind: 'file',
    children: [
      node('x1', 'src/log.ts', { children: [node('x2', 'src/log.ts')] }),
      node('p1', 'src/engine.ts', {
        feature: named('Engine'),
        children: [
          node('p2', 'src/engine.ts'),
          node('c1', 'src/reader.ts', {
            feature: named('Reader'),
            children: [node('c2', 'src/reader.ts'), node('c3', 'src/log.ts', { mark: 'repeat', ref: 'x1' })],
          }),
        ],
      }),
    ],
  });
}

function findNestedForMarks(marks: Record<string, ChangeMark>) {
  const full = buildNestedTree();
  const features = collectTestFeatures(full).map((feature) => ({ ...feature, ...marks[feature.name] }));
  const { newNodes, changedNodes, openedNodes } = findChangedBranches(indexNodes(full), indexNodes(full), features);
  return { green: [...newNodes].sort(), blue: [...changedNodes].sort(), opened: [...openedNodes].sort() };
}

describe('the marks of a feature and of the features below it (qa of S25)', () => {
  it('colors the branch of a feature below with its own mark only: a review of it removes the color', () => {
    const changedFiles = ['src/engine.ts', 'src/log.ts', 'src/reader.ts'];
    const both = findNestedForMarks({
      Engine: { change: 'changed', changedModules: changedFiles },
      Reader: { change: 'changed', changedModules: changedFiles },
    });
    expect(both.blue).toEqual(['c1', 'c2', 'c3', 'p1', 'p2', 'x1', 'x2']);
    // «Viewed» on «Reader»: its branch and the shared code that only it runs have no color.
    const reviewed = findNestedForMarks({ Engine: { change: 'changed', changedModules: changedFiles } });
    expect(reviewed.blue).toEqual(['p1', 'p2']);
    // The page still opens the full branch of «Engine».
    expect(reviewed.opened).toEqual(['c1', 'c2', 'c3', 'n0', 'p1', 'p2']);
  });

  it('colors without a list only the own branch of the feature, not the branches of the features below', () => {
    expect(findNestedForMarks({ Engine: { change: 'changed' } })).toMatchObject({ green: [], blue: ['p1', 'p2'] });
    expect(findNestedForMarks({ Engine: { change: 'new' } })).toMatchObject({ green: ['p1', 'p2'], blue: [] });
  });
});

describe('the new marks of a map with the same tree (qa of S24)', () => {
  const feature = (id: string, mark: ChangeMark = {}) => ({ id, nodes: [id], ...mark });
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

  it('gives a feature with other new files (S25)', () => {
    const earlier = [feature('n1', { change: 'changed', changedModules: ['src/log.ts'] })];
    const features = [feature('n1', { change: 'changed', changedModules: ['src/log.ts'], newModules: ['src/log.ts'] })];
    expect(findIds(earlier, features)).toEqual(['n1']);
  });

  it('gives no feature after a review: a removed mark opens nothing', () => {
    expect(findIds([feature('n1', { change: 'new' })], [feature('n1')])).toEqual([]);
  });
});
