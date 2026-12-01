import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readFeatureFile } from '../src/analysed-repo/feature-file.ts';
import { buildMap, findTarget } from '../src/build-code-map/index.ts';
import { CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import { renderTree } from './support/render-tree.ts';

const SAMPLE_APP = fileURLToPath(new URL('./fixtures/sample-app', import.meta.url));
const TS_CASES = fileURLToPath(new URL('./fixtures/ts-cases', import.meta.url));
const REACT_APP = fileURLToPath(new URL('./fixtures/react-app', import.meta.url));
const THIS_REPO = fileURLToPath(new URL('..', import.meta.url));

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

describe('the TypeScript engine on this repo', () => {
  it('starts at bin/antatlas-viz.ts and finds the server below it', async () => {
    const map = await buildMap(findTarget(THIS_REPO), readFeatureFile(THIS_REPO));
    expect(map.entry).toBe('bin/antatlas-viz.ts');
    const names = renderTree(map.root).map((line) => line.trim().split(' ')[0]);
    expect(names).toEqual(expect.arrayContaining(['startServer', 'createRoutes', 'hostGuard', 'buildMap']));
  });

  it('starts at the page entry and follows its components', async () => {
    const pageEntry = 'src/show-code-map/web-page/main.tsx';
    const map = await buildMap(findTarget(THIS_REPO, pageEntry), readFeatureFile(THIS_REPO));
    const lines = renderTree(map.root);
    const app = lines.find((line) => line.startsWith('  App function'));
    expect(app).toBeDefined();
    const childNames = lines.filter((line) => /^ {4}\S/.test(line)).map((line) => line.trim().split(' ')[0]);
    expect(childNames).toEqual(expect.arrayContaining(['FeatureSearch', 'MapUpdateBar', 'MapView', 'FeaturePanel']));
  });
});
