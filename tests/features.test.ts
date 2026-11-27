import { describe, expect, it } from 'vitest';
import { addFeatures, splitNameIntoWords } from '../src/engine/add-features.ts';
import type { TreeNode } from '../src/shared/map.ts';

let count = 0;
const node = (name: string, extra: Partial<TreeNode> = {}): TreeNode => ({
  id: `n${count++}`,
  name,
  kind: 'function',
  file: 'a.js',
  line: 1,
  children: [],
  ...extra,
});
const file = (path: string, children: TreeNode[] = []): TreeNode => node(path, { kind: 'file', file: path, children });
const method = (name: string, path: string, children: TreeNode[] = []): TreeNode =>
  node(name, { kind: 'method', file: path, children });

/** The feature names of the tree: `path › of › names ← node`. */
function listFeatureNames(root: TreeNode): string[] {
  const lines: string[] = [];
  const visit = (current: TreeNode, path: string[]): void => {
    const here = current.feature ? [...path, current.feature.name] : path;
    if (current.feature) lines.push(`${here.join(' › ')} ← ${current.name} (${current.feature.source})`);
    for (const child of current.children) visit(child, here);
  };
  visit(root, []);
  return lines;
}

// The shape of an Express app: index.js loads the routes, each router calls the methods of a controller.
function expressApp(): TreeNode {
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
    addFeatures(root);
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
    addFeatures(root);
    expect(listFeatureNames(root).some((line) => line.includes('TokenService'))).toBe(false);
  });

  it('needs 3 files for a group of features', () => {
    const root = file('index.js', [
      method('Store.load', 'store.js'),
      method('Store.save', 'store.js'),
      method('Store.clear', 'store.js'),
    ]);
    addFeatures(root);
    expect(listFeatureNames(root)).toEqual([]);
  });

  it('keeps the end of the name of an action', () => {
    const root = file('routes/index.js', [
      file('routes/userRouter.js'),
      file('routes/reportRouter.js'),
      file('routes/passwordRouter.js', [
        method('PasswordController.checkOldPassword', 'controllers/passController.js'),
        method('PasswordController.changePassword', 'controllers/passController.js'),
      ]),
    ]);
    addFeatures(root);
    expect(listFeatureNames(root)).toContain(
      'password › checkOldPassword ← PasswordController.checkOldPassword (guessed)',
    );
  });

  it('finds each group of features below one dispatch node', () => {
    const root = file('index.js', [
      file('routes/userRouter.js'),
      file('commands/build.js'),
      file('routes/profileRouter.js'),
      file('commands/serve.js'),
      file('routes/messageRouter.js'),
      file('commands/test.js'),
    ]);
    addFeatures(root);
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
    addFeatures(root);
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

  it('finds no feature in a tree without a dispatch node', () => {
    const root = file('index.ts', [node('main', { children: [node('createApp'), node('startServer')] })]);
    addFeatures(root);
    expect(listFeatureNames(root)).toEqual([]);
  });

  it('gives the names from the feature file priority over the guessed names', () => {
    const root = expressApp();
    addFeatures(root, [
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
    addFeatures(root, [{ name: 'wrong', file: 'routes/userRouter.js', function: 'routes/userRouter.js' }]);
    expect(listFeatureNames(root).some((line) => line.includes('wrong'))).toBe(false);
  });

  it('copies the description from the feature file into the node', () => {
    const root = expressApp();
    addFeatures(root, [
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
    addFeatures(root, [{ name: 'upload', file: 'api.js', function: 'handler', line: 9 }]);
    expect(root.children.map((child) => child.feature?.name)).toEqual([undefined, 'upload']);
  });
});
