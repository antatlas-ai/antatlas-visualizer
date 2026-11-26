import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { addFeatures } from '../src/engine/features.ts';
import { featureGroups, outlineOf } from '../src/namer/feature-groups.ts';
import type { Llm, LlmRequest } from '../src/namer/llm.ts';
import { MAX_CODE_CHARS, nameFeatures, toEntries } from '../src/namer/name-features.ts';
import type { CodeMap, TreeNode, TreeNodeFeature } from '../src/shared/map.ts';

let count = 0;
function node(
  name: string,
  file: string,
  line: number,
  children: TreeNode[] = [],
  more: { feature?: TreeNodeFeature; mark?: 'repeat'; ref?: string } = {},
): TreeNode {
  const kind = name === file ? 'file' : name.includes('.') ? 'method' : 'function';
  return { id: `n${count++}`, name, kind, file, line, children, ...more };
}
const guessed = (name: string): { feature: TreeNodeFeature } => ({ feature: { name, source: 'guessed' } });
const named = (name: string): { feature: TreeNodeFeature } => ({ feature: { name, source: 'file' } });

/**
 * `user`: all guessed; `chat`: all named in the feature file (no request); `like`: one action is
 * named in the file, the feature and the other action are guessed.
 */
function sampleMap(): { map: CodeMap; nodes: Record<string, TreeNode> } {
  const check = node('check', 'utils.js', 1);
  const login = node(
    'UserController.login',
    'controllers/user.js',
    10,
    [node('UserService.login', 'services/user.js', 5, [check])],
    guessed('login'),
  );
  const logout = node(
    'UserController.logout',
    'controllers/user.js',
    30,
    [node('check', 'utils.js', 1, [], { mark: 'repeat', ref: check.id })],
    guessed('logout'),
  );
  const user = node('routes/userRouter.js', 'routes/userRouter.js', 1, [login, logout], guessed('user'));
  const send = node('ChatController.send', 'controllers/chat.js', 4, [], named('Send a message'));
  const chat = node('routes/chatRouter.js', 'routes/chatRouter.js', 1, [send], named('Chats'));
  const add = node('LikeController.add', 'controllers/like.js', 3, [], named('Add a like'));
  const remove = node('LikeController.remove', 'controllers/like.js', 9, [], guessed('remove'));
  const like = node('routes/likeRouter.js', 'routes/likeRouter.js', 1, [add, remove], guessed('like'));
  const routes = node('routes/index.js', 'routes/index.js', 1, [user, chat, like]);
  const root = node('index.js', 'index.js', 1, [routes]);
  return {
    map: { repo: 'app', language: 'javascript', entry: 'index.js', root },
    nodes: { user, login, logout, chat, like, add, remove, routes },
  };
}

/** A fake model: it records the requests and names each id `Name of <id>`. */
class FakeLlm implements Llm {
  readonly name = 'fake';
  readonly requests: LlmRequest<unknown>[] = [];
  fail: (prompt: string) => boolean = () => false;

  async ask<T>(request: LlmRequest<T>): Promise<T> {
    this.requests.push(request as LlmRequest<unknown>);
    if (this.fail(request.prompt)) throw new Error('the model is busy');
    const shape = (request.schema as unknown as z.ZodObject).shape;
    return Object.fromEntries(Object.keys(shape).map((id) => [id, ` Name of ${id} `])) as T;
  }
}

const readCode = (file: string): string => `// the code of ${file}`;

describe('the groups of features', () => {
  it('makes one group for each feature at the top, with the features of its branch', () => {
    const { map, nodes } = sampleMap();
    const groups = featureGroups(map.root);
    expect(groups.map((group) => group.top)).toEqual([nodes.user, nodes.chat, nodes.like]);
    const [user] = groups;
    expect(user?.parent).toBe(nodes.routes);
    expect(user?.features).toEqual([nodes.user, nodes.login, nodes.logout]);
  });

  it('gives the files of the parent and of the branch, near the top first, without marked nodes', () => {
    const { map } = sampleMap();
    const [user] = featureGroups(map.root);
    expect(user?.files).toEqual([
      'routes/index.js',
      'routes/userRouter.js',
      'controllers/user.js',
      'services/user.js',
      'utils.js',
    ]);
  });

  it('shows the tree of the calls with the ids and the names of the features', () => {
    const { map, nodes } = sampleMap();
    const outline = outlineOf(featureGroups(map.root)[0] as ReturnType<typeof featureGroups>[number]);
    expect(outline.split('\n')).toEqual([
      '- routes/index.js (file routes/index.js) — the node above the feature',
      `  - [${nodes.user?.id}] routes/userRouter.js (file routes/userRouter.js) — guessed name: user`,
      `    - [${nodes.login?.id}] UserController.login (method, controllers/user.js:10) — guessed name: login`,
      '      - UserService.login (method, services/user.js:5)',
      '        - check (function, utils.js:1)',
      `    - [${nodes.logout?.id}] UserController.logout (method, controllers/user.js:30) — guessed name: logout`,
      '      - check (function, utils.js:1) — expanded in another branch',
    ]);
  });
});

