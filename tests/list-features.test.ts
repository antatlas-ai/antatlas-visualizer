import { describe, expect, it } from 'vitest';
import {
  findFeatureBranch,
  findFeatureNodes,
  indexNodes,
  listFeatureModules,
} from '../src/code-map-contract/find-feature-branch.ts';
import {
  filterFeatures,
  findMatchRange,
  formatFeaturePath,
  listFeatures,
} from '../src/show-code-map/web-page/map-view/list-features.ts';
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
/** The feature list of a test tree. */
const listTreeFeatures = (root: FeatureTreeNode) => listFeatures(root, collectTestFeatures(root));

// n0 → n1 (dispatch) → n2 «user» → n3 «login» → n4, n5 (repeat of n8)
//                    → n6 «profile» → n7 → n8 → n9
//    → n10
function tree(): FeatureTreeNode {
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
    expect(listTreeFeatures(tree()).map(formatFeaturePath)).toEqual(['user', 'user › login', 'profile']);
  });

  it('gives the place and the description of each feature', () => {
    const root = tree();
    const login = root.children[0]?.children[0]?.children[0];
    if (login) login.feature = { name: 'Log in', source: 'file', description: 'Checks the password.' };
    expect(
      listTreeFeatures(root).map(({ namePath, location, description }) => [namePath.at(-1), location, description]),
    ).toEqual([
      ['user', 'a.js:1', undefined],
      ['Log in', 'a.js:1', 'Checks the password.'],
      ['profile', 'a.js:1', undefined],
    ]);
  });

  // q0 → q1 «namer» (the load of a module) → q2
  //    → q3 (a part of «namer») → q4 «ask»
  it('gives the path of the names through the parts of a feature', () => {
    const root = node('q0', {
      children: [
        node('q1', { kind: 'file', feature: { ...guessed('namer'), parts: ['q3'] }, children: [node('q2')] }),
        node('q3', { children: [node('q4', { feature: guessed('ask') })] }),
      ],
    });
    expect(listTreeFeatures(root).map(formatFeaturePath)).toEqual(['namer', 'namer › ask']);
  });

  it('finds a feature by a part of its label or of its node name', () => {
    const items = listTreeFeatures(tree());
    expect(filterFeatures(items, 'LOG').map(formatFeaturePath)).toEqual(['user › login']);
    expect(filterFeatures(items, 'profileRouter').map(formatFeaturePath)).toEqual(['profile']);
    expect(filterFeatures(items, '  ')).toHaveLength(3);
  });

  it('finds a feature by its file, and tells the part of a text that matches', () => {
    const root = tree();
    const login = root.children[0]?.children[0]?.children[0];
    if (login) login.file = 'controllers/userController.js';
    const items = listTreeFeatures(root);
    expect(filterFeatures(items, 'controllers/').map(formatFeaturePath)).toEqual(['user › login']);
    expect(findMatchRange('UserController.login', 'LOG')).toEqual({ start: 15, end: 18 });
    expect(findMatchRange('UserController.login', 'profile')).toBeUndefined();
    expect(findMatchRange('UserController.login', ' ')).toBeUndefined();
  });

  it('highlights the path from the entry point and all of the nodes below the feature', () => {
    const { highlighted, featureNodes } = findFeatureBranch(indexNodes(tree()), { nodes: ['n3'] });
    expect([...highlighted].sort()).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5'].sort());
    expect([...featureNodes].sort()).toEqual(['n3', 'n4', 'n5']);
  });

  it('marks the code that a repeat node points to as shared', () => {
    const { highlighted, sharedNodes } = findFeatureBranch(indexNodes(tree()), { nodes: ['n2'] });
    expect(highlighted.has('n8')).toBe(false);
    expect([...sharedNodes].sort()).toEqual(['n8', 'n9']);
    expect(highlighted.has('n6')).toBe(false);
    expect(highlighted.has('n10')).toBe(false);
  });

  it('gives the nodes of a feature without the shared code behind its repeat nodes', () => {
    const index = indexNodes(tree());
    expect([...findFeatureNodes(index, { nodes: ['n2'] })]).toEqual(['n2', 'n3', 'n4', 'n5']);
    expect(findFeatureNodes(index, { nodes: ['n99'] }).size).toBe(0);
  });

  // p0 → p1 «namer» (the load of src/namer/main.ts) → p2
  //    → p3 (a part of «namer») → p4 → p5 (repeat of p7)
  //    → p6 → p7
  it('highlights the parts of a feature with the nodes below them, and counts their modules', () => {
    const root = node('p0', {
      file: 'bin/cli.ts',
      children: [
        node('p1', {
          kind: 'file',
          file: 'src/namer/main.ts',
          feature: { ...guessed('namer'), parts: ['p3'] },
          children: [node('p2', { file: 'src/namer/main.ts' })],
        }),
        node('p3', {
          file: 'src/namer/main.ts',
          children: [
            node('p4', {
              file: 'src/namer/groups.ts',
              children: [node('p5', { file: 'src/repo/file.ts', mark: 'repeat', ref: 'p7' })],
            }),
          ],
        }),
        node('p6', { file: 'src/other.ts', children: [node('p7', { file: 'src/repo/file.ts' })] }),
      ],
    });
    const index = indexNodes(root);
    const branch = findFeatureBranch(index, { nodes: ['p1', 'p3'] });
    expect([...branch.featureNodes].sort()).toEqual(['p1', 'p2', 'p3', 'p4', 'p5']);
    expect([...branch.highlighted].sort()).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'p5']);
    expect([...branch.sharedNodes]).toEqual(['p7']);
    expect(listFeatureModules(index, branch)).toEqual(['src/namer/groups.ts', 'src/namer/main.ts', 'src/repo/file.ts']);
  });

  it('highlights nothing for an id that is not in the tree', () => {
    const { highlighted, featureNodes, sharedNodes } = findFeatureBranch(indexNodes(tree()), { nodes: ['n99'] });
    expect(highlighted.size + featureNodes.size + sharedNodes.size).toBe(0);
  });
});

