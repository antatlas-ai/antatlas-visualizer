import { describe, expect, it } from 'vitest';
import type { NamedFeature } from '../src/analysed-repo/feature-file-schema.ts';
import { findFeatures, splitNameIntoWords } from '../src/build-code-map/find-features.ts';
import type { FeatureTreeNode } from './support/feature-tree.ts';

let count = 0;
const node = (name: string, extra: Partial<FeatureTreeNode> = {}): FeatureTreeNode => ({
  id: `n${count++}`,
  name,
  kind: 'function',
  file: 'a.js',
  line: 1,
  children: [],
  ...extra,
});
const file = (path: string, children: FeatureTreeNode[] = []): FeatureTreeNode =>
  node(path, { kind: 'file', file: path, children });
/** The load of a module whose top-level code calls one of its functions: the load holds code (S35). */
const codeFile = (path: string): FeatureTreeNode => file(path, [node('register', { file: path })]);
/** `isAbstract`: a call through an interface, without code. */
const method = (name: string, path: string, children: FeatureTreeNode[] = [], isAbstract = false): FeatureTreeNode =>
  node(name, { kind: 'method', file: path, children, ...(isAbstract ? { isAbstract } : {}) });

/**
 * Puts the features that `findFeatures` gives into the test nodes (the field `feature` of a test
 * node): the checks below read them there. `findFeatures` does not change the tree.
 */
function markFeatures(root: FeatureTreeNode, namedFeatures: readonly NamedFeature[] = []): void {
  const featureByNodeId = findFeatures(root, namedFeatures);
  const visit = (current: FeatureTreeNode): void => {
    const feature = featureByNodeId.get(current.id);
    if (feature) current.feature = feature;
    else delete current.feature;
    current.children.forEach(visit);
  };
  visit(root);
}

/** The feature names of the tree: `path › of › names ← node`. */
function listFeatureNames(root: FeatureTreeNode): string[] {
  const lines: string[] = [];
  const visit = (current: FeatureTreeNode, path: string[]): void => {
    const here = current.feature ? [...path, current.feature.name] : path;
    if (current.feature) lines.push(`${here.join(' › ')} ← ${current.name} (${current.feature.source})`);
    for (const child of current.children) visit(child, here);
  };
  visit(root, []);
  return lines;
}

// The shape of an Express app: index.js loads the routes, each router calls the methods of a controller.
function expressApp(): FeatureTreeNode {
  const userRouter = file('routes/userRouter.js', [
    method('UserController.login', 'controllers/userController.js', [
      method('TokenService.generate', 'services/tokenService.js'),
      method('TokenService.save', 'services/tokenService.js'),
      method('TokenService.find', 'services/tokenService.js'),
    ]),
    method('UserController.logout', 'controllers/userController.js'),
    method('UserController.registration', 'controllers/userController.js'),
  ]);
  const routes = file('routes/index.js', [
    userRouter,
    file('routes/profileRouter.js', [method('ProfileController.get', 'controllers/profileController.js')]),
    file('routes/messageRouter.js', [method('MessageController.create', 'controllers/messageController.js')]),
    node('authMiddleware', { mark: 'repeat', ref: userRouter.id }),
  ]);
  return file('index.js', [routes, node('startServer', { file: 'index.js' })]);
}

describe('the words of a name', () => {
  it.each([
    ['UserController.getUser', 'function', ['user', 'controller', 'get', 'user']],
    ['generateAIResponse', 'function', ['generate', 'ai', 'response']],
    ['_trim_context-v2', 'function', ['trim', 'context', 'v2']],
    ['routes/userRouter.js', 'file', ['routes', 'user', 'router']],
  ] as const)('%s', (name, kind, words) => {
    expect(splitNameIntoWords({ name, kind }).map((word) => word.key)).toEqual(words);
  });
});

