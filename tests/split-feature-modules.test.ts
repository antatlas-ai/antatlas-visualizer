import { describe, expect, it } from 'vitest';
import type { UnreachedFile } from '../src/code-map-contract/code-map-schema.ts';
import { splitFeatureModules } from '../src/show-code-map/web-page/map-view/split-feature-modules.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

/** A function of `<file>.ts`; with `name`, it is the node of a feature. */
const node = (id: string, file: string, children: FeatureTreeNode[] = [], name?: string): FeatureTreeNode => ({
  id,
  name: id,
  kind: 'function',
  file: `${file}.ts`,
  line: 1,
  children,
  ...(name !== undefined && { feature: { name, source: 'guessed' as const } }),
});

/** A call of a function that the node `ref` expands. */
const repeat = (id: string, file: string, ref: string): FeatureTreeNode => ({
  ...node(id, file),
  mark: 'repeat',
  ref,
});

/** The own and the other modules of each feature, by its name. */
function splitModules(root: FeatureTreeNode, unreached: readonly UnreachedFile[] = []) {
  return Object.fromEntries(
    splitFeatureModules(root, unreached, collectTestFeatures(root)).map(
      ({ name, ownModules = [], otherModules = [] }) => [name, { own: ownModules, other: otherModules }],
    ),
  );
}

describe('splitFeatureModules', () => {
  it('a module with code of only one feature is its own, a shared module is not', () => {
    const modules = splitModules(
      node('n0', 'main', [
        node('n1', 'login', [node('n2', 'session'), node('n3', 'store')], 'Log in'),
        node('n4', 'search', [repeat('n5', 'store', 'n3')], 'Search'),
      ]),
    );
    expect(modules).toEqual({
      'Log in': { own: ['login.ts', 'session.ts'], other: ['store.ts'] },
      Search: { own: ['search.ts'], other: ['store.ts'] },
    });
  });

  it('a module with code of two features is in neither of them', () => {
    const modules = splitModules(
      node('n0', 'main', [node('n1', 'users', [], 'Add a user'), node('n2', 'users', [], 'Remove a user')]),
    );
    expect(modules).toEqual({
      'Add a user': { own: [], other: ['users.ts'] },
      'Remove a user': { own: [], other: ['users.ts'] },
    });
  });

  it('a feature includes the modules of the features below it', () => {
    const modules = splitModules(
      node('n0', 'main', [
        node('n1', 'account', [node('n2', 'login', [], 'Log in'), node('n3', 'account', [], 'Close')], 'Account'),
      ]),
    );
    expect(modules).toEqual({
      Account: { own: ['account.ts', 'login.ts'], other: [] },
      'Log in': { own: ['login.ts'], other: [] },
      Close: { own: [], other: ['account.ts'] },
    });
  });

  it('a call of the feature itself does not share its module, and a call of its caller is not followed', () => {
    const modules = splitModules(
      node('n0', 'main', [
        node('n1', 'observer', [node('n2', 'reader')], 'Observe'),
        node('n3', 'feed', [repeat('n4', 'observer', 'n1')], 'Feed'),
      ]),
    );
    expect(modules).toEqual({
      Observe: { own: ['observer.ts', 'reader.ts'], other: [] },
      Feed: { own: ['feed.ts'], other: ['observer.ts', 'reader.ts'] },
    });
  });

  it('a call of an inner function or of a feature below it shares the module', () => {
    const modules = splitModules(
      node('n0', 'main', [
        node('n1', 'account', [node('n2', 'hash'), node('n3', 'login', [], 'Log in')], 'Account'),
        repeat('n4', 'hash', 'n2'),
        node('n5', 'search', [repeat('n6', 'login', 'n3')], 'Search'),
      ]),
    );
    expect(modules).toEqual({
      Account: { own: ['account.ts'], other: ['hash.ts', 'login.ts'] },
      'Log in': { own: ['login.ts'], other: [] },
      Search: { own: ['search.ts'], other: ['login.ts'] },
    });
  });

  it('a module with only functions without code is not own: other code can implement them', () => {
    const modules = splitModules(
      node('n0', 'main', [node('n1', 'namer', [{ ...node('n2', 'model'), isAbstract: true }], 'Name')]),
    );
    expect(modules).toEqual({ Name: { own: ['namer.ts'], other: ['model.ts'] } });
  });

  it('a call of itself in the feature does not share the module', () => {
    const modules = splitModules(
      node('n0', 'main', [
        node('n1', 'tree', [{ ...node('n2', 'tree'), mark: 'recursion' as const, ref: 'n1' }], 'Walk'),
      ]),
    );
    expect(modules).toEqual({ Walk: { own: ['tree.ts'], other: [] } });
  });

  it('a part is the code of the feature: its module is own, and a call of the part does not share it', () => {
    const root = node('n0', 'main', [
      node('n1', 'index', [], 'With parts'),
      node('n2', 'start'),
      node('n3', 'search', [repeat('n4', 'start', 'n2')], 'Search'),
    ]);
    const features = collectTestFeatures(root).map((feature) =>
      feature.name === 'With parts' ? { ...feature, nodes: ['n1', 'n2'], modules: ['index.ts', 'start.ts'] } : feature,
    );
    const [withParts, search] = splitFeatureModules(root, [], features);
    expect(withParts).toMatchObject({ ownModules: ['index.ts', 'start.ts'] });
    expect(withParts).not.toHaveProperty('otherModules');
    expect(search).toMatchObject({ ownModules: ['search.ts'], otherModules: ['start.ts'] });
  });

  it('the functions that no code reaches are outside each feature, also below another function', () => {
    const root = node('n0', 'main', [
      node('n1', 'login', [node('n2', 'session'), node('n3', 'store')], 'Log in'),
      node('n4', 'search', [], 'Search'),
    ]);
    const unreached = [
      { file: 'session.ts', nodes: [node('u1', 'session')] },
      { file: 'migration.ts', nodes: [node('u2', 'migration', [repeat('u3', 'store', 'n3')])] },
      { file: 'script.ts', nodes: [node('u4', 'script', [repeat('u5', 'search', 'n4')])] },
    ];
    expect(splitModules(root, unreached)).toEqual({
      'Log in': { own: ['login.ts'], other: ['session.ts', 'store.ts'] },
      Search: { own: ['search.ts'], other: [] },
    });
  });
});