// index.js → routes/index.js → «user» routes/user.js → controllers/user.js → services/user.js,
//                                                                          → controllers/user.js,
//                                                                          → repeat of the token service
//                            → «profile» routes/profile.js → services/token.js → lib/jwt.js
function modulesTree(): FeatureTreeNode {
  return node('m0', {
    file: 'index.js',
    children: [
      node('m1', {
        file: 'routes/index.js',
        children: [
          node('m2', {
            file: 'routes/user.js',
            feature: guessed('user'),
            children: [
              node('m3', {
                file: 'controllers/user.js',
                children: [
                  node('m4', { file: 'services/user.js' }),
                  node('m5', { file: 'controllers/user.js' }),
                  node('m6', { file: 'services/token.js', mark: 'repeat', ref: 'm8' }),
                ],
              }),
            ],
          }),
          node('m7', {
            file: 'routes/profile.js',
            feature: guessed('profile'),
            children: [node('m8', { file: 'services/token.js', children: [node('m9', { file: 'lib/jwt.js' })] })],
          }),
        ],
      }),
    ],
  });
}

describe('the modules of a feature', () => {
  it('lists each file of the feature and of its shared code one time, in alphabetical order', () => {
    const index = indexNodes(modulesTree());
    expect(listFeatureModules(index, findFeatureBranch(index, { nodes: ['m2'] }))).toEqual([
      'controllers/user.js',
      'lib/jwt.js',
      'routes/user.js',
      'services/token.js',
      'services/user.js',
    ]);
  });

  it('does not count the path from the entry point or the other branches', () => {
    const index = indexNodes(modulesTree());
    expect(listFeatureModules(index, findFeatureBranch(index, { nodes: ['m7'] }))).toEqual([
      'lib/jwt.js',
      'routes/profile.js',
      'services/token.js',
    ]);
  });

  it('gives no modules for an id that is not in the tree', () => {
    const index = indexNodes(modulesTree());
    expect(listFeatureModules(index, findFeatureBranch(index, { nodes: ['m99'] }))).toEqual([]);
  });
});
