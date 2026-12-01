import { cpSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { readFeatureFile, updateFeatureFile } from '../src/analysed-repo/feature-file.ts';
import type { NamedFeature } from '../src/analysed-repo/feature-file-schema.ts';
import { writeMapFile } from '../src/analysed-repo/map-file.ts';
import { collectFeatures } from '../src/build-code-map/collect-features.ts';
import { findFeatures, type NodeFeature } from '../src/build-code-map/find-features.ts';
import { buildMap, findTarget } from '../src/build-code-map/index.ts';
import type { CodeMap, Feature, TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import { findFeaturesToSplit } from '../src/code-map-contract/find-features-to-split.ts';
import { findFeatureAnchors } from '../src/code-map-contract/mark-stale-features.ts';
import {
  findFeatureGroups,
  findFeaturePaths,
  formatGroupOutline,
} from '../src/name-and-describe-features/find-feature-groups.ts';
import { findLongSentences } from '../src/name-and-describe-features/find-long-sentences.ts';
import { runNamer } from '../src/name-and-describe-features/index.ts';
import type { LanguageModel, LanguageModelRequest } from '../src/name-and-describe-features/language-model.ts';
import {
  addTextsToNamedFeatures,
  type FeatureText,
  findGroupsToSplit,
  MAX_CODE_CHARACTERS,
  nameFeatures,
} from '../src/name-and-describe-features/name-features.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';
import {
  findOutlineIds,
  LARGE_FEATURE_ENTRY,
  listChoosableIds,
  SubFeatureLanguageModel,
  writeLargeFeatureRepo,
  writeNestedFeatureRepo,
} from './support/large-feature-repo.ts';

let count = 0;
function node(
  name: string,
  file: string,
  line: number,
  children: FeatureTreeNode[] = [],
  more: { feature?: NodeFeature; mark?: 'repeat'; ref?: string } = {},
): FeatureTreeNode {
  const kind = name === file ? 'file' : name.includes('.') ? 'method' : 'function';
  return { id: `n${count++}`, name, kind, file, line, children, ...more };
}
const guessed = (name: string): { feature: NodeFeature } => ({ feature: { name, source: 'guessed' } });
const named = (name: string, description?: string): { feature: NodeFeature } => ({
  feature: description === undefined ? { name, source: 'file' } : { name, source: 'file', description },
});

/** The entries of the feature file that give the names of the sample. */
const FILE_ENTRIES: NamedFeature[] = [
  { name: 'Chats', file: 'routes/chatRouter.js' },
  {
    name: 'Send a message',
    description: 'Sends a message.',
    file: 'controllers/chat.js',
    function: 'ChatController.send',
  },
  { name: 'Add a like', description: 'Adds a like.', file: 'controllers/like.js', function: 'LikeController.add' },
];

/**
 * `user`: all guessed. `chat`: all named in the feature file; the feature has no description, its
 * action has one. `like`: one action is named and described in the file, the feature and the other
 * action are guessed.
 */
function sampleMap(): { map: CodeMap & { root: FeatureTreeNode }; nodes: Record<string, FeatureTreeNode> } {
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
  const send = node('ChatController.send', 'controllers/chat.js', 4, [], named('Send a message', 'Sends a message.'));
  const chat = node('routes/chatRouter.js', 'routes/chatRouter.js', 1, [send], named('Chats'));
  const add = node('LikeController.add', 'controllers/like.js', 3, [], named('Add a like', 'Adds a like.'));
  const remove = node('LikeController.remove', 'controllers/like.js', 9, [], guessed('remove'));
  const like = node('routes/likeRouter.js', 'routes/likeRouter.js', 1, [add, remove], guessed('like'));
  const routes = node('routes/index.js', 'routes/index.js', 1, [user, chat, like]);
  const root = node('index.js', 'index.js', 1, [routes]);
  return {
    map: { repo: 'app', language: 'javascript', entry: 'index.js', root, features: collectTestFeatures(root) },
    nodes: { user, login, logout, chat, send, like, add, remove, routes },
  };
}

/** The fields that the schema of a request needs for each id. */
function listRequestedFields(request: LanguageModelRequest<unknown> | undefined): Record<string, string[]> {
  const shape = request ? (request.schema as unknown as z.ZodObject).shape : {};
  return Object.fromEntries(
    Object.entries(shape).map(([id, schema]) => [id, Object.keys((schema as z.ZodObject).shape)]),
  );
}

/**
 * A fake model: it records the requests. It names each id `Name of <id>` and describes it
 * `Description of <id>`. As the real adapter, it gives the answer through the schema of the request.
 */
class FakeLanguageModel implements LanguageModel {
  readonly modelName = 'fake';
  readonly requests: LanguageModelRequest<unknown>[] = [];
  fail: (prompt: string) => boolean = () => false;

  async ask<T>(request: LanguageModelRequest<T>): Promise<T> {
    this.requests.push(request as LanguageModelRequest<unknown>);
    if (this.fail(request.prompt)) throw new Error('the model is busy');
    const answer = Object.entries(listRequestedFields(request as LanguageModelRequest<unknown>)).map(([id, fields]) => [
      id,
      Object.fromEntries(fields.map((field) => [field, ` ${field === 'name' ? 'Name' : 'Description'} of ${id} `])),
    ]);
    return request.schema.parse(Object.fromEntries(answer));
  }
}

/** The texts of the results: `[node name, new name, description]`. */
const summarizeTexts = (texts: readonly FeatureText[]) =>
  texts.map(({ node, name, description }) => [node.name, name, description]);

const readCode = (file: string): string => `// the code of ${file}`;

/** The id of the first node of the tree with this name. */
function findNodeIdByName(root: TreeNode, name: string): string | undefined {
  if (root.name === name) return root.id;
  for (const child of root.children) {
    const id = findNodeIdByName(child, name);
    if (id !== undefined) return id;
  }
  return undefined;
}

/** The tree and the list of the features of a test tree: the data of a map that the namer uses. */
const testMap = (root: FeatureTreeNode) => ({ root, features: collectTestFeatures(root) });
/** The feature of a node in the list of the features of a map. */
const findFeatureOf = (map: { features: readonly Feature[] }, node: TreeNode | undefined): Feature =>
  map.features.find((feature) => feature.id === node?.id) as Feature;

describe('the groups of features', () => {
  it('makes one group for each feature at the top, with the features of its branch', () => {
    const { map, nodes } = sampleMap();
    const groups = findFeatureGroups(map);
    expect(groups.map((group) => group.top)).toEqual([nodes.user, nodes.chat, nodes.like]);
    const [user] = groups;
    expect(user?.parent).toBe(nodes.routes);
    expect(user?.features.map((feature) => feature.id)).toEqual([nodes.user?.id, nodes.login?.id, nodes.logout?.id]);
  });

  it('gives the files of the parent and of the branch, near the top first, without marked nodes', () => {
    const { map } = sampleMap();
    const [user] = findFeatureGroups(map);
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
    const outline = formatGroupOutline(findFeatureGroups(map)[0] as ReturnType<typeof findFeatureGroups>[number]);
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

  it('shows each feature of a large branch, and tells the number of the other nodes', () => {
    const many = Array.from({ length: 450 }, (_, index) => node(`step${index}`, 'steps.js', index + 1));
    const last = node('Jobs.finish', 'jobs.js', 7, [], guessed('finish'));
    const top = node('jobs.js', 'jobs.js', 1, [...many, last], guessed('jobs'));
    const root = node('index.js', 'index.js', 1, [top]);
    const lines = formatGroupOutline(
      findFeatureGroups(testMap(root))[0] as ReturnType<typeof findFeatureGroups>[number],
    ).split('\n');
    expect(lines).toContain(`    - [${last.id}] Jobs.finish (method, jobs.js:7) — guessed name: finish`);
    expect(lines.at(-1)).toMatch(/^- … \d+ more nodes are not shown$/);
    expect(lines.length).toBeLessThanOrEqual(400 + 2 + 1);
  });

  it('tells the feature that expands a repeated function: the feature uses its code', () => {
    const { map } = sampleMap();
    const outline = formatGroupOutline(
      findFeatureGroups(map)[0] as ReturnType<typeof findFeatureGroups>[number],
      findFeaturePaths(map),
    );
    expect(outline.split('\n').at(-1)).toBe(
      '      - check (function, utils.js:1) — expanded in another branch, in the feature "user (guessed name) › login (guessed name)"',
    );
  });
});

/** A CLI in ES modules: the entry loads the module of the namer, then it calls its function (a part). */
function moduleMap() {
  const read = node('readFeatureFile', 'src/repo/feature-file.ts', 13, [], guessed('readFeatureFile'));
  const update = node('updateFeatureFile', 'src/repo/feature-file.ts', 33, [], guessed('updateFeatureFile'));
  const run = node('runNamer', 'src/namer/main.ts', 22, [read, update]);
  const load = node('src/namer/main.ts', 'src/namer/main.ts', 1, [node('setup', 'src/namer/setup.ts', 2)], {
    feature: { name: 'namer/main', source: 'guessed', parts: [run.id] },
  });
  const root = node('bin/cli.ts', 'bin/cli.ts', 1, [load, run]);
  return { root, load, run, read, update };
}

describe('the groups of a feature with parts', () => {
  it('puts the parts into the group of the feature: their files and the features below them', () => {
    const { root, load, run, read, update } = moduleMap();
    const groups = findFeatureGroups(testMap(root));
    expect(groups).toHaveLength(1);
    expect(groups[0]?.parts).toEqual([run]);
    expect(groups[0]?.features.map((feature) => feature.id)).toEqual([load.id, read.id, update.id]);
    expect(groups[0]?.files).toEqual([
      'bin/cli.ts',
      'src/namer/main.ts',
      'src/namer/setup.ts',
      'src/repo/feature-file.ts',
    ]);
  });

  it('shows each part in the outline of the group, below the node above the feature, before the load', () => {
    const { root, load, read, update } = moduleMap();
    const outline = formatGroupOutline(
      findFeatureGroups(testMap(root))[0] as ReturnType<typeof findFeatureGroups>[number],
    );
    expect(outline.split('\n')).toEqual([
      '- bin/cli.ts (file bin/cli.ts) — the node above the feature',
      `  - runNamer (function, src/namer/main.ts:22) — a part of the feature [${load.id}]: the node above calls this code of its module`,
      `    - [${read.id}] readFeatureFile (function, src/repo/feature-file.ts:13) — guessed name: readFeatureFile`,
      `    - [${update.id}] updateFeatureFile (function, src/repo/feature-file.ts:33) — guessed name: updateFeatureFile`,
      `  - [${load.id}] src/namer/main.ts (file src/namer/main.ts) — guessed name: namer/main`,
      '    - setup (function, src/namer/setup.ts:2)',
    ]);
  });

  it('keeps the parts and the nodes below them in the outline when the load of the module is large', () => {
    const write = node('writeReport', 'src/namer/report.ts', 4);
    const run = node('runNamer', 'src/namer/main.ts', 22, [write]);
    const setup = Array.from({ length: 450 }, (_, index) => node(`setup${index}`, 'src/namer/setup.ts', index + 1));
    const load = node('src/namer/main.ts', 'src/namer/main.ts', 1, setup, {
      feature: { name: 'namer/main', source: 'guessed', parts: [run.id] },
    });
    const root = node('bin/cli.ts', 'bin/cli.ts', 1, [load, run]);
    const lines = formatGroupOutline(
      findFeatureGroups(testMap(root))[0] as ReturnType<typeof findFeatureGroups>[number],
    ).split('\n');
    expect(lines).toContain(
      `  - runNamer (function, src/namer/main.ts:22) — a part of the feature [${load.id}]: the node above calls this code of its module`,
    );
    expect(lines).toContain('    - writeReport (function, src/namer/report.ts:4)');
    expect(lines.at(-1)).toMatch(/^- … \d+ more nodes are not shown$/);
  });

  it('gives a part and the nodes below it the path of the feature', () => {
    const { root, run, read } = moduleMap();
    const paths = findFeaturePaths(testMap(root));
    expect(paths.get(run.id)).toBe('namer/main (guessed name)');
    expect(paths.get(read.id)).toBe('namer/main (guessed name) › readFeatureFile (guessed name)');
    expect(paths.has(root.id)).toBe(false);
  });

  it('follows the parent of each feature, as the page does: a part with its own feature is below its sibling', () => {
    const { root, load, run, read } = moduleMap();
    run.feature = { name: 'Run the namer', source: 'file' };
    const map = testMap(root);
    expect(findFeatureOf(map, run).parent).toBe(load.id);
    const paths = findFeaturePaths(map);
    expect(paths.get(run.id)).toBe('namer/main (guessed name) › Run the namer');
    expect(paths.get(read.id)).toBe('namer/main (guessed name) › Run the namer › readFeatureFile (guessed name)');
  });
});

describe('the namer', () => {
  it('asks one request for each group with a feature without a description', async () => {
    const { map, nodes } = sampleMap();
    const languageModel = new FakeLanguageModel();
    const results = await nameFeatures(map, { languageModel, readFile: readCode });
    expect(languageModel.requests.map(listRequestedFields)).toEqual([
      {
        [nodes.user?.id ?? '']: ['name', 'description'],
        [nodes.login?.id ?? '']: ['name', 'description'],
        [nodes.logout?.id ?? '']: ['name', 'description'],
      },
      { [nodes.chat?.id ?? '']: ['description'] },
      { [nodes.like?.id ?? '']: ['name', 'description'], [nodes.remove?.id ?? '']: ['name', 'description'] },
    ]);
    expect(results.map((result) => summarizeTexts(result.texts))).toEqual([
      [
        ['routes/userRouter.js', `Name of ${nodes.user?.id}`, `Description of ${nodes.user?.id}`],
        ['UserController.login', `Name of ${nodes.login?.id}`, `Description of ${nodes.login?.id}`],
        ['UserController.logout', `Name of ${nodes.logout?.id}`, `Description of ${nodes.logout?.id}`],
      ],
      [['routes/chatRouter.js', undefined, `Description of ${nodes.chat?.id}`]],
      [
        ['routes/likeRouter.js', `Name of ${nodes.like?.id}`, `Description of ${nodes.like?.id}`],
        ['LikeController.remove', `Name of ${nodes.remove?.id}`, `Description of ${nodes.remove?.id}`],
      ],
    ]);
  });

  it('tells the model which ids get a name and which ids keep the name of a person', async () => {
    const { map, nodes } = sampleMap();
    const languageModel = new FakeLanguageModel();
    await nameFeatures(map, { languageModel, readFile: readCode });
    const [user, chat, like] = languageModel.requests.map((request) => request.prompt);
    expect(user).toContain(
      `Give a name and a description to each of these ids: ${nodes.user?.id}, ${nodes.login?.id}, ${nodes.logout?.id}.`,
    );
    expect(user).not.toContain('Give only a description');
    expect(user).not.toContain('The other features of the group');
    expect(chat).toContain(
      `Give only a description to each of these ids, and keep their names: a person gave them: ${nodes.chat?.id}.`,
    );
    expect(chat).not.toContain('Give a name and a description');
    expect(chat).toContain('ChatController.send (method, controllers/chat.js:4) — name: Send a message');
    expect(like).toContain('The other features of the group have a name and a description from a person: keep them.');
  });

  it('gives the model the product, the group, the relations and the code of the files of the group', async () => {
    const { map } = sampleMap();
    const languageModel = new FakeLanguageModel();
    await nameFeatures(map, { languageModel, readFile: readCode });
    const prompt = languageModel.requests[0]?.prompt ?? '';
    expect(prompt).toContain('The product: the repository `app` (javascript). The entry point is `index.js`.');
    expect(prompt).toContain(
      'The features at the top of the product: user (guessed name), Chats, like (guessed name).',
    );
    expect(prompt).toContain('expanded in another branch, in the feature "user (guessed name) › login (guessed name)"');
    expect(prompt).toContain('=== services/user.js ===\n// the code of services/user.js');
    expect(prompt).not.toContain('controllers/like.js ===');
  });

  it('tells the model all of the entry points of a map with more than one entry file (S28b)', async () => {
    const { map } = sampleMap();
    const page: TreeNode = {
      id: 'page',
      name: 'web/main.js',
      kind: 'file',
      file: 'web/main.js',
      line: 1,
      children: [],
    };
    const root: TreeNode = { id: 'repo', name: 'app', kind: 'repo', file: '.', line: 1, children: [map.root, page] };
    const languageModel = new FakeLanguageModel();
    await nameFeatures({ ...map, entries: [map.entry, 'web/main.js'], root }, { languageModel, readFile: readCode });
    expect(languageModel.requests[0]?.prompt).toContain(
      'The product: the repository `app` (javascript). The entry points are `index.js`, `web/main.js`.',
    );
  });

  it('marks the guessed names of the other features, and tells the model not to write them in a description', async () => {
    // A bug: the requests run at the same time, thus the model sees only the guessed names of the
    // other features. A description of `antatlas-visualizer` told «It uses Engine/build-map».
    const { map } = sampleMap();
    const languageModel = new FakeLanguageModel();
    await nameFeatures(map, { languageModel, readFile: readCode });
    const [user] = languageModel.requests;
    expect(user?.prompt).toContain(
      'The features at the top of the product: user (guessed name), Chats, like (guessed name).',
    );
    expect(user?.prompt).toContain('in the feature "user (guessed name) › login (guessed name)"');
    expect(user?.prompt).toContain('The group: user (guessed name).');
    expect(user?.system).toContain('Do not write a guessed name in a description');
  });

  it('tells the model to write each description in ASD-STE100 and does not change the rules for a name', async () => {
    const { map } = sampleMap();
    const languageModel = new FakeLanguageModel();
    await nameFeatures(map, { languageModel, readFile: readCode });
    for (const { system } of languageModel.requests) {
      expect(system).toContain('Write each description in ASD-STE100 Simplified Technical English');
      expect(system).toContain('A sentence has 25 words or fewer.');
      expect(system).toContain('Each sentence has a subject');
      expect(system).toContain('Do not use phrasal verbs, for example "sign in", "log out" or "set up".');
      expect(system).toContain('An action tells what it does for the user: 2 to 6 words, it starts with a verb.');
    }
  });

  it('needs each field for each asked id: the schema refuses an answer without one', async () => {
    const { map, nodes } = sampleMap();
    const languageModel = new FakeLanguageModel();
    await nameFeatures(map, { languageModel, readFile: readCode });
    const schema = languageModel.requests[0]?.schema;
    const text = (name: string) => ({ name, description: `${name}.` });
    const answer = { [nodes.user?.id ?? '']: text('User accounts'), [nodes.login?.id ?? '']: text('Log in') };
    expect(schema?.safeParse(answer).success).toBe(false);
    expect(schema?.safeParse({ ...answer, [nodes.logout?.id ?? '']: { name: 'Log out' } }).success).toBe(false);
    expect(schema?.safeParse({ ...answer, [nodes.logout?.id ?? '']: text('Log out') }).success).toBe(true);
  });

  it('refuses a name or a description of spaces only', async () => {
    const { map, nodes } = sampleMap();
    const languageModel = new FakeLanguageModel();
    await nameFeatures(map, { languageModel, readFile: readCode });
    const schema = languageModel.requests[0]?.schema;
    const answer = (logout: object) => ({
      [nodes.user?.id ?? '']: { name: 'User accounts', description: 'Keeps the accounts.' },
      [nodes.login?.id ?? '']: { name: 'Log in', description: 'Checks the password.' },
      [nodes.logout?.id ?? '']: logout,
    });
    expect(schema?.safeParse(answer({ name: '   ', description: 'Ends the session.' })).success).toBe(false);
    expect(schema?.safeParse(answer({ name: 'Log out', description: ' \n ' })).success).toBe(false);
  });

  it('keeps the texts of the other groups when one request fails', async () => {
    const { map } = sampleMap();
    const languageModel = new FakeLanguageModel();
    languageModel.fail = (prompt) => prompt.includes('The group: user (guessed name).');
    const results = await nameFeatures(map, { languageModel, readFile: readCode });
    expect(results.map((result) => [result.group.top.name, result.error, result.texts.length])).toEqual([
      ['routes/userRouter.js', 'the model is busy', 0],
      ['routes/chatRouter.js', undefined, 1],
      ['routes/likeRouter.js', undefined, 2],
    ]);
  });

  it('omits the files after the limit of the code and tells which ones', async () => {
    const { map } = sampleMap();
    const languageModel = new FakeLanguageModel();
    const readFile = (file: string) => (file === 'services/user.js' ? 'x'.repeat(MAX_CODE_CHARACTERS) : readCode(file));
    const [user] = await nameFeatures(map, { languageModel, readFile });
    expect(user?.omitted).toEqual(['services/user.js']);
    expect(languageModel.requests[0]?.prompt).toContain(
      'These files of the group are too large to show: services/user.js.',
    );
    expect(languageModel.requests[0]?.prompt).toContain('=== utils.js ===');
  });

  it('asks nothing when each feature has a name and a description from the feature file', async () => {
    const { map, nodes } = sampleMap();
    for (const feature of [nodes.user, nodes.login, nodes.logout, nodes.chat, nodes.like, nodes.remove]) {
      if (feature?.feature) feature.feature = { name: feature.feature.name, source: 'file', description: 'Done.' };
    }
    map.features = collectTestFeatures(map.root);
    const languageModel = new FakeLanguageModel();
    expect(await nameFeatures(map, { languageModel, readFile: readCode })).toEqual([]);
    expect(languageModel.requests).toEqual([]);
  });
});

describe('the entries of the feature file', () => {
  it('adds an entry for a guessed feature: a file node by its file, a function by its name', () => {
    const { map, nodes } = sampleMap();
    const texts = [
      {
        feature: findFeatureOf(map, nodes.user),
        node: nodes.user as TreeNode,
        name: 'User accounts',
        description: 'Keeps the accounts.',
      },
      {
        feature: findFeatureOf(map, nodes.login),
        node: nodes.login as TreeNode,
        name: 'Log in',
        description: 'Checks the password.',
      },
    ];
    expect(addTextsToNamedFeatures(map.root, FILE_ENTRIES, texts)).toEqual([
      ...FILE_ENTRIES,
      { name: 'User accounts', description: 'Keeps the accounts.', file: 'routes/userRouter.js' },
      {
        name: 'Log in',
        description: 'Checks the password.',
        file: 'controllers/user.js',
        function: 'UserController.login',
      },
    ]);
  });

  it('puts the description of a named feature into the entry that names it and keeps the name', () => {
    const { map, nodes } = sampleMap();
    const old = { name: 'Old chats', file: 'routes/chatRouter.js' };
    const features = [old, ...FILE_ENTRIES];
    const entries = addTextsToNamedFeatures(map.root, features, [
      { feature: findFeatureOf(map, nodes.chat), node: nodes.chat as TreeNode, description: 'Keeps the chats.' },
    ]);
    // The second entry wins in `findFeatures`: it gets the description. The order of the fields stays.
    expect(entries).toEqual([
      old,
      { name: 'Chats', description: 'Keeps the chats.', file: 'routes/chatRouter.js' },
      ...FILE_ENTRIES.slice(1),
    ]);
    expect(Object.keys(entries[1] ?? {})).toEqual(['name', 'description', 'file']);
  });

  it('keeps the text that a person wrote into the file while the model worked', () => {
    const { map, nodes } = sampleMap();
    const texts = [
      {
        feature: findFeatureOf(map, nodes.user),
        node: nodes.user as TreeNode,
        name: 'User accounts',
        description: 'Keeps the accounts.',
      },
      {
        feature: findFeatureOf(map, nodes.login),
        node: nodes.login as TreeNode,
        name: 'Log in',
        description: 'Checks the password.',
      },
      { feature: findFeatureOf(map, nodes.chat), node: nodes.chat as TreeNode, description: 'Keeps the chats.' },
    ];
    // The person named `user` and `login`, gave a description to `user` and to `chat`.
    const person = [
      { name: 'People', description: 'From a person.', file: 'routes/userRouter.js' },
      { name: 'Sign in', file: 'controllers/user.js', function: 'UserController.login' },
      { name: 'Chats', description: 'From a person too.', file: 'routes/chatRouter.js' },
    ];
    expect(addTextsToNamedFeatures(map.root, person, texts)).toEqual([
      person[0],
      {
        name: 'Sign in',
        description: 'Checks the password.',
        file: 'controllers/user.js',
        function: 'UserController.login',
      },
      person[2],
    ]);
  });

  it('adds the line only for two functions with one name in one file', () => {
    const first = node('handler', 'a.js', 2, [], guessed('first'));
    const second = node('handler', 'a.js', 8, [], guessed('second'));
    const other = node('other', 'a.js', 12, [], guessed('other'));
    const root = node('index.js', 'index.js', 1, [first, second, other]);
    const map = testMap(root);
    const texts = [first, second, other].map((featureNode) => ({
      feature: findFeatureOf(map, featureNode),
      node: featureNode,
      name: `Name ${featureNode.line}`,
      description: 'Does it.',
    }));
    expect(addTextsToNamedFeatures(root, [], texts)).toEqual([
      { name: 'Name 2', description: 'Does it.', file: 'a.js', function: 'handler', line: 2 },
      { name: 'Name 8', description: 'Does it.', file: 'a.js', function: 'handler', line: 8 },
      { name: 'Name 12', description: 'Does it.', file: 'a.js', function: 'other' },
    ]);
  });

  it('gives entries that give the new names and the descriptions to a new tree', async () => {
    const { map, nodes } = sampleMap();
    const results = await nameFeatures(map, { languageModel: new FakeLanguageModel(), readFile: readCode });
    const entries = addTextsToNamedFeatures(
      map.root,
      FILE_ENTRIES,
      results.flatMap((result) => result.texts),
    );
    const fresh = sampleMap();
    const featureByNodeId = findFeatures(fresh.map.root, entries);
    const findFreshFeature = (node: TreeNode | undefined) => featureByNodeId.get(node?.id ?? '');
    expect(findFreshFeature(fresh.nodes.login)).toEqual({
      name: `Name of ${nodes.login?.id}`,
      source: 'file',
      description: `Description of ${nodes.login?.id}`,
    });
    expect(findFreshFeature(fresh.nodes.chat)).toEqual({
      name: 'Chats',
      source: 'file',
      description: `Description of ${nodes.chat?.id}`,
    });
    expect(findFreshFeature(fresh.nodes.add)).toEqual({
      name: 'Add a like',
      source: 'file',
      description: 'Adds a like.',
    });
    expect(entries).toHaveLength(FILE_ENTRIES.length + 5);
  });
});

describe('the check of a description', () => {
  const words = (count: number): string => `${Array.from({ length: count }, () => 'word').join(' ')}.`;

  it('finds each sentence of more than 25 words, and accepts a sentence of 25 words', () => {
    expect(findLongSentences(`${words(25)} ${words(3)}`)).toEqual([]);
    expect(findLongSentences(`${words(3)} ${words(26)}\n${words(30)}`)).toEqual([words(26), words(30)]);
  });

  it('counts a text without a full stop as one sentence', () => {
    expect(findLongSentences(words(26).slice(0, -1))).toEqual([words(26).slice(0, -1)]);
    expect(findLongSentences('  ')).toEqual([]);
  });
});

describe('the namer and an old description (S19b)', () => {
  /** The sample map, with the mark of an old description on `Send a message`. */
  function sampleMapWithOldSend() {
    const { map, nodes } = sampleMap();
    const features = map.features.map((feature) =>
      feature.id === nodes.send?.id ? { ...feature, isStale: true } : feature,
    );
    return { map: { ...map, features }, nodes };
  }

  it('asks only a new description for a feature whose description is older than its code', async () => {
    const { map, nodes } = sampleMapWithOldSend();
    const languageModel = new FakeLanguageModel();
    await nameFeatures(map, { languageModel, readFile: readCode });
    const chatRequest = languageModel.requests.find((request) => request.prompt.includes(nodes.send?.id ?? ''));
    expect(listRequestedFields(chatRequest)).toEqual({
      [nodes.chat?.id ?? '']: ['description'],
      [nodes.send?.id ?? '']: ['description'],
    });
    expect(chatRequest?.prompt).toContain(
      `Give a new description to each of these ids, from the code of now, and keep their names: their code changed after the old description: ${nodes.send?.id}.`,
    );
    expect(chatRequest?.prompt).not.toContain('Sends a message.');
  });

  it('writes the new description over the old one, and the name stays', () => {
    const { map, nodes } = sampleMapWithOldSend();
    const send = findFeatureOf(map, nodes.send);
    const texts: FeatureText[] = [
      { feature: send, node: nodes.send as TreeNode, description: 'Sends a message to a chat.' },
    ];
    expect(addTextsToNamedFeatures(map.root, FILE_ENTRIES, texts)).toEqual([
      FILE_ENTRIES[0],
      { ...FILE_ENTRIES[1], description: 'Sends a message to a chat.' },
      FILE_ENTRIES[2],
    ]);
  });

  it('keeps a description that a person wrote while the model worked', () => {
    const { map, nodes } = sampleMapWithOldSend();
    const send = findFeatureOf(map, nodes.send);
    const texts: FeatureText[] = [{ feature: send, node: nodes.send as TreeNode, description: 'A text of the model.' }];
    const entries = FILE_ENTRIES.map((entry) =>
      entry.name === 'Send a message' ? { ...entry, description: 'A text of a person.' } : entry,
    );
    expect(addTextsToNamedFeatures(map.root, entries, texts)).toEqual(entries);
  });

  it('keeps a description that is not old: the text of a person stays', () => {
    const { map, nodes } = sampleMap();
    const send = findFeatureOf(map, nodes.send);
    const texts: FeatureText[] = [{ feature: send, node: nodes.send as TreeNode, description: 'Another text.' }];
    expect(addTextsToNamedFeatures(map.root, FILE_ENTRIES, texts)).toEqual(FILE_ENTRIES);
  });
});

describe('the split of a large feature (S32)', () => {
  const PAGE_ENTRY = { name: 'Page', description: 'Shows the page.', file: 'main.tsx' };

  /**
   * A page as in React: `main.tsx` (a feature with a description) loads `App.tsx` and calls `App`.
   * `App` calls the work of the page in 18 files. Only the page is a feature.
   */
  function largePageMap() {
    const helper = node('findMatches', 'find-matches.ts', 3);
    const search = node('Search', 'Search.tsx', 1, [helper]);
    const panel = node('Panel', 'Panel.tsx', 1);
    const abstractCall: FeatureTreeNode = { ...node('Store.save', 'store.ts', 2), isAbstract: true };
    const repeat = node('findMatches', 'find-matches.ts', 3, [], { mark: 'repeat', ref: helper.id });
    const load = node('use-data.ts', 'use-data.ts', 1);
    const steps = Array.from({ length: 13 }, (_, index) => node(`step${index}`, `step-${index}.ts`, 1));
    const app = node('App', 'App.tsx', 1, [search, panel, abstractCall, repeat, load, ...steps]);
    const root = node(
      'main.tsx',
      'main.tsx',
      1,
      [node('App.tsx', 'App.tsx', 1), app],
      named('Page', 'Shows the page.'),
    );
    const map = { repo: 'app', language: 'typescript', entry: 'main.tsx', root, features: collectTestFeatures(root) };
    return { map, nodes: { root, app, search, helper, panel, abstractCall, repeat, load, steps } };
  }

  /** The request of the split of the sample page, with the ids that the model can choose. */
  async function requestPageSplit() {
    const { map, nodes } = largePageMap();
    const languageModel = new SubFeatureLanguageModel();
    languageModel.choose = () => [nodes.search.id, nodes.panel.id];
    const results = await nameFeatures(map, { languageModel, readFile: readCode });
    const request = languageModel.requests[0] as LanguageModelRequest<unknown>;
    return { map, nodes, results, request };
  }

  it('asks the model to choose the sub-features of a large feature without smaller features', async () => {
    const { map, nodes, request } = await requestPageSplit();
    expect(findGroupsToSplit(map).map((group) => group.top)).toEqual([nodes.root]);
    // `App`, `Search`, `findMatches`, `Panel` and 13 steps: not the loads, the mark and the function without code.
    expect(request.prompt).toContain(
      'The feature: Page. It has 17 functions and no smaller features. A person cannot read it as one part.',
    );
    expect(request.prompt).toContain(`- [${nodes.search.id}] Search (function, Search.tsx:1)`);
    expect(request.prompt).toContain('- findMatches (function, find-matches.ts:3) — expanded in another branch');
    expect(request.prompt).toContain('=== Search.tsx ===');
    // Not the feature node, not the load of a file, not a node with a mark, not a function without code.
    expect(listChoosableIds(request)).toEqual([
      nodes.app.id,
      nodes.search.id,
      nodes.helper.id,
      nodes.panel.id,
      ...nodes.steps.map((step) => step.id),
    ]);
  });

  it('refuses a node below another chosen node, a node two times, and fewer than 2 or more than 8 sub-features', async () => {
    const { nodes, request } = await requestPageSplit();
    const answer = (...ids: string[]) => ({
      subFeatures: ids.map((id) => ({ id, name: 'Do it', description: 'Does it.' })),
    });
    const isValid = (...ids: string[]) => request.schema.safeParse(answer(...ids)).success;
    expect(isValid(nodes.search.id, nodes.panel.id)).toBe(true);
    expect(isValid(nodes.search.id, nodes.helper.id)).toBe(false);
    expect(isValid(nodes.app.id, nodes.panel.id)).toBe(false);
    expect(isValid(nodes.search.id, nodes.search.id)).toBe(false);
    for (const id of [nodes.root.id, nodes.repeat.id, nodes.abstractCall.id, nodes.load.id, 'n-unknown']) {
      expect(isValid(nodes.search.id, id)).toBe(false);
    }
    expect(isValid(nodes.search.id)).toBe(false);
    const stepIds = nodes.steps.map((step) => step.id);
    expect(isValid(...stepIds.slice(0, 8))).toBe(true);
    expect(isValid(...stepIds.slice(0, 9))).toBe(false);
  });

  it('gives the new sub-features in the order of the tree, without a feature of the map', async () => {
    const { nodes, results } = await requestPageSplit();
    expect(results.map((result) => [result.request, result.group.top, result.error])).toEqual([
      ['split', nodes.root, undefined],
    ]);
    const group = results[0]?.group;
    expect(results[0]?.texts).toEqual([
      { group, node: nodes.search, name: `Use ${nodes.search.id}`, description: `Uses ${nodes.search.id}.` },
      { group, node: nodes.panel, name: `Use ${nodes.panel.id}`, description: `Uses ${nodes.panel.id}.` },
    ]);
  });

  it('asks no split when the model cannot choose 2 sub-features: each node below the node before it', async () => {
    // `App` and 10 functions, each one calls the next one: the page is large, but its functions are on one path.
    const chain = (index: number): FeatureTreeNode =>
      node(`draw${index}`, `draw-${index}.ts`, 1, index < 9 ? [chain(index + 1)] : []);
    const root = node(
      'main.tsx',
      'main.tsx',
      1,
      [node('App.tsx', 'App.tsx', 1), node('App', 'App.tsx', 1, [chain(0)])],
      named('Page', 'Shows it.'),
    );
    const map = { repo: 'app', language: 'typescript', entry: 'main.tsx', root, features: collectTestFeatures(root) };
    expect(findFeaturesToSplit(map).map((feature) => feature.name)).toEqual(['Page']);
    expect(findGroupsToSplit(map)).toEqual([]);
    const languageModel = new SubFeatureLanguageModel();
    expect(await nameFeatures(map, { languageModel, readFile: readCode })).toEqual([]);
    expect(languageModel.requests).toEqual([]);
  });

  it('writes an entry for each sub-feature: the engine makes features directly below the large feature', async () => {
    const { map, nodes, results } = await requestPageSplit();
    const entries = addTextsToNamedFeatures(map.root, [PAGE_ENTRY], results[0]?.texts ?? []);
    expect(entries).toEqual([
      PAGE_ENTRY,
      {
        name: `Use ${nodes.search.id}`,
        description: `Uses ${nodes.search.id}.`,
        file: 'Search.tsx',
        function: 'Search',
      },
      { name: `Use ${nodes.panel.id}`, description: `Uses ${nodes.panel.id}.`, file: 'Panel.tsx', function: 'Panel' },
    ]);
    const features = collectFeatures(map.root, findFeatures(map.root, entries));
    expect(features.map(({ name, parent }) => [name, parent])).toEqual([
      ['Page', undefined],
      [`Use ${nodes.search.id}`, nodes.root.id],
      [`Use ${nodes.panel.id}`, nodes.root.id],
    ]);
    // The rest of the page has `App` and 13 steps: the next round of the namer splits it too (S34).
    expect(findGroupsToSplit({ root: map.root, features }).map((group) => group.top)).toEqual([nodes.root]);
  });

  it('adds no sub-feature when an entry finds a node below the large feature: another namer split it while the model worked', async () => {
    const { map, results } = await requestPageSplit();
    const otherSplit = [
      PAGE_ENTRY,
      { name: 'Do step 0', description: 'Does step 0.', file: 'step-0.ts', function: 'step0' },
      { name: 'Do step 1', description: 'Does step 1.', file: 'step-1.ts', function: 'step1' },
    ];
    expect(addTextsToNamedFeatures(map.root, otherSplit, results[0]?.texts ?? [])).toEqual(otherSplit);
    // An entry on the node of the large feature is not below it: the sub-features go in.
    expect(addTextsToNamedFeatures(map.root, [PAGE_ENTRY], results[0]?.texts ?? [])).toHaveLength(3);
  });

  it('keeps the request of a split when a request of the names fails', async () => {
    const { map, nodes } = largePageMap();
    // A guessed feature with no description in another branch: one request of the names, one split.
    const guessedFeature = node('LikeController.add', 'like.js', 3, [], guessed('add'));
    const root = node('repo', '.', 1, [map.root, guessedFeature]);
    root.kind = 'repo';
    const languageModel = new SubFeatureLanguageModel();
    languageModel.choose = () => [nodes.search.id, nodes.panel.id];
    const results = await nameFeatures(
      { ...map, root, features: collectTestFeatures(root) },
      { languageModel, readFile: readCode },
    );
    expect(results.map((result) => [result.request, result.error, result.texts.length])).toEqual([
      ['name', 'not a split', 0],
      ['split', undefined, 2],
    ]);
  });
});

describe('new sub-features in the rest of a feature that has sub-features (S34)', () => {
  const PAGE_ENTRY = { name: 'Page', description: 'Shows the page.', file: 'main.tsx' };
  const SEARCH_ENTRY = { name: 'Search', description: 'Finds a feature.', file: 'Search.tsx', function: 'Search' };
  const LIST_ENTRY = { name: 'List', description: 'Shows the list.', file: 'List.tsx', function: 'List' };

  /**
   * `App` of the page calls `Search` (a sub-feature with a helper), `Toolbar` (it calls the
   * sub-feature `List`), `Panel` and 9 steps. The rest of the page has 12 functions.
   */
  function pageWithSubFeatures() {
    const helper = node('findMatches', 'find-matches.ts', 3);
    const search = node('Search', 'Search.tsx', 1, [helper], named('Search', 'Finds a feature.'));
    const list = node('List', 'List.tsx', 1, [], named('List', 'Shows the list.'));
    const toolbar = node('Toolbar', 'Toolbar.tsx', 1, [list]);
    const panel = node('Panel', 'Panel.tsx', 1);
    const steps = Array.from({ length: 9 }, (_, index) => node(`part${index}`, `part-${index}.ts`, 1));
    const app = node('App', 'App.tsx', 1, [search, toolbar, panel, ...steps]);
    const root = node(
      'main.tsx',
      'main.tsx',
      1,
      [node('App.tsx', 'App.tsx', 1), app],
      named('Page', 'Shows the page.'),
    );
    const map = { repo: 'app', language: 'typescript', entry: 'main.tsx', root, features: collectTestFeatures(root) };
    return { map, nodes: { root, app, search, helper, list, toolbar, panel, steps } };
  }

  async function requestRestSplit() {
    const { map, nodes } = pageWithSubFeatures();
    const languageModel = new SubFeatureLanguageModel();
    languageModel.choose = () => [nodes.panel.id, nodes.steps[0]?.id as string];
    const results = await nameFeatures(map, { languageModel, readFile: readCode });
    return { map, nodes, results, request: languageModel.requests[0] as LanguageModelRequest<unknown> };
  }

  it('asks for new sub-features only in the rest: not in a sub-feature, and not above one', async () => {
    const { nodes, request } = await requestRestSplit();
    // Not `App` and `Toolbar`: they are above the sub-features `Search` and `List`.
    expect(listChoosableIds(request)).toEqual([nodes.panel.id, ...nodes.steps.map((step) => step.id)]);
    expect(request.prompt).toContain(
      'The feature: Page. It has these smaller features: Search, List. 12 functions of the feature are not in them. A person cannot read these functions as one part.',
    );
    expect(request.prompt).toContain('Choose 2 to 8 new sub-features of this feature.');
    expect(request.prompt).toContain(`- [${nodes.search.id}] Search (function, Search.tsx:1) — name: Search`);
  });

  it('shows the rest of the code but not the code of the sub-features: a large sub-feature does not fill the limit of the lines (qa of S34)', async () => {
    const { map, nodes } = pageWithSubFeatures();
    // The helper of the sub-feature `Search` calls 450 functions: more lines than the limit of the outline.
    nodes.helper.children = Array.from({ length: 450 }, (_, index) =>
      node(`match${index}`, 'find-matches.ts', index + 10),
    );
    const features = collectTestFeatures(nodes.root);
    const languageModel = new SubFeatureLanguageModel();
    languageModel.choose = () => [nodes.panel.id, nodes.steps[0]?.id as string];
    await nameFeatures({ ...map, features }, { languageModel, readFile: readCode });
    const prompt = languageModel.requests[0]?.prompt ?? '';
    for (const rest of [nodes.panel, ...nodes.steps]) expect(prompt).toContain(`- [${rest.id}] ${rest.name} (`);
    expect(prompt).toContain(`- [${nodes.search.id}] Search (function, Search.tsx:1) — name: Search`);
    expect(prompt).toContain(`- [${nodes.list.id}] List (function, List.tsx:1) — name: List`);
    expect(prompt).not.toContain('- findMatches (');
    expect(prompt).not.toContain('more nodes are not shown');
  });

  it('writes the new sub-features next to the sub-features that the feature had at the read', async () => {
    const { map, nodes, results } = await requestRestSplit();
    const entries = [PAGE_ENTRY, SEARCH_ENTRY, LIST_ENTRY];
    const updated = addTextsToNamedFeatures(map.root, entries, results[0]?.texts ?? []);
    expect(updated.slice(3).map((entry) => entry.file)).toEqual(['Panel.tsx', 'part-0.ts']);
    const features = collectFeatures(map.root, findFeatures(map.root, updated));
    const pageId = nodes.root.id;
    expect(features.filter((feature) => feature.parent === pageId).map((feature) => feature.name)).toEqual([
      'Search',
      'List',
      `Use ${nodes.panel.id}`,
      `Use ${nodes.steps[0]?.id}`,
    ]);
  });

  it('adds no sub-feature when an entry below the feature is new: another namer split the rest', async () => {
    const { map, results } = await requestRestSplit();
    const otherSplit = [
      PAGE_ENTRY,
      SEARCH_ENTRY,
      LIST_ENTRY,
      { name: 'Do part 5', description: 'Does part 5.', file: 'part-5.ts', function: 'part5' },
    ];
    expect(addTextsToNamedFeatures(map.root, otherSplit, results[0]?.texts ?? [])).toEqual(otherSplit);
  });
});

describe('the name command', () => {
  const SAMPLE_APP = fileURLToPath(new URL('./fixtures/sample-app', import.meta.url));
  const folders: string[] = [];
  const silentOutput = { info: () => undefined, error: () => undefined };
  const COUNTDOWN_ENTRY = { name: 'Count down', file: 'src/math.ts', function: 'countdown' };

  afterEach(() => {
    for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
  });

  /** A copy of `sample-app` with the entry of `countdown` without a description. */
  function copySampleApp(): string {
    const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-namer-')));
    folders.push(repo);
    cpSync(SAMPLE_APP, repo, { recursive: true });
    updateFeatureFile(repo, () => [COUNTDOWN_ENTRY]);
    return repo;
  }

  it('gives the anchors of the features that got a new text', async () => {
    const repo = copySampleApp();
    const target = findTarget(repo);
    const map = await buildMap(target, [COUNTDOWN_ENTRY]);
    const countdown = map.features.find((feature) => feature.name === 'Count down');
    const result = await runNamer(target, silentOutput, { languageModel: new FakeLanguageModel() });
    expect(result).toEqual({
      isComplete: true,
      describedFeatures: new Set([findFeatureAnchors(map).get(countdown?.id ?? '')]),
    });
    expect(readFeatureFile(repo)).toEqual([{ ...COUNTDOWN_ENTRY, description: expect.any(String) }]);
  });

  it('splits a large feature also when each feature has a current description, and gives the anchors of the sub-features (S32)', async () => {
    const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-namer-')));
    folders.push(repo);
    writeLargeFeatureRepo(repo);
    const target = findTarget(repo);
    const languageModel = new SubFeatureLanguageModel();
    const result = await runNamer(target, silentOutput, { languageModel });
    expect(result).toEqual({
      isComplete: true,
      describedFeatures: new Set(['src/alpha.ts\nalpha', 'src/bravo.ts\nbravo']),
    });
    const entries = readFeatureFile(repo);
    expect(entries).toEqual([
      LARGE_FEATURE_ENTRY,
      { name: expect.any(String), description: expect.any(String), file: 'src/alpha.ts', function: 'alpha' },
      { name: expect.any(String), description: expect.any(String), file: 'src/bravo.ts', function: 'bravo' },
    ]);
    const map = await buildMap(target, entries);
    const largeFeature = map.features.find((feature) => feature.name === LARGE_FEATURE_ENTRY.name);
    expect(map.features.filter((feature) => feature.parent === largeFeature?.id)).toHaveLength(2);
    // The large feature has its sub-features now: the next run has nothing to do.
    expect(await runNamer(target, silentOutput, { languageModel })).toEqual({
      isComplete: true,
      describedFeatures: new Set(),
    });
    expect(languageModel.requests).toHaveLength(1);
  });

  it('splits the features in rounds as deep as the code allows, in one run (S34)', async () => {
    const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-namer-')));
    folders.push(repo);
    writeNestedFeatureRepo(repo);
    const target = findTarget(repo);
    const languageModel = new SubFeatureLanguageModel();
    // Round 1 splits `runApp` into `load` and `show`; round 2 splits `show` into `header` and `body`.
    const splits = [
      ['load', 'show'],
      ['header', 'body'],
    ];
    const nestedNodes = splits.flat();
    languageModel.choose = (choosableIds, prompt) => {
      const idByName = findOutlineIds(prompt);
      const ids = splits.map((names) => names.map((name) => idByName.get(name) ?? ''));
      return ids.find((pair) => pair.every((id) => choosableIds.includes(id))) ?? [];
    };
    const messages: string[] = [];
    const output = { info: () => undefined, error: (text: string) => messages.push(text) };
    const result = await runNamer(target, output, { languageModel });
    expect(result).toEqual({
      isComplete: true,
      describedFeatures: new Set(nestedNodes.map((name) => `src/${name}.ts\n${name}`)),
    });
    expect(languageModel.requests).toHaveLength(2);
    const repoName = repo.split('/').at(-1);
    expect(messages.filter((text) => text.includes('describes'))).toEqual([
      `antatlas-viz: describes 1 groups of features of ${repoName} with fake — about a minute`,
      `antatlas-viz: round 2: describes 1 groups of features of ${repoName} with fake — about a minute`,
    ]);
    const map = await buildMap(target, readFeatureFile(repo));
    const nameById = new Map(map.features.map((feature) => [feature.id, feature.name]));
    const nameOfNode = (name: string) => `Use ${findNodeIdByName(map.root, name)}`;
    expect(map.features.map((feature) => [feature.name, feature.parent && nameById.get(feature.parent)])).toEqual([
      [LARGE_FEATURE_ENTRY.name, undefined],
      [nameOfNode('load'), LARGE_FEATURE_ENTRY.name],
      [nameOfNode('show'), LARGE_FEATURE_ENTRY.name],
      [nameOfNode('header'), nameOfNode('show')],
      [nameOfNode('body'), nameOfNode('show')],
    ]);
    // Each feature is small now: the next run has nothing to do.
    expect(await runNamer(target, silentOutput, { languageModel })).toEqual({
      isComplete: true,
      describedFeatures: new Set(),
    });
    expect(languageModel.requests).toHaveLength(2);
  });

  it('does not describe a feature again in the next round when the model gave the old text again (qa of S34)', async () => {
    const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-namer-')));
    folders.push(repo);
    writeNestedFeatureRepo(repo);
    const target = findTarget(repo);
    // The stored map has the mark of an old description on `runApp`.
    const builtMap = await buildMap(target, readFeatureFile(repo));
    const features = builtMap.features.map((feature) =>
      feature.name === LARGE_FEATURE_ENTRY.name ? { ...feature, isStale: true } : feature,
    );
    writeMapFile(repo, { ...builtMap, features, branch: 'main', commit: 'a'.repeat(40) });
    // The model splits as in the test above, and gives the old text to each request of a description.
    const splitModel = new SubFeatureLanguageModel();
    splitModel.choose = (choosableIds, prompt) => {
      const idByName = findOutlineIds(prompt);
      const pairs = [
        ['load', 'show'],
        ['header', 'body'],
      ].map((names) => names.map((name) => idByName.get(name) ?? ''));
      return pairs.find((pair) => pair.every((id) => choosableIds.includes(id))) ?? [];
    };
    const describeRequests: LanguageModelRequest<unknown>[] = [];
    const languageModel: LanguageModel = {
      modelName: 'fake',
      async ask<T>(request: LanguageModelRequest<T>): Promise<T> {
        if ('subFeatures' in (request.schema as unknown as z.ZodObject).shape) return splitModel.ask(request);
        describeRequests.push(request as LanguageModelRequest<unknown>);
        const fields = Object.entries(listRequestedFields(request as LanguageModelRequest<unknown>));
        const answer = fields.map(([id, names]) => [
          id,
          Object.fromEntries(names.map((name) => [name, LARGE_FEATURE_ENTRY.description])),
        ]);
        return request.schema.parse(Object.fromEntries(answer));
      },
    };
    const result = await runNamer(target, silentOutput, { languageModel });
    expect(result.isComplete).toBe(true);
    expect(result.describedFeatures).toContain(`src/app.ts\nrunApp`);
    expect(describeRequests).toHaveLength(1);
    expect(splitModel.requests).toHaveLength(2);
  });

  it('asks a group that fails again, at most 3 times in one run, and tells that the work is not complete (S36)', async () => {
    const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-namer-')));
    folders.push(repo);
    writeLargeFeatureRepo(repo);
    // The model chooses no sub-feature: the schema refuses the answer, and the request fails.
    const languageModel = new SubFeatureLanguageModel();
    languageModel.choose = () => [];
    const messages: string[] = [];
    const output = { info: () => undefined, error: (text: string) => messages.push(text) };
    const result = await runNamer(findTarget(repo), output, { languageModel });
    expect(result).toEqual({ isComplete: false, describedFeatures: new Set() });
    expect(languageModel.requests).toHaveLength(3);
    expect(messages.at(-1)).toBe(
      'antatlas-viz: 1 groups still need texts or sub-features, but each of them got 3 requests. Run the command again.',
    );
    // The third failure has no attempt left: no message tells about one more round (qa of S36).
    expect(messages.filter((text) => text.includes('the next round asks'))).toHaveLength(2);
    expect(readFeatureFile(repo)).toEqual([LARGE_FEATURE_ENTRY]);
  });

  it('asks a failed split again in the next round: a short failure of the model does not stop the split (S36)', async () => {
    const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-namer-')));
    folders.push(repo);
    writeLargeFeatureRepo(repo);
    // The first answer has no sub-feature: the schema refuses it. The second answer is good.
    const languageModel = new SubFeatureLanguageModel();
    let answerCount = 0;
    languageModel.choose = (choosableIds) => (++answerCount === 1 ? [] : choosableIds.slice(0, 2));
    const messages: string[] = [];
    const output = { info: () => undefined, error: (text: string) => messages.push(text) };
    const result = await runNamer(findTarget(repo), output, { languageModel });
    expect(result).toEqual({
      isComplete: true,
      describedFeatures: new Set(['src/alpha.ts\nalpha', 'src/bravo.ts\nbravo']),
    });
    expect(languageModel.requests).toHaveLength(2);
    expect(readFeatureFile(repo)).toHaveLength(3);
    expect(messages).toContain('antatlas-viz: 1 groups got no texts.');
    expect(messages).toContain(
      'antatlas-viz: the next round asks 1 of them again: at most 3 requests of a group in one run.',
    );
  });

  it('writes no text when the code changed while the model worked', async () => {
    const repo = copySampleApp();
    const result = await runNamer(findTarget(repo), silentOutput, {
      languageModel: new FakeLanguageModel(),
      isCodeUnchanged: () => false,
    });
    expect(result).toEqual({ isComplete: false, describedFeatures: new Set() });
    expect(readFeatureFile(repo)).toEqual([COUNTDOWN_ENTRY]);
  });
});
