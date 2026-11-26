import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildMap, findTarget } from '../src/engine/build-map.ts';
import { CodeMapSchema } from '../src/shared/map.ts';
import { renderTree } from './support/render-tree.ts';

const SAMPLE_APP = fileURLToPath(new URL('./fixtures/sample-app', import.meta.url));
const THIS_REPO = fileURLToPath(new URL('..', import.meta.url));

// These tests start the TypeScript 7 checker, a separate process.
describe('the TypeScript engine on tests/fixtures/sample-app', () => {
  it('builds the call tree from the entry file down to the deepest function', async () => {
    const map = await buildMap(findTarget(SAMPLE_APP));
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
      '      Sink.write method src/store.ts:4',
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
    const map = await buildMap(findTarget(SAMPLE_APP));
    expect(CodeMapSchema.safeParse(map).success).toBe(true);
  });
});

describe('the TypeScript engine on this repo', () => {
  it('starts at bin/antatlas-viz.ts and finds the server below it', async () => {
    const map = await buildMap(findTarget(THIS_REPO));
    expect(map.entry).toBe('bin/antatlas-viz.ts');
    const names = renderTree(map.root).map((line) => line.trim().split(' ')[0]);
    expect(names).toEqual(expect.arrayContaining(['startServer', 'createApp', 'hostGuard', 'buildMap']));
  });
});