describe('the features of a tree', () => {
  it('finds the features below a dispatch node and the actions of each feature', () => {
    const root = expressApp();
    markFeatures(root);
    expect(listFeatureNames(root)).toEqual([
      'user ← routes/userRouter.js (guessed)',
      'user › login ← UserController.login (guessed)',
      'user › logout ← UserController.logout (guessed)',
      'user › registration ← UserController.registration (guessed)',
      'profile ← routes/profileRouter.js (guessed)',
      'message ← routes/messageRouter.js (guessed)',
    ]);
  });

  it('does not look for features below an action', () => {
    const root = expressApp();
    markFeatures(root);
    expect(listFeatureNames(root).some((line) => line.includes('TokenService'))).toBe(false);
  });

  it('needs 3 files for a group of features', () => {
    const root = file('index.js', [
      method('Store.load', 'store.js'),
      method('Store.save', 'store.js'),
      method('Store.clear', 'store.js'),
    ]);
    markFeatures(root);
    expect(listFeatureNames(root)).toEqual([]);
  });

  it('keeps the end of the name of an action', () => {
    const root = file('routes/index.js', [
      codeFile('routes/userRouter.js'),
      codeFile('routes/reportRouter.js'),
      file('routes/passwordRouter.js', [
        method('PasswordController.checkOldPassword', 'controllers/passController.js'),
        method('PasswordController.changePassword', 'controllers/passController.js'),
      ]),
    ]);
    markFeatures(root);
    expect(listFeatureNames(root)).toContain(
      'password › checkOldPassword ← PasswordController.checkOldPassword (guessed)',
    );
  });

  it('finds each group of features below one dispatch node', () => {
    const root = file('index.js', [
      codeFile('routes/userRouter.js'),
      codeFile('commands/build.js'),
      codeFile('routes/profileRouter.js'),
      codeFile('commands/serve.js'),
      codeFile('routes/messageRouter.js'),
      codeFile('commands/test.js'),
    ]);
    markFeatures(root);
    expect(listFeatureNames(root).map((line) => line.split(' ←')[0])).toEqual([
      'user',
      'build',
      'profile',
      'serve',
      'message',
      'test',
    ]);
  });

  it('gives one name to a child in two groups: the name of the larger group', () => {
    // `userRouter` is in the group `*Router` (5 children) and in the group `user*` (4 children).
    const names = [
      'userRouter',
      'userService',
      'userModel',
      'userCache',
      'profileRouter',
      'adminRouter',
      'auditRouter',
    ];
    const root = file('index.js', [
      ...names.map((name, index) => node(name, { file: `f${index}.js` })),
      node('messageRouter', { file: 'g.js' }),
    ]);
    markFeatures(root);
    // The group `user*` keeps 3 children: still a group.
    expect(listFeatureNames(root).map((line) => line.split(' ←')[0])).toEqual([
      'user',
      'Service',
      'Model',
      'Cache',
      'profile',
      'admin',
      'audit',
      'message',
    ]);
  });

  it('does not change the tree', () => {
    const root = expressApp();
    const before = JSON.stringify(root);
    expect(findFeatures(root).size).toBeGreaterThan(0);
    expect(JSON.stringify(root)).toBe(before);
  });

  it('does not make an action of a call through an interface', () => {
    const root = file('routes/index.js', [
      codeFile('routes/userRouter.js'),
      codeFile('routes/reportRouter.js'),
      file('routes/namerRouter.js', [
        method('CommandOutput.info', 'commands/output.js', [], true),
        method('CommandOutput.error', 'commands/output.js', [], true),
        method('NamerController.readFile', 'controllers/namerController.js'),
        method('NamerController.writeFile', 'controllers/namerController.js'),
      ]),
    ]);
    markFeatures(root);
    expect(listFeatureNames(root).filter((line) => line.startsWith('namer'))).toEqual([
      'namer ← routes/namerRouter.js (guessed)',
      'namer › readFile ← NamerController.readFile (guessed)',
      'namer › writeFile ← NamerController.writeFile (guessed)',
    ]);
  });

  it('does not make a feature of a call through an interface', () => {
    const root = file('index.js', [
      method('Language.isSourceFile', 'languages/typescript.js', [], true),
      method('Language.findEntryFile', 'languages/javascript.js', [], true),
      method('Language.openCallGraph', 'languages/python.js', [], true),
    ]);
    markFeatures(root);
    expect(listFeatureNames(root)).toEqual([]);
  });

  it('finds no feature in a tree without a dispatch node', () => {
    const root = file('index.ts', [node('main', { children: [node('createApp'), node('startServer')] })]);
    markFeatures(root);
    expect(listFeatureNames(root)).toEqual([]);
  });

  it('gives the names from the feature file priority over the guessed names', () => {
    const root = expressApp();
    markFeatures(root, [
      { name: 'accounts', file: 'routes/userRouter.js' },
      { name: 'sign in', file: 'controllers/userController.js', function: 'UserController.login' },
      { name: 'server', file: 'index.js', function: 'startServer' },
      { name: 'nothing', file: 'missing.js' },
    ]);
    const lines = listFeatureNames(root);
    expect(lines).toContain('accounts ← routes/userRouter.js (file)');
    expect(lines).toContain('accounts › sign in ← UserController.login (file)');
    expect(lines).toContain('server ← startServer (file)');
    expect(lines).toContain('profile ← routes/profileRouter.js (guessed)');
    expect(lines.some((line) => line.includes('nothing'))).toBe(false);
  });

  it('does not give the name of a function entry to a file node', () => {
    const root = expressApp();
    markFeatures(root, [{ name: 'wrong', file: 'routes/userRouter.js', function: 'routes/userRouter.js' }]);
    expect(listFeatureNames(root).some((line) => line.includes('wrong'))).toBe(false);
  });

  it('copies the description from the feature file into the feature', () => {
    const root = expressApp();
    markFeatures(root, [
      { name: 'accounts', description: 'Keeps the accounts.', file: 'routes/userRouter.js' },
      { name: 'sign in', file: 'controllers/userController.js', function: 'UserController.login' },
    ]);
    const [accounts] = root.children[0]?.children ?? [];
    expect(accounts?.feature).toEqual({ name: 'accounts', source: 'file', description: 'Keeps the accounts.' });
    expect(accounts?.children.find((child) => child.feature)?.feature).toEqual({ name: 'sign in', source: 'file' });
  });

  it('selects one of two functions with the same name in one file by the line', () => {
    const root = file('index.js', [
      node('handler', { file: 'api.js', line: 3 }),
      node('handler', { file: 'api.js', line: 9 }),
    ]);
    markFeatures(root, [{ name: 'upload', file: 'api.js', function: 'handler', line: 9 }]);
    expect(root.children.map((child) => child.feature?.name)).toEqual([undefined, 'upload']);
  });
});

