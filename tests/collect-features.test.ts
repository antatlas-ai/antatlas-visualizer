import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildMap, findTarget } from '../src/engine/index.ts';
import { collectFeatures } from '../src/features/collect-features.ts';
import type { TreeNode, TreeNodeFeature } from '../src/map/code-map.ts';

let count = 0;
const node = (name: string, file: string, children: TreeNode[] = [], extra: Partial<TreeNode> = {}): TreeNode => ({
  id: `n${count++}`,
  name,
  kind: name === file ? 'file' : 'function',
  file,
  line: 1,
  children,
  ...extra,
});
const guessed = (name: string, extra: Partial<TreeNodeFeature> = {}): Partial<TreeNode> => ({
  feature: { name, source: 'guessed', ...extra },
});

// The shape of an Express app: the routes load the routers, each router calls the methods of a controller.
function expressApp() {
  const login = node('UserController.login', 'controllers/user.js', [], guessed('login'));
  const logout = node('UserController.logout', 'controllers/user.js', [], guessed('logout'));
  const user = node('routes/userRouter.js', 'routes/userRouter.js', [login, logout], guessed('user'));
  const chat = node('routes/chatRouter.js', 'routes/chatRouter.js', [], {
    feature: { name: 'Chats', source: 'file', description: 'Sends the messages.' },
  });
  const root = node('index.js', 'index.js', [node('routes/index.js', 'routes/index.js', [user, chat])]);
  return { root, user, login, logout, chat };
}

// The shape of an ES module: the entry loads `namer/main.ts`, then it calls `runNamer` in it. The
// call is a part of the feature on the load. `check` is shared code: another branch expands it.
function esModuleApp() {
  const check = node('check', 'utils.ts');
  const ask = node('askModel', 'namer/ask.ts', [node('check', 'utils.ts', [], { mark: 'repeat', ref: check.id })], {
    ...guessed('ask'),
  });
  const run = node('runNamer', 'namer/main.ts', [ask]);
  const load = node('namer/main.ts', 'namer/main.ts', [], {
    feature: { name: 'Namer', source: 'file', parts: [run.id] },
  });
  const root = node('bin/cli.ts', 'bin/cli.ts', [load, run, node('startServer', 'server/main.ts', [check])]);
  return { root, load, run, ask };
}

describe('the list of the features of the map', () => {
  it('lists each feature of the tree in the order of the tree', () => {
    const { root, user, login, logout, chat } = expressApp();
    expect(collectFeatures(root).map(({ id, name, source, nodes }) => ({ id, name, source, nodes }))).toEqual([
      { id: user.id, name: 'user', source: 'guessed', nodes: [user.id] },
      { id: login.id, name: 'login', source: 'guessed', nodes: [login.id] },
      { id: logout.id, name: 'logout', source: 'guessed', nodes: [logout.id] },
      { id: chat.id, name: 'Chats', source: 'file', nodes: [chat.id] },
    ]);
  });

  it('gives each action the feature above it as its parent, and keeps the description', () => {
    const { root, user, chat } = expressApp();
    const features = collectFeatures(root);
    expect(features.map((feature) => feature.parent)).toEqual([undefined, user.id, user.id, undefined]);
    expect(features.find((feature) => feature.id === chat.id)).toMatchObject({ description: 'Sends the messages.' });
    expect(features.find((feature) => feature.id === user.id)).not.toHaveProperty('description');
    expect(features.find((feature) => feature.id === user.id)).not.toHaveProperty('parent');
  });

  it('puts the parts into the nodes of a feature, and an action below a part gets that feature as its parent', () => {
    const { root, load, run, ask } = esModuleApp();
    const features = collectFeatures(root);
    expect(features.find((feature) => feature.id === load.id)?.nodes).toEqual([load.id, run.id]);
    expect(features.find((feature) => feature.id === ask.id)?.parent).toBe(load.id);
  });

  it('gives a part with its own feature the feature of its sibling as its parent', () => {
    const { root, load, run } = esModuleApp();
    run.feature = { name: 'Run the namer', source: 'file' };
    expect(collectFeatures(root).find((feature) => feature.id === run.id)?.parent).toBe(load.id);
  });

  it('gives the modules of a feature: its nodes, its parts, the nodes below them and the shared code', () => {
    const { root, load, ask } = esModuleApp();
    const features = collectFeatures(root);
    expect(features.find((feature) => feature.id === load.id)?.modules).toEqual([
      'namer/ask.ts',
      'namer/main.ts',
      'utils.ts',
    ]);
    expect(features.find((feature) => feature.id === ask.id)?.modules).toEqual(['namer/ask.ts', 'utils.ts']);
  });
});

const SAMPLE_JS = fileURLToPath(new URL('./fixtures/sample-js', import.meta.url));

describe('the list of the features in a map of the engine', () => {
  it('has one entry for each node with a feature, with the parts of that node', async () => {
    // The sample has one router: the engine guesses no feature, the entries of the feature file name two.
    const map = await buildMap(findTarget(SAMPLE_JS), [
      { name: 'Users', file: 'routes/userRouter.js' },
      { name: 'Log in', file: 'controllers/userController.js', function: 'UserController.login' },
    ]);
    const featureNodes: TreeNode[] = [];
    const visit = (current: TreeNode): void => {
      if (current.feature) featureNodes.push(current);
      current.children.forEach(visit);
    };
    visit(map.root);
    // The engine also finds the actions of a named feature (S13): `constructor` and `get` of the router.
    expect(featureNodes.map((current) => current.feature?.name)).toEqual(['Users', 'constructor', 'get', 'Log in']);
    const users = map.features.find((feature) => feature.name === 'Users');
    expect(map.features.filter((feature) => feature.parent === users?.id).map((feature) => feature.name)).toEqual([
      'constructor',
      'get',
      'Log in',
    ]);
    expect(map.features.map((feature) => [feature.id, feature.name, feature.nodes])).toEqual(
      featureNodes.map((current) => [
        current.id,
        current.feature?.name,
        [current.id, ...(current.feature?.parts ?? [])],
      ]),
    );
  });
});