describe('the namer', () => {
  it('asks one request for each group with a guessed feature, only for the guessed ids', async () => {
    const { map, nodes } = sampleMap();
    const llm = new FakeLlm();
    const results = await nameFeatures(map, { llm, readFile: readCode });
    expect(llm.requests).toHaveLength(2);
    const [user, like] = llm.requests;
    const ids = (request: LlmRequest<unknown> | undefined) =>
      request ? Object.keys((request.schema as unknown as z.ZodObject).shape) : [];
    expect(ids(user)).toEqual([nodes.user?.id, nodes.login?.id, nodes.logout?.id]);
    expect(ids(like)).toEqual([nodes.like?.id, nodes.remove?.id]);
    expect(like?.prompt).toContain('LikeController.add (method, controllers/like.js:3) — name: Add a like');
    expect(results.map((result) => result.names.map(({ node, name }) => [node.name, name]))).toEqual([
      [
        ['routes/userRouter.js', `Name of ${nodes.user?.id}`],
        ['UserController.login', `Name of ${nodes.login?.id}`],
        ['UserController.logout', `Name of ${nodes.logout?.id}`],
      ],
      [
        ['routes/likeRouter.js', `Name of ${nodes.like?.id}`],
        ['LikeController.remove', `Name of ${nodes.remove?.id}`],
      ],
    ]);
  });

  it('gives the model the product, the group and the code of the files of the group', async () => {
    const { map } = sampleMap();
    const llm = new FakeLlm();
    await nameFeatures(map, { llm, readFile: readCode });
    const prompt = llm.requests[0]?.prompt ?? '';
    expect(prompt).toContain('The product: the repository `app` (javascript). The entry point is `index.js`.');
    expect(prompt).toContain('The features at the top of the product: user, Chats, like.');
    expect(prompt).toContain('=== services/user.js ===\n// the code of services/user.js');
    expect(prompt).not.toContain('controllers/like.js ===');
  });

  it('needs a name for each asked id: the schema refuses an answer without one', async () => {
    const { map, nodes } = sampleMap();
    const llm = new FakeLlm();
    await nameFeatures(map, { llm, readFile: readCode });
    const schema = llm.requests[0]?.schema;
    const answer = { [nodes.user?.id ?? '']: 'User accounts', [nodes.login?.id ?? '']: 'Log in' };
    expect(schema?.safeParse(answer).success).toBe(false);
    expect(schema?.safeParse({ ...answer, [nodes.logout?.id ?? '']: 'Log out' }).success).toBe(true);
  });

  it('keeps the names of the other groups when one request fails', async () => {
    const { map } = sampleMap();
    const llm = new FakeLlm();
    llm.fail = (prompt) => prompt.includes('The group: user.');
    const results = await nameFeatures(map, { llm, readFile: readCode });
    expect(results.map((result) => [result.group.top.name, result.error, result.names.length])).toEqual([
      ['routes/userRouter.js', 'the model is busy', 0],
      ['routes/likeRouter.js', undefined, 2],
    ]);
  });

  it('omits the files after the limit of the code and tells which ones', async () => {
    const { map } = sampleMap();
    const llm = new FakeLlm();
    const readFile = (file: string) => (file === 'services/user.js' ? 'x'.repeat(MAX_CODE_CHARS) : readCode(file));
    const [user] = await nameFeatures(map, { llm, readFile });
    expect(user?.omitted).toEqual(['services/user.js']);
    expect(llm.requests[0]?.prompt).toContain('These files of the group are too large to show: services/user.js.');
    expect(llm.requests[0]?.prompt).toContain('=== utils.js ===');
  });

  it('asks nothing when each feature has a name from the feature file', async () => {
    const { map, nodes } = sampleMap();
    for (const feature of [nodes.user, nodes.login, nodes.logout, nodes.like, nodes.remove]) {
      if (feature?.feature) feature.feature.source = 'file';
    }
    const llm = new FakeLlm();
    expect(await nameFeatures(map, { llm, readFile: readCode })).toEqual([]);
    expect(llm.requests).toEqual([]);
  });
});

describe('the entries of the feature file', () => {
  it('points to a file node by its file and to a function by its name', () => {
    const { map, nodes } = sampleMap();
    const names = [
      { node: nodes.user as TreeNode, name: 'User accounts' },
      { node: nodes.login as TreeNode, name: 'Log in' },
    ];
    expect(toEntries(map.root, names)).toEqual([
      { name: 'User accounts', file: 'routes/userRouter.js' },
      { name: 'Log in', file: 'controllers/user.js', function: 'UserController.login' },
    ]);
  });

  it('adds the line only for two functions with one name in one file', () => {
    const first = node('handler', 'a.js', 2, [], guessed('first'));
    const second = node('handler', 'a.js', 8, [], guessed('second'));
    const other = node('other', 'a.js', 12, [], guessed('other'));
    const root = node('index.js', 'index.js', 1, [first, second, other]);
    const names = [first, second, other].map((feature) => ({ node: feature, name: `Name ${feature.line}` }));
    expect(toEntries(root, names)).toEqual([
      { name: 'Name 2', file: 'a.js', function: 'handler', line: 2 },
      { name: 'Name 8', file: 'a.js', function: 'handler', line: 8 },
      { name: 'Name 12', file: 'a.js', function: 'other' },
    ]);
  });

  it('gives entries that replace the guessed names in a new tree', async () => {
    const { map, nodes } = sampleMap();
    const results = await nameFeatures(map, { llm: new FakeLlm(), readFile: readCode });
    const entries = toEntries(
      map.root,
      results.flatMap((result) => result.names),
    );
    const fresh = sampleMap();
    addFeatures(fresh.map.root, entries);
    expect(fresh.nodes.login?.feature).toEqual({ name: `Name of ${nodes.login?.id}`, source: 'file' });
    expect(fresh.nodes.user?.feature).toEqual({ name: `Name of ${nodes.user?.id}`, source: 'file' });
  });
});