// The shape of a CLI in ES modules: the entry loads 3 modules, then it calls one function of each.
// The load of a module holds only its top-level code. The work is in the call.
function moduleCli() {
  const engine = file('src/engine/index.ts', [
    file('src/engine/target.ts', [node('createEntryFinder', { file: 'src/engine/target.ts' })]),
  ]);
  const loadEngineAgain = (): FeatureTreeNode =>
    node('src/engine/index.ts', { kind: 'file', file: 'src/engine/index.ts', mark: 'repeat', ref: engine.id });
  const namer = file('src/namer/main.ts', [loadEngineAgain()]);
  const server = file('src/server/main.ts', [loadEngineAgain()]);
  const exitWithUsage = node('exitWithUsage', { file: 'bin/cli.ts' });
  // `findTarget` is in a file that `src/engine/index.ts` loads: the index exports it.
  const findTarget = node('findTarget', { file: 'src/engine/target.ts' });
  const runNamer = node('runNamer', {
    file: 'src/namer/main.ts',
    children: [
      node('readFeatureFile', { file: 'src/repo/feature-file.ts' }),
      node('updateFeatureFile', { file: 'src/repo/feature-file.ts' }),
    ],
  });
  // Below `createApp`, 3 calls share a word in 3 files: the shape of a dispatch node.
  const routes = [
    node('routeMap', { file: 'src/server/map.ts' }),
    node('routeHealth', { file: 'src/server/health.ts' }),
    node('routeStatic', { file: 'src/server/static.ts' }),
  ];
  const startServer = node('startServer', {
    file: 'src/server/main.ts',
    children: [node('createApp', { file: 'src/server/app.ts', children: routes })],
  });
  const root = file('bin/cli.ts', [engine, namer, server, exitWithUsage, findTarget, runNamer, startServer]);
  return { root, engine, namer, server, exitWithUsage, findTarget, runNamer, startServer, routes };
}

// An index file exports a module that another branch loads first: below the index, the module is
// a `repeat` node.
function reExportApp() {
  const user = file('src/user.ts', [node('createStore', { file: 'src/store.ts' })]);
  const boot = file('src/boot.ts', [user]);
  const features = file('src/features.ts', [
    node('src/user.ts', { kind: 'file', file: 'src/user.ts', mark: 'repeat', ref: user.id }),
  ]);
  const runUser = node('runUser', { file: 'src/user.ts' });
  const app = file('src/app.ts', [features, runUser]);
  const root = file('bin/cli.ts', [boot, app]);
  return { root, user, features, runUser };
}

