import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildMap, findTarget } from '../src/build-code-map/index.ts';
import type { CodeMap } from '../src/code-map-contract/code-map-schema.ts';
import {
  COLUMN_WIDTH,
  findPipeWidth,
  formatStationName,
  layoutConnectionMap,
  ROW_HEIGHT,
} from '../src/show-code-map/web-page/map-view/layout-connection-map.ts';
import {
  listModuleConnections,
  listOpenedModuleConnections,
} from '../src/show-code-map/web-page/map-view/list-module-connections.ts';

// The fixture `module-connections`: `bin/shop.ts` calls `src/orders` and `src/billing`, these two modules call each
// other, and no code calls `src/legacy`.
async function buildShopMap(): Promise<CodeMap> {
  return buildMap(findTarget(fileURLToPath(new URL('./fixtures/module-connections', import.meta.url))), []);
}

describe('the layout of «Code connections»', () => {
  it('puts each module in the column of its depth from the module of the entry file, in the order of the paths', async () => {
    const { stations } = layoutConnectionMap(listModuleConnections(await buildShopMap()), ['bin']);
    expect(stations.map(({ part, column, row, x, y }) => ({ path: part.path, column, row, x, y }))).toEqual([
      { path: 'bin', column: 0, row: 0, x: 0, y: 0 },
      { path: 'src/billing', column: 1, row: 0, x: COLUMN_WIDTH, y: 0 },
      // No path of the calls from `bin` reaches `src/legacy`: it is in the last column.
      { path: 'src/legacy', column: 2, row: 0, x: 2 * COLUMN_WIDTH, y: 0 },
      { path: 'src/orders', column: 1, row: 1, x: COLUMN_WIDTH, y: ROW_HEIGHT },
    ]);
    expect(stations.map(({ line }) => line)).toEqual([1, 2, 3, 4]);
  });

  it('counts the calls in and out of each station', async () => {
    const { stations } = layoutConnectionMap(listModuleConnections(await buildShopMap()), ['bin']);
    const calls = Object.fromEntries(stations.map(({ part, callsIn, callsOut }) => [part.path, [callsIn, callsOut]]));
    expect(calls).toEqual({
      bin: [0, 2],
      'src/billing': [3, 2],
      'src/legacy': [0, 2],
      'src/orders': [4, 1],
    });
  });

  it('marks the pipes of the cycle as dashed arcs, and an arc from the unreached module is not a cycle', async () => {
    const { pipes } = layoutConnectionMap(listModuleConnections(await buildShopMap()), ['bin']);
    const kinds = Object.fromEntries(
      pipes.map(({ id, isBack, isCycle, callCount }) => [id, { isBack, isCycle, callCount }]),
    );
    expect(kinds).toEqual({
      'bin → src/billing': { isBack: false, isCycle: false, callCount: 1 },
      'bin → src/orders': { isBack: false, isCycle: false, callCount: 1 },
      'src/billing → src/orders': { isBack: true, isCycle: true, callCount: 2 },
      'src/legacy → src/billing': { isBack: true, isCycle: false, callCount: 1 },
      'src/legacy → src/orders': { isBack: true, isCycle: false, callCount: 1 },
      'src/orders → src/billing': { isBack: true, isCycle: true, callCount: 1 },
    });
    const forward = pipes.find(({ id }) => id === 'bin → src/billing');
    expect(forward?.path).toBe(`M0 0 C${COLUMN_WIDTH / 2} 0 ${COLUMN_WIDTH / 2} 0 ${COLUMN_WIDTH} 0`);
    expect(forward?.labelPoint).toEqual([COLUMN_WIDTH / 2, 0]);
  });

  it('starts at the stations that no station calls when the start module is not on the map', async () => {
    const { stations } = layoutConnectionMap(listModuleConnections(await buildShopMap()), ['lib']);
    const columns = Object.fromEntries(stations.map(({ part, column }) => [part.path, column]));
    expect(columns).toEqual({ bin: 0, 'src/legacy': 0, 'src/billing': 1, 'src/orders': 1 });
  });

  it('makes a pipe wider for more calls, up to a limit', () => {
    expect(findPipeWidth(1)).toBe(4.5);
    expect(findPipeWidth(3)).toBe(6);
    expect(findPipeWidth(2)).toBeLessThan(findPipeWidth(3));
    expect(findPipeWidth(10_000)).toBe(12);
  });
});

describe('the files of an opened module', () => {
  it('gives the files, and the modules around them as grey stations', async () => {
    const { parts, connections } = listOpenedModuleConnections(await buildShopMap(), 'src/billing');
    expect(parts.map(({ path, isOutside }) => ({ path, isOutside }))).toEqual([
      { path: 'bin', isOutside: true },
      { path: 'src/billing/charge-card.ts', isOutside: undefined },
      { path: 'src/billing/format-price.ts', isOutside: undefined },
      { path: 'src/billing/refund-order.ts', isOutside: undefined },
      { path: 'src/legacy', isOutside: true },
      { path: 'src/orders', isOutside: true },
    ]);
    const pairs = connections.map(({ from, to, callCount }) => `${from} → ${to} · ${callCount}`);
    expect(pairs).toContain('src/billing/charge-card.ts → src/billing/format-price.ts · 1');
    expect(pairs).toContain('src/billing/refund-order.ts → src/orders · 1');
    // A call between two other modules is not on the map of the files.
    expect(pairs.some((pair) => pair.startsWith('bin → src/orders'))).toBe(false);
  });

  it('names a file without the folder of the opened module', () => {
    expect(formatStationName('src/billing/charge-card.ts', 'src/billing')).toBe('charge-card.ts');
    expect(formatStationName('src/orders', 'src/billing')).toBe('src/orders');
    expect(formatStationName('src/orders', undefined)).toBe('src/orders');
    expect(formatStationName('index.js', '.')).toBe('index.js');
  });
});
