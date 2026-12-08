import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { readFeatureFile } from '../src/analysed-repo/feature-file.ts';
import { buildMap, findMissingFunctions, findTarget } from '../src/build-code-map/index.ts';
import { CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import { renderTree } from './support/render-tree.ts';

const SAMPLE_APP = fileURLToPath(new URL('./fixtures/sample-app', import.meta.url));
const TS_CASES = fileURLToPath(new URL('./fixtures/ts-cases', import.meta.url));
const REACT_APP = fileURLToPath(new URL('./fixtures/react-app', import.meta.url));
const SERVER_AND_PAGE_FIXTURE = fileURLToPath(new URL('./fixtures/server-and-page', import.meta.url));
const THIS_REPO = fileURLToPath(new URL('..', import.meta.url));

/**
 * A copy of `tests/fixtures/server-and-page` with its page `web/index.html`. The fixture has no
 * `index.html`: else the map of this repo gets the page of the fixture as one more entry file. The
 * copy uses the `node_modules` of this repo, as the fixture does.
 */
const SERVER_AND_PAGE = mkdtempSync(join(tmpdir(), 'antatlas-server-and-page-'));
cpSync(SERVER_AND_PAGE_FIXTURE, SERVER_AND_PAGE, { recursive: true });
symlinkSync(join(THIS_REPO, 'node_modules'), join(SERVER_AND_PAGE, 'node_modules'));
writeFileSync(
  join(SERVER_AND_PAGE, 'web/index.html'),
  '<!doctype html>\n<html lang="en">\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/main.tsx"></script>\n  </body>\n</html>\n',
);
afterAll(() => rmSync(SERVER_AND_PAGE, { recursive: true, force: true }));

// These tests start the TypeScript 7 checker, a separate process.
describe('the TypeScript engine on tests/fixtures/sample-app', () => {
  it('builds the call tree from the entry file down to the deepest function, and marks a call through an interface', async () => {
    const map = await buildMap(findTarget(SAMPLE_APP), readFeatureFile(SAMPLE_APP));
    expect(map).toMatchObject({ repo: 'sample-app', language: 'typescript', entry: 'src/index.ts' });
    expect(renderTree(map.root)).toEqual([
      'src/index.ts file src/index.ts:1',
      '  main function src/index.ts:6',
      '    loadConfig function src/config.ts:5',
      '      readName function src/config.ts:9',
      '    Store.constructor method src/store.ts:12',
      '      createSink function src/store.ts:28',
      '        log function src/log.ts:3',
      // The object of `createSink` runs `write` through `Sink`: no call names it (S40a).
      '        write method src/store.ts:29',
      '          log function src/log.ts:3 (repeat → log)',
      '    Store.save method src/store.ts:17',
      // `Sink` is an interface: the call has no code in the repo.
      '      Sink.write method src/store.ts:4 (abstract)',
      '      log function src/log.ts:3 (repeat → log)',
      '    double function src/math.ts:5',
      '    countdown function src/math.ts:1',
      '      countdown function src/math.ts:1 (recursion → countdown)',
      '    report function src/log.ts:7',
      '      log function src/log.ts:3 (repeat → log)',
      '    Store.size method src/store.ts:23',
    ]);
  });

  it('gives a map that passes the schema', async () => {
    const map = await buildMap(findTarget(SAMPLE_APP), readFeatureFile(SAMPLE_APP));
    expect(CodeMapSchema.safeParse(map).success).toBe(true);
  });
});

describe('the TypeScript engine on tests/fixtures/ts-cases', () => {
  it('follows static class code, inherited constructors and string keys, and skips imports of types only', async () => {
    const map = await buildMap(findTarget(TS_CASES), readFeatureFile(TS_CASES));
    expect(renderTree(map.root)).toEqual([
      'src/index.ts file src/index.ts:1',
      // `import { type Settings }` does not load settings.ts, so its top-level `audit` call is not here.
      // The load of users.ts runs the static field and the static block of `User`.
      '  src/users.ts file src/users.ts:1',
      '    countUsers function src/users.ts:19',
      '    audit function src/audit.ts:1',
      // `new Admin()` runs the constructor that `Admin` gets from `User`.
      '  User.constructor method src/users.ts:12',
      '    normalize function src/users.ts:23',
      // `registry['register'](…)`.
      '  Registry.register method src/registry.ts:2',
    ]);
  });

  it('adds the functions that the code names without a call, after the calls (S40a)', async () => {
    const map = await buildMap(findTarget(TS_CASES, 'src/named-functions.ts'), []);
    expect(renderTree(map.root)).toEqual([
      'src/named-functions.ts file src/named-functions.ts:1',
      // The calls come first. The call in `ownArrow` is in the code of the file: it stays there.
      '  inOwnArrow function src/named-function-cases.ts:4',
      '  chooseCase function src/named-functions.ts:33',
      '    inReturn function src/named-function-cases.ts:11',
      '  runCase function src/named-function-cases.ts:25',
      '    Case.run method src/named-function-cases.ts:22 (abstract)',
      // The load of a file without calls: a field of a class and a decorator name its functions.
      '  src/named-function-cases.ts file src/named-function-cases.ts:1',
      '    inField function src/named-function-cases.ts:13',
      '    decorate function src/named-function-cases.ts:47',
      '      inDecorator function src/named-function-cases.ts:14',
      // A table, a value of an object, `{ asShorthand }`, then the functions in the object itself.
      '  inTable function src/named-function-cases.ts:1',
      '  inObject function src/named-function-cases.ts:2',
      '  asShorthand function src/named-function-cases.ts:3',
      '  ownArrow method src/named-functions.ts:20',
      '    inOwnArrow function src/named-function-cases.ts:4 (repeat → inOwnArrow)',
      '  ownMethod method src/named-functions.ts:21',
      '    inOwnMethod function src/named-function-cases.ts:5',
      '  ownAccessor method src/named-functions.ts:24',
      '    inOwnAccessor function src/named-function-cases.ts:6',
      '  inCondition function src/named-function-cases.ts:7',
      '  inOtherCondition function src/named-function-cases.ts:8',
      '  inList function src/named-function-cases.ts:9',
      // `new InterfaceCase()`: the methods, the accessor and the field that the object can run.
      '  InterfaceCase.run method src/named-function-cases.ts:30',
      '    inInterfaceCase function src/named-function-cases.ts:15',
      '  InterfaceCase.size method src/named-function-cases.ts:34',
      '  InterfaceCase.#secret method src/named-function-cases.ts:38',
      '  InterfaceCase.onEnd method src/named-function-cases.ts:40',
      '    InterfaceCase.#secret method src/named-function-cases.ts:38 (repeat → InterfaceCase.#secret)',
      // The tag of a template, and a class that the code only names. A name in a type
      // (`TypeOnlyCase`), an export (`inExport`) and a declaration (`declaredOnly`) is not here.
      '  mark function src/named-function-cases.ts:17',
      '  DecoratedCase.list method src/named-function-cases.ts:53',
    ]);
    expect(CodeMapSchema.safeParse(map).success).toBe(true);
  });
});

describe('the TypeScript engine on tests/fixtures/react-app', () => {
  it('follows the components of JSX tags and the functions in JSX attributes', async () => {
    const map = await buildMap(findTarget(REACT_APP), readFeatureFile(REACT_APP));
    expect(map.entry).toBe('src/main.tsx');
    expect(renderTree(map.root)).toEqual([
      // `<StrictMode>` is a component of `react`, and `<div>`, `<span>`, `<h1>` are HTML tags: they
      // are not in the tree.
      'src/main.tsx file src/main.tsx:1',
      '  App function src/App.tsx:6',
      '    Header function src/Header.tsx:3',
      '      formatTitle function src/format.ts:1',
      // `<TaskList onTaskSave={saveTask} />` gives `saveTask` to the component, as an argument of a call.
      '    TaskList function src/TaskList.tsx:1',
      '    saveTask function src/tasks.ts:3',
      '      formatTitle function src/format.ts:1 (repeat → formatTitle)',
      // `<Footer>…</Footer>`: a tag with children, of a component in an arrow function.
      '    Footer function src/Footer.tsx:3',
    ]);
  });
});

describe('the TypeScript engine on tests/fixtures/server-and-page (S28b)', () => {
  it('builds one tree from the CLI and from the page of web/index.html: the root is the repo', async () => {
    const map = await buildMap(findTarget(SERVER_AND_PAGE), []);
    expect(map.entry).toBe('bin/cli.ts');
    expect(map.entries).toEqual(['bin/cli.ts', 'web/main.tsx']);
    expect(renderTree(map.root)).toEqual([
      `${basename(SERVER_AND_PAGE)} repo .:1`,
      '  bin/cli.ts file bin/cli.ts:1',
      '    buildCommand function src/commands/build-command.ts:3',
      '      readMap function shared/map-contract.ts:6',
      '        checkMap function shared/map-contract.ts:10',
      '    nameCommand function src/commands/name-command.ts:1',
      '      askModel function src/commands/name-command.ts:5',
      '    serveCommand function src/commands/serve-command.ts:3',
      '      readMap function shared/map-contract.ts:6 (repeat → readMap)',
      // The page is in no tsconfig: the checker reads it in a project of its own. The contract that
      // the server and the page share expands one time.
      '  web/main.tsx file web/main.tsx:1',
      '    App function web/App.tsx:8',
      '      readMap function shared/map-contract.ts:6 (repeat → readMap)',
      '      findOpenedNodes function web/find-opened-nodes.ts:3',
      '      findEditedFeatures function web/find-edited-features.ts:3',
      '      findMapDifference function web/find-map-difference.ts:3',
      '      FeaturePanel function web/FeaturePanel.tsx:1',
    ]);
    expect(CodeMapSchema.safeParse(map).success).toBe(true);
  });

  it('keeps the features of the CLI, and makes the page one feature with all of its modules', async () => {
    const map = await buildMap(findTarget(SERVER_AND_PAGE), []);
    expect(map.features.map(({ name, parent, modules }) => ({ name, parent, modules }))).toEqual([
      { name: 'build', parent: undefined, modules: ['shared/map-contract.ts', 'src/commands/build-command.ts'] },
      { name: 'name', parent: undefined, modules: ['src/commands/name-command.ts'] },
      { name: 'serve', parent: undefined, modules: ['shared/map-contract.ts', 'src/commands/serve-command.ts'] },
      {
        name: 'web/main.tsx',
        parent: undefined,
        modules: [
          'shared/map-contract.ts',
          'web/App.tsx',
          'web/FeaturePanel.tsx',
          'web/find-edited-features.ts',
          'web/find-map-difference.ts',
          'web/find-opened-nodes.ts',
          'web/main.tsx',
        ],
      },
    ]);
  });

  it('gives the modules of the expanding branch to a page that the CLI loads too (qa of S28b)', async () => {
    const repo = mkdtempSync(join(tmpdir(), 'antatlas-loaded-page-'));
    try {
      mkdirSync(join(repo, 'web'));
      writeFileSync(join(repo, 'package.json'), '{ "bin": "cli.ts" }');
      writeFileSync(join(repo, 'cli.ts'), "import './web/main.ts';\n");
      writeFileSync(join(repo, 'web/index.html'), '<script type="module" src="./main.ts"></script>');
      writeFileSync(join(repo, 'web/main.ts'), "import { render } from './render.ts';\n\nrender();\n");
      writeFileSync(join(repo, 'web/render.ts'), 'export function render(): void {\n  console.log(1);\n}\n');
      const map = await buildMap(findTarget(repo), []);
      expect(renderTree(map.root).slice(1)).toEqual([
        '  cli.ts file cli.ts:1',
        '    web/main.ts file web/main.ts:1',
        '      render function web/render.ts:1',
        '  web/main.ts file web/main.ts:1 (repeat → web/main.ts)',
      ]);
      expect(map.features).toEqual([
        expect.objectContaining({ name: 'web/main.ts', modules: ['web/main.ts', 'web/render.ts'] }),
      ]);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });

  it('builds the map of one entry file as before S28b when the user gives the entry file', async () => {
    const map = await buildMap(findTarget(SERVER_AND_PAGE, 'bin/cli.ts'), []);
    expect(map).not.toHaveProperty('entries');
    expect(map.root.kind).toBe('file');
    expect(map.root.name).toBe('bin/cli.ts');
  });
});

describe('the functions that no code reaches (S40b)', () => {
  const makeRepo = (files: Record<string, string>): string => {
    const repo = mkdtempSync(join(tmpdir(), 'antatlas-unreached-'));
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(join(repo, file, '..'), { recursive: true });
      writeFileSync(join(repo, file), text);
    }
    return repo;
  };

  it('gives each function with a name that the tree does not have, also of JavaScript, by file', async () => {
    const repo = makeRepo({
      'package.json': '{ "type": "module", "bin": "cli.ts" }',
      'cli.ts': "import { run } from './run.ts';\n\nrun();\n",
      'run.ts': 'export function run(): void {}\nexport function dead(): void {\n  run();\n}\n',
      'migrations/add.js':
        'module.exports = {\n  up: async () => {},\n  async down() {},\n  get name() {\n    return 1;\n  },\n};\n',
      'scripts/run.ts': [
        "import { run } from '../run.ts';",
        '',
        "test('runs', () => {",
        '  const helper = (): void => run();',
        '  let late: () => void = helper;',
        '  late = () => {};',
        '  late();',
        '});',
        '',
        'export class Fake {',
        '  onEnd = (): void => {};',
        '  stop(): void {}',
        '}',
        '',
        'abstract class Base {',
        '  abstract start(): void;',
        '}',
      ].join('\n'),
      // Not the source code of the repo.
      'types.d.ts': 'declare function typed(): void;\n',
      'node_modules/library/index.js': 'export function library() {}\n',
      'dist/built.js': 'export function built() {}\n',
      '.cache/cached.js': 'export function cached() {}\n',
    });
    try {
      const target = findTarget(repo);
      const map = await buildMap(target, []);
      expect(renderTree(map.root)).toEqual(['cli.ts file cli.ts:1', '  run function run.ts:1']);
      const nodes = map.unreached?.map(({ file, nodes }) => [file, nodes.map((node) => `${node.name}:${node.line}`)]);
      expect(nodes).toEqual([
        ['migrations/add.js', ['up:2', 'down:3', 'name:4']],
        ['run.ts', ['dead:2']],
        ['scripts/run.ts', ['helper:4', 'late:6', 'Fake.onEnd:11', 'Fake.stop:12']],
      ]);
      // An unreached function shows the code of the tree that it runs.
      expect(map.unreached?.[1]?.nodes[0]?.children).toEqual([
        expect.objectContaining({ name: 'run', mark: 'repeat', ref: map.root.children[0]?.id }),
      ]);
      expect(CodeMapSchema.safeParse(map).success).toBe(true);
      expect(await findMissingFunctions(target, map)).toEqual({ functionCount: 9, missing: [] });
      expect(await findMissingFunctions(target, { root: map.root })).toMatchObject({
        functionCount: 9,
        missing: expect.arrayContaining([expect.objectContaining({ name: 'dead', file: 'run.ts', line: 2 })]),
      });
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });

  it('has no code of the tests, also when the code of the product calls it (S41)', async () => {
    const testCode = 'export function check(): void {}\n';
    const repo = makeRepo({
      'package.json': '{ "type": "module", "bin": "cli.ts" }',
      'cli.ts': "import { check } from './test/check.ts';\nimport { run } from './run.ts';\n\ncheck();\nrun();\n",
      'run.ts': 'export function run(): void {}\nexport function dead(): void {}\n',
      'test/check.ts': testCode,
      'tests/fixtures/app/main.ts': testCode,
      'src/__tests__/login.ts': testCode,
      'src/login.test.ts': testCode,
      'src/Login.spec.jsx': testCode,
    });
    try {
      const target = findTarget(repo);
      const map = await buildMap(target, []);
      expect(renderTree(map.root)).toEqual(['cli.ts file cli.ts:1', '  run function run.ts:1']);
      expect(map.unreached?.map(({ file }) => file)).toEqual(['run.ts']);
      expect(await findMissingFunctions(target, map)).toEqual({ functionCount: 2, missing: [] });
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });

  it('keeps an entry file that is a file of the tests on the map, with its calls (S41)', async () => {
    const repo = makeRepo({
      'tests/run.test.ts': "import { help } from './help.ts';\n\nfunction run(): void {}\n\nrun();\nhelp();\n",
      'tests/help.ts': 'export function help(): void {}\n',
    });
    try {
      const map = await buildMap(findTarget(repo, 'tests/run.test.ts'), []);
      expect(renderTree(map.root)).toEqual([
        'tests/run.test.ts file tests/run.test.ts:1',
        '  run function tests/run.test.ts:3',
        '  help function tests/help.ts:1',
      ]);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });

  it('gives the test files with the functions that they call, also through a helper (S42a)', async () => {
    const repo = makeRepo({
      'package.json': '{ "type": "module", "bin": "cli.ts" }',
      'cli.ts': "import { run } from './run.ts';\n\nrun();\n",
      'run.ts': [
        'export interface Store {\n  save(): void;\n}',
        'export function run(): void {\n  step();\n}',
        'export function step(): void {}',
        'export function dead(): void {}',
        'export function untested(): void {}',
      ].join('\n'),
      'tests/support/start.ts': [
        "import { mkdtempSync } from 'node:fs';",
        "import { run } from '../../run.ts';",
        'export const start = (): void => run();',
        "export const makeFolder = (): string => mkdtempSync('/tmp/a');",
      ].join('\n'),
      'tests/run.test.ts': [
        "import { run, type Store } from '../run.ts';",
        "import { start } from './support/start.ts';",
        "describe('run', () => {",
        "  it('runs', () => {",
        '    const save = (store: Store): void => store.save();',
        '    save({ save: () => run() });',
        '    start();',
        '  });',
        '});',
      ].join('\n'),
      // A file of the tests without the name of a test: its code tells it.
      'test/dead.ts': "import { dead } from '../run.ts';\n\ntest.each([1])('is dead', () => dead());\n",
      'e2e/open.ts': "test('opens', async () => {});\n",
      'src/page.spec.ts': "import { chromium } from 'playwright';\n\nchromium;\n",
      'tests/empty.test.ts': '',
    });
    try {
      const target = findTarget(repo);
      const map = await buildMap(target, []);
      const nameById = new Map<string, string>();
      const visit = (node: (typeof map)['root']): void => {
        if (!node.mark) nameById.set(node.id, node.name);
        node.children.forEach(visit);
      };
      visit(map.root);
      for (const { nodes } of map.unreached ?? []) nodes.forEach(visit);
      expect(map.tests?.map(({ file, type, nodes }) => [file, type, ...nodes.map((id) => nameById.get(id))])).toEqual([
        ['e2e/open.ts', 'e2e'],
        ['src/page.spec.ts', 'e2e'],
        ['test/dead.ts', 'unit', 'dead'],
        ['tests/empty.test.ts', 'unit'],
        ['tests/run.test.ts', 'integration', 'run'],
      ]);
      expect(renderTree(map.root)).toEqual([
        'cli.ts file cli.ts:1',
        '  run function run.ts:4',
        '    step function run.ts:7',
      ]);
      expect(map.unreached?.map(({ file }) => file)).toEqual(['run.ts']);
      expect(CodeMapSchema.safeParse(map).success).toBe(true);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });

  it('gives a test only the functions that its assertions run, not the names in them (qa of S44)', async () => {
    const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];
    const repo = makeRepo({
      'package.json': '{ "type": "module", "bin": "cli.ts" }',
      'cli.ts': names.map((name) => `export function ${name}(): void {}`).join('\n'),
      'tests/cli.test.ts': [
        `import { ${names.join(', ')} } from '../cli.ts';`,
        "test('names', () => {",
        '  expect(a).toBeDefined();',
        '  expect.soft(b).not.toBeUndefined();',
        '  expect([]).toEqual(c);',
        '  expect(run).toHaveBeenCalledWith(expect.any(d));',
        '});',
        "test('runs', async () => {",
        '  expect(e).toThrow();',
        '  expect(f).not.toThrowError();',
        '  await expect(g).rejects.toThrow();',
        '  expect(h).to.throw();',
        '  await expect.poll(i).toBe(1);',
        '  expect(1).toSatisfy(j);',
        '  expect([].map(k)).toEqual([]);',
        '  expect(l()).toBeUndefined();',
        '});',
      ].join('\n'),
    });
    try {
      const map = await buildMap(findTarget(repo), []);
      const nameById = new Map(map.unreached?.flatMap(({ nodes }) => nodes.map(({ id, name }) => [id, name] as const)));
      expect(map.tests?.map(({ nodes }) => nodes.map((id) => nameById.get(id)))).toEqual([
        ['e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'],
      ]);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });

  it('finds a function in parentheses or with a type (qa of S40b)', async () => {
    const repo = makeRepo({
      'package.json': '{ "type": "module", "bin": "cli.ts" }',
      'run.ts': 'export function run(): void {}\n',
      'cli.ts': [
        "import { run } from './run.ts';",
        'const wrapped = (() => run());',
        'const asserted = (() => run()) as () => void;',
        'const satisfied = (() => run()) satisfies () => void;',
        'const angled = <() => void>(() => run());',
        'const table = { inTable: (() => run()) };',
        'let late: () => void = wrapped;',
        'late = (() => run());',
        'wrapped(); asserted(); satisfied(); angled(); table.inTable(); late();',
        // Not a function value: the code runs at this point, in the code of the file.
        'const result = (() => run())();',
      ].join('\n'),
    });
    try {
      const target = findTarget(repo);
      const map = await buildMap(target, []);
      expect(renderTree(map.root)).toEqual([
        'cli.ts file cli.ts:1',
        // The calls in `inTable` and in `late` are in the code of the file too, as without parentheses.
        '  run function run.ts:1',
        '  wrapped function cli.ts:2',
        '    run function run.ts:1 (repeat → run)',
        '  asserted function cli.ts:3',
        '    run function run.ts:1 (repeat → run)',
        '  satisfied function cli.ts:4',
        '    run function run.ts:1 (repeat → run)',
        '  angled function cli.ts:5',
        '    run function run.ts:1 (repeat → run)',
        '  inTable method cli.ts:6',
        '    run function run.ts:1 (repeat → run)',
        '  late function cli.ts:8',
        '    run function run.ts:1 (repeat → run)',
      ]);
      expect(await findMissingFunctions(target, map)).toEqual({ functionCount: 7, missing: [] });
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });

  it('gives the functions of a class expression the name of its holder, below the code that names it (qa of S40b)', async () => {
    const repo = makeRepo({
      'package.json': '{ "type": "module", "bin": "cli.ts" }',
      'cli.ts': [
        "import { Job } from './job.ts';",
        "import { Worker } from './worker.ts';",
        'const job: Job = new Worker();',
        'job.run();',
        'const jobs = { Slow: class { wait(): void {} } };',
        'new jobs.Slow();',
        // Classes that no name leads to: the functions without a holder have no prefix.
        'export const Chosen = jobs.Slow || class { rest(): void {} };',
        'const hidden: Job = new (class { run(): void {} })();',
        'const inner: Job = new (class Inner { run(): void {} })();',
        'function mix() { return class { mixed(): void {} }; }',
        'mix();',
        'let Late: unknown;',
        'Late = class { wake(): void {} };',
        'Object.assign(hidden, { Table: class { list(): void {} } }, inner, Late);',
      ].join('\n'),
      'job.ts': 'export interface Job {\n  run(): void;\n}\n',
      'worker.ts': 'export const Worker = class {\n  run(): void {}\n  idle(): void {}\n};\n',
    });
    try {
      const target = findTarget(repo);
      const map = await buildMap(target, []);
      expect(renderTree(map.root)).toEqual([
        'cli.ts file cli.ts:1',
        '  Job.run method job.ts:2 (abstract)',
        '  mix function cli.ts:10',
        '    mixed method cli.ts:10',
        '  Worker.run method worker.ts:2',
        '  Worker.idle method worker.ts:3',
        '  Slow.wait method cli.ts:5',
        '  rest method cli.ts:7',
        '  run method cli.ts:8',
        '  Inner.run method cli.ts:9',
        '  Late.wake method cli.ts:13',
        '  Table.list method cli.ts:14',
      ]);
      expect(map).not.toHaveProperty('unreached');
      expect(await findMissingFunctions(target, map)).toEqual({ functionCount: 10, missing: [] });
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });

  it('has no field `unreached` when the tree has all of the functions', async () => {
    const repo = makeRepo({ 'package.json': '{ "bin": "cli.ts" }', 'cli.ts': 'function run(): void {}\n\nrun();\n' });
    try {
      expect(await buildMap(findTarget(repo), [])).not.toHaveProperty('unreached');
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });
});

// These tests build the map of the full repo: next to the other test files, one of them takes about 5 s.
describe('the TypeScript engine on this repo', { timeout: 15_000 }, () => {
  it('has all of the functions with a name of the code (S40b), without the tests (S41)', async () => {
    const target = findTarget(THIS_REPO);
    const map = await buildMap(target, []);
    const { functionCount, missing } = await findMissingFunctions(target, map);
    expect(missing).toEqual([]);
    expect(functionCount).toBeGreaterThan(500);
    expect(map.unreached?.filter(({ file }) => file.startsWith('tests/')) ?? []).toEqual([]);
    const testFiles = readdirSync(join(THIS_REPO, 'tests')).filter((file) => file.endsWith('.test.ts'));
    expect(map.tests?.map(({ file }) => file)).toEqual(testFiles.map((file) => `tests/${file}`).toSorted());
  });

  it('starts at bin/antatlas-viz.ts and at the page of index.html, and finds the server below the CLI', async () => {
    const map = await buildMap(findTarget(THIS_REPO), readFeatureFile(THIS_REPO));
    expect(map.entry).toBe('bin/antatlas-viz.ts');
    expect(map.entries).toEqual(['bin/antatlas-viz.ts', 'src/show-code-map/web-page/main.tsx']);
    const names = renderTree(map.root).map((line) => line.trim().split(' ')[0]);
    expect(names).toEqual(expect.arrayContaining(['startServer', 'createRoutes', 'hostGuard', 'buildMap']));
  });

  it('shows the functions that run only through a table, an interface or a library (S40a)', async () => {
    const map = await buildMap(findTarget(THIS_REPO), readFeatureFile(THIS_REPO));
    const names = renderTree(map.root).map((line) => line.trim().split(' ')[0]);
    // The adapter of a language is in the list of the languages, a reader of a log is in a table,
    // and React Flow draws the hub and the stations of «Feature tree» (the cards went away in S55).
    expect(names).toEqual(
      expect.arrayContaining([
        'openTypeScriptCallGraph',
        'TypeScriptCallGraph.findCallees',
        'readClaudeCodeSearches',
        'readCodexSearches',
        'ClaudeCodeLanguageModel.ask',
        'Hub',
        'Station',
      ]),
    );
  });

  it('starts at the page entry and follows its components', async () => {
    const pageEntry = 'src/show-code-map/web-page/main.tsx';
    const map = await buildMap(findTarget(THIS_REPO, pageEntry), readFeatureFile(THIS_REPO));
    const lines = renderTree(map.root);
    const app = lines.find((line) => line.startsWith('  App function'));
    expect(app).toBeDefined();
    const childNames = lines.filter((line) => /^ {4}\S/.test(line)).map((line) => line.trim().split(' ')[0]);
    expect(childNames).toEqual(
      expect.arrayContaining(['FeatureSearch', 'MapUpdateBar', 'MetroMapView', 'FeaturePanel']),
    );
  });
});