/** The parts of each feature of the tree: `feature name → the names of the parts`. */
function listFeatureParts(root: FeatureTreeNode): string[] {
  const nameById = new Map<string, string>();
  const index = (current: FeatureTreeNode): void => {
    nameById.set(current.id, current.name);
    current.children.forEach(index);
  };
  index(root);
  const lines: string[] = [];
  const visit = (current: FeatureTreeNode): void => {
    const parts = current.feature?.parts;
    if (current.feature && parts)
      lines.push(`${current.feature.name} → ${parts.map((id) => nameById.get(id)).join(', ')}`);
    current.children.forEach(visit);
  };
  visit(root);
  return lines;
}

describe('the parts of a feature', () => {
  it('gives a feature on the load of a module the calls of the parent into that module', () => {
    const cli = moduleCli();
    markFeatures(cli.root);
    expect(listFeatureParts(cli.root)).toEqual([
      'engine/index → findTarget',
      'namer/main → runNamer',
      'server/main → startServer',
    ]);
  });

  it('does not make a part of a call of a function in the file of the parent', () => {
    const cli = moduleCli();
    markFeatures(cli.root);
    expect(cli.exitWithUsage.feature).toBeUndefined();
    expect(listFeatureParts(cli.root).some((line) => line.includes('exitWithUsage'))).toBe(false);
  });

  it('finds the actions of a feature in the children of its parts', () => {
    const cli = moduleCli();
    markFeatures(cli.root);
    expect(cli.runNamer.children.map((child) => child.feature)).toEqual([
      { name: 'readFeatureFile', source: 'guessed' },
      { name: 'updateFeatureFile', source: 'guessed' },
    ]);
  });

  it('does not look for features below a part', () => {
    const cli = moduleCli();
    markFeatures(cli.root);
    expect(cli.routes.map((route) => route.feature)).toEqual([undefined, undefined, undefined]);
  });

  it('does not guess a feature on a load without code: no parts and no function below it (S35)', () => {
    const cli = moduleCli();
    // Without the calls of the entry file, the loads of `namer/main` and `server/main` hold only a
    // load of another module: 1 of the 3 loads holds code, thus no group.
    cli.root.children = [cli.engine, cli.namer, cli.server];
    markFeatures(cli.root);
    expect(listFeatureNames(cli.root)).toEqual([]);
  });

  it('does not count a call with an entry of the feature file as a part of a load without code (qa of S36)', () => {
    const cli = moduleCli();
    // `runNamer` and `startServer` are features of their own: the loads of their modules get no parts.
    markFeatures(cli.root, [
      { name: 'Run the namer', file: 'src/namer/main.ts', function: 'runNamer' },
      { name: 'Start the server', file: 'src/server/main.ts', function: 'startServer' },
    ]);
    expect([cli.engine, cli.namer, cli.server].map((load) => load.feature)).toEqual([undefined, undefined, undefined]);
    expect([cli.runNamer, cli.startServer].map((call) => call.feature?.name)).toEqual([
      'Run the namer',
      'Start the server',
    ]);
  });

  it('does not guess an action on a load without code below a feature (S35)', () => {
    // The page module loads 3 modules, and only its functions call them: the loads get no parts.
    const page = file('src/page/index.ts', [
      file('src/page/update-map.ts'),
      file('src/page/check-map.ts'),
      node('startPage', { file: 'src/page/index.ts' }),
    ]);
    const root = file('bin/cli.ts', [
      page,
      codeFile('src/server/index.ts'),
      codeFile('src/namer/index.ts'),
      node('startPage', { file: 'src/page/index.ts' }),
    ]);
    markFeatures(root);
    expect(listFeatureNames(root).map((line) => line.split(' ←')[0])).toEqual(['page', 'server', 'namer']);
  });

  it('gives no parts when the parent does not call into the module of the feature', () => {
    const root = expressApp();
    markFeatures(root);
    expect(listFeatureParts(root)).toEqual([]);
  });

  it('gives the parts to a named feature on the load of a module', () => {
    const runNamer = node('runNamer', { file: 'src/namer/main.ts' });
    const root = file('bin/cli.ts', [
      file('src/namer/main.ts', [node('setup', { file: 'src/namer/setup.ts' })]),
      file('src/server/main.ts', [node('setup', { file: 'src/server/setup.ts' })]),
      runNamer,
    ]);
    markFeatures(root, [{ name: 'Feature naming', file: 'src/namer/main.ts' }]);
    expect(root.children[0]?.feature).toEqual({ name: 'Feature naming', source: 'file', parts: [runNamer.id] });
  });

  it('does not make a part of a call of a function in the file of the parent, also when the module loads that file', () => {
    // `foo` loads `src/lazy.ts` in its body, and `src/lazy.ts` loads the file of `foo`.
    const bar = node('bar', { file: 'src/x.ts' });
    const lazy = file('src/lazy.ts', [file('src/x.ts', [node('init', { file: 'src/x.ts' })])]);
    const foo = node('foo', { file: 'src/x.ts', children: [lazy, bar] });
    const root = file('bin/cli.ts', [foo]);
    markFeatures(root, [{ name: 'Lazy work', file: 'src/lazy.ts' }]);
    expect(lazy.feature).toEqual({ name: 'Lazy work', source: 'file' });
  });

  it('follows a repeat node: an index file can export a module that another branch loads first', () => {
    const { root, features, runUser } = reExportApp();
    markFeatures(root, [{ name: 'Users', file: 'src/features.ts' }]);
    expect(features.feature?.parts).toEqual([runUser.id]);
  });

  it('does not make a part of a call into a module that the parent loads itself', () => {
    const { root, features, user, runUser } = reExportApp();
    const app = root.children[1] as FeatureTreeNode;
    app.children.splice(1, 0, node('src/user.ts', { kind: 'file', file: 'src/user.ts', mark: 'repeat', ref: user.id }));
    markFeatures(root, [{ name: 'Users', file: 'src/features.ts' }]);
    expect(features.feature?.parts).toBeUndefined();
    expect(runUser.feature).toBeUndefined();
  });

  it('gives a call to the nearest load of its module', () => {
    const runUser = node('runUser', { file: 'src/user.ts' });
    const user = file('src/user.ts', [node('createStore', { file: 'src/store.ts' })]);
    const far = file('src/far.ts', [file('src/middle.ts', [user])]);
    const near = file('src/near.ts', [
      node('src/user.ts', { kind: 'file', file: 'src/user.ts', mark: 'repeat', ref: user.id }),
    ]);
    const root = file('bin/cli.ts', [far, near, runUser]);
    markFeatures(root, [
      { name: 'Far', file: 'src/far.ts' },
      { name: 'Near', file: 'src/near.ts' },
    ]);
    expect(listFeatureParts(root)).toEqual(['Near → runUser']);
  });

  it('finds the actions of a named feature that the engine does not guess', () => {
    const read = node('readFeatureFile', { file: 'src/repo/feature-file.ts' });
    const update = node('updateFeatureFile', { file: 'src/repo/feature-file.ts' });
    const runNamer = node('runNamer', { file: 'src/namer/main.ts', children: [read, update] });
    const root = file('bin/cli.ts', [
      file('src/namer/main.ts', [node('setup', { file: 'src/namer/setup.ts' })]),
      runNamer,
    ]);
    markFeatures(root, [{ name: 'Feature naming', file: 'src/namer/main.ts' }]);
    expect([read.feature, update.feature]).toEqual([
      { name: 'readFeatureFile', source: 'guessed' },
      { name: 'updateFeatureFile', source: 'guessed' },
    ]);
  });

  it('does not look for features below a part of a named feature that the engine does not guess', () => {
    const cli = moduleCli();
    const root = file('bin/cli.ts', [cli.server, cli.startServer]);
    markFeatures(root, [{ name: 'Local server', file: 'src/server/main.ts' }]);
    expect(cli.server.feature?.parts).toEqual([cli.startServer.id]);
    expect(cli.routes.map((route) => route.feature)).toEqual([undefined, undefined, undefined]);
  });

  it('does not make a part of a call with a feature of its own', () => {
    const cli = moduleCli();
    markFeatures(cli.root, [{ name: 'Name the features', file: 'src/namer/main.ts', function: 'runNamer' }]);
    expect(cli.runNamer.feature).toEqual({ name: 'Name the features', source: 'file' });
    expect(cli.namer.feature?.parts).toBeUndefined();
  });
});

describe('the features of a map with more than one entry file (S28b)', () => {
  // The CLI dispatches to three commands; the page calls three `find*` functions in three files.
  function cliAndPage() {
    const cli = file('bin/cli.ts', [
      node('buildCommand', { file: 'src/build-command.ts' }),
      node('nameCommand', { file: 'src/name-command.ts' }),
      node('serveCommand', { file: 'src/serve-command.ts' }),
    ]);
    const app = node('App', { file: 'web/App.tsx' });
    app.children = [
      node('findOpenedNodes', { file: 'web/find-opened-nodes.ts' }),
      node('findEditedFeatures', { file: 'web/find-edited-features.ts' }),
      node('findMapDifference', { file: 'web/find-map-difference.ts' }),
      node('FeaturePanel', { file: 'web/FeaturePanel.tsx' }),
    ];
    const page = file('web/main.tsx', [app]);
    const root = node('app', { kind: 'repo', file: '.', children: [cli, page] });
    return { root, cli, page };
  }

  it('finds the features of the first entry file as in a map with one entry file, and makes each other entry file one feature', () => {
    const { root } = cliAndPage();
    markFeatures(root);
    expect(listFeatureNames(root)).toEqual([
      'build ← buildCommand (guessed)',
      'name ← nameCommand (guessed)',
      'serve ← serveCommand (guessed)',
      'web/main.tsx ← web/main.tsx (guessed)',
    ]);
  });

  it('finds the actions of the feature of an entry file, but no features deeper', () => {
    const { root, page } = cliAndPage();
    page.children.push(
      node('renderHeader', { file: 'web/header.tsx' }),
      node('renderFooter', { file: 'web/footer.tsx' }),
    );
    markFeatures(root);
    expect(listFeatureNames(root).filter((line) => line.startsWith('web/main.tsx'))).toEqual([
      'web/main.tsx ← web/main.tsx (guessed)',
      'web/main.tsx › Header ← renderHeader (guessed)',
      'web/main.tsx › Footer ← renderFooter (guessed)',
    ]);
  });

  it('gives the name of the feature file to the feature of an entry file', () => {
    const { root } = cliAndPage();
    markFeatures(root, [{ name: 'Web page', file: 'web/main.tsx' }]);
    expect(listFeatureNames(root)).toContain('Web page ← web/main.tsx (file)');
  });

  it('does not make the only entry file of a map a feature', () => {
    const { page } = cliAndPage();
    markFeatures(page);
    expect(listFeatureNames(page)).toEqual([
      'OpenedNodes ← findOpenedNodes (guessed)',
      'EditedFeatures ← findEditedFeatures (guessed)',
      'MapDifference ← findMapDifference (guessed)',
    ]);
  });

  it('does not make the entry files one group when they share a word (qa of S28b)', () => {
    // `src/main.ts`, `web/main.tsx` and `admin/main.tsx` share `main`: no code dispatches to them.
    const main = file('src/main.ts', [
      node('buildCommand', { file: 'src/build-command.ts' }),
      node('nameCommand', { file: 'src/name-command.ts' }),
      node('serveCommand', { file: 'src/serve-command.ts' }),
    ]);
    const web = file('web/main.tsx', [node('App', { file: 'web/App.tsx' })]);
    const admin = file('admin/main.tsx', [node('AdminApp', { file: 'admin/AdminApp.tsx' })]);
    const root = node('app', { kind: 'repo', file: '.', children: [main, web, admin] });
    markFeatures(root);
    expect(listFeatureNames(root)).toEqual([
      'build ← buildCommand (guessed)',
      'name ← nameCommand (guessed)',
      'serve ← serveCommand (guessed)',
      'web/main.tsx ← web/main.tsx (guessed)',
      'admin/main.tsx ← admin/main.tsx (guessed)',
    ]);
  });

  it('makes an entry file that another entry file loads a feature too (qa of S28b)', () => {
    const page = file('web/main.ts', [node('render', { file: 'web/render.ts' })]);
    const cli = file('bin/cli.ts', [page]);
    const pageEntry = file('web/main.ts');
    pageEntry.mark = 'repeat';
    pageEntry.ref = page.id;
    const root = node('app', { kind: 'repo', file: '.', children: [cli, pageEntry] });
    markFeatures(root);
    expect(pageEntry.feature).toEqual({ name: 'web/main.ts', source: 'guessed' });
  });
});
