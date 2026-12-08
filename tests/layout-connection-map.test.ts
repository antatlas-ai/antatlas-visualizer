import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildMap, findTarget } from '../src/build-code-map/index.ts';
import type { CodeMap } from '../src/code-map-contract/code-map-schema.ts';
import {
  COLUMN_WIDTH,
  findPipeWidth,
  findQuietPipeWidth,
  findStationRoles,
  formatStationName,
  layoutConnectionMap,
  MAX_ROW_LENGTH,
  STATION_HEIGHT,
} from '../src/show-code-map/web-page/map-view/layout-connection-map.ts';
import {
  type CodeConnections,
  type CodePart,
  listModuleConnections,
  listOpenedModuleConnections,
} from '../src/show-code-map/web-page/map-view/list-module-connections.ts';

// The fixture `module-connections`: `bin/shop.ts` calls `src/orders` and `src/billing`, these two modules call each
// other, and no code calls `src/legacy`.
async function buildShopMap(): Promise<CodeMap> {
  return buildMap(findTarget(fileURLToPath(new URL('./fixtures/module-connections', import.meta.url))), []);
}

function makePart(path: string, isOutside?: true): CodePart {
  return { path, files: [`${path}/index.ts`], featureIds: [], ...(isOutside ? { isOutside } : {}) };
}

/** Modules from the pairs «from → to» with one call each. */
function connectModules(pairs: readonly string[], extraPaths: readonly string[] = []): CodeConnections {
  const connections = pairs.map((pair) => {
    const [from, to] = pair.split(' → ') as [string, string];
    return { from, to, callCount: 1 };
  });
  const paths = new Set([...connections.flatMap(({ from, to }) => [from, to]), ...extraPaths]);
  return { parts: [...paths].sort().map((path) => makePart(path)), connections };
}

// `bin` calls the features `src/a` and `src/b`. `src/only-one` has one caller other than the entry. `src/helper` has
// two callers, but it calls a feature. `src/repo-files` has two callers and calls only `src/contract`.
const LAYERED = connectModules([
  'bin → src/a',
  'bin → src/b',
  'bin → src/contract',
  'bin → src/only-one',
  'src/a → src/only-one',
  'src/a → src/helper',
  'src/b → src/helper',
  'src/helper → src/a',
  'src/a → src/repo-files',
  'src/b → src/repo-files',
  'src/a → src/contract',
  'src/b → src/contract',
  'src/repo-files → src/contract',
]);

describe('the roles of the stations', () => {
  it('puts the entry, the features and the shared code in their bands by the calls, not by the folder names', () => {
    const roles = findStationRoles(LAYERED, ['bin']);
    expect(Object.fromEntries(roles)).toEqual({
      bin: 'entry',
      'src/a': 'feature',
      'src/b': 'feature',
      'src/contract': 'shared',
      // Two callers, but it calls a feature: it is a feature.
      'src/helper': 'feature',
      // Only one module other than the entry calls it: it is a feature.
      'src/only-one': 'feature',
      'src/repo-files': 'shared',
    });
  });

  it('puts a start module that another module calls in «Features», not in «Entry»', () => {
    const roles = findStationRoles(connectModules(['bin → src/page', 'src/page → src/a']), ['bin', 'src/page']);
    expect(Object.fromEntries(roles)).toEqual({ bin: 'entry', 'src/a': 'feature', 'src/page': 'feature' });
  });

  it('keeps the roles of the outside modules of an opened module', () => {
    const connections: CodeConnections = {
      parts: [makePart('src/a/first.ts'), makePart('src/a/second.ts'), makePart('src/contract', true)],
      connections: [
        { from: 'src/a/first.ts', to: 'src/a/second.ts', callCount: 1 },
        { from: 'src/a/first.ts', to: 'src/contract', callCount: 1 },
      ],
    };
    const roles = findStationRoles(connections, ['bin'], new Map([['src/contract', 'shared']]));
    expect(Object.fromEntries(roles)).toEqual({
      'src/a/first.ts': 'feature',
      'src/a/second.ts': 'feature',
      'src/contract': 'shared',
    });
  });
});

describe('the layout of «Code connections»', () => {
  it('puts the bands from the top to the bottom: «Entry», «Features», «Shared code»', () => {
    const { stations, bands } = layoutConnectionMap(LAYERED, ['bin']);
    expect(bands.map(({ title }) => title)).toEqual(['Entry', 'Features', 'Shared code']);
    const yOf = (path: string): number => stations.find(({ part }) => part.path === path)?.y ?? Number.NaN;
    expect(yOf('bin')).toBeLessThan(yOf('src/a'));
    expect(yOf('src/a')).toBe(yOf('src/only-one'));
    expect(yOf('src/a')).toBeLessThan(yOf('src/contract'));
    for (const [index, band] of bands.entries()) {
      const next = bands[index + 1];
      if (next) expect(band.top + band.height).toBeLessThan(next.top);
    }
  });

  it('puts a shared station that calls another shared station to the left of it', () => {
    const { stations } = layoutConnectionMap(LAYERED, ['bin']);
    const shared = stations.filter(({ role }) => role === 'shared').sort((first, second) => first.x - second.x);
    expect(shared.map(({ part }) => part.path)).toEqual(['src/repo-files', 'src/contract']);
  });

  it('keeps the order of the paths in the band «Features», and wraps a long band into rows', () => {
    const paths = Array.from({ length: MAX_ROW_LENGTH + 2 }, (_, index) => `src/feature-${index}`);
    const { stations } = layoutConnectionMap(connectModules(paths.map((path) => `bin → ${path}`)), ['bin']);
    const features = stations.filter(({ role }) => role === 'feature');
    expect(features.map(({ part }) => part.path)).toEqual(paths);
    const rows = [...new Set(features.map(({ y }) => y))];
    expect(rows).toHaveLength(2);
    // The second row moves by half a column: a pipe from the first row goes down between its boxes.
    const first = features[0];
    const wrapped = features[MAX_ROW_LENGTH];
    expect(wrapped && first && (wrapped.x - first.x) % COLUMN_WIDTH).toBe(COLUMN_WIDTH / 2);
  });

  it('draws no pipe from the entry, and counts the calls from the entry on the called stations', async () => {
    const { stations, pipes } = layoutConnectionMap(listModuleConnections(await buildShopMap()), ['bin']);
    expect(pipes.some(({ from }) => from === 'bin')).toBe(false);
    const entryCalls = Object.fromEntries(stations.map(({ part, entryCalls }) => [part.path, entryCalls]));
    expect(entryCalls).toEqual({ bin: 0, 'src/billing': 1, 'src/legacy': 0, 'src/orders': 1 });
  });

  it('counts the calls in and out of each station, with the calls from the entry', async () => {
    const { stations } = layoutConnectionMap(listModuleConnections(await buildShopMap()), ['bin']);
    const calls = Object.fromEntries(stations.map(({ part, callsIn, callsOut }) => [part.path, [callsIn, callsOut]]));
    expect(calls).toEqual({
      bin: [0, 2],
      'src/billing': [3, 2],
      'src/legacy': [0, 2],
      'src/orders': [4, 1],
    });
  });

  it('makes a pipe from a feature to a feature a main pipe, and dashes the pipes of a cycle', async () => {
    const { pipes } = layoutConnectionMap(listModuleConnections(await buildShopMap()), ['bin']);
    const kinds = Object.fromEntries(pipes.map(({ id, isMain, isCycle }) => [id, { isMain, isCycle }]));
    expect(kinds).toEqual({
      'src/billing → src/orders': { isMain: true, isCycle: true },
      'src/legacy → src/billing': { isMain: true, isCycle: false },
      'src/legacy → src/orders': { isMain: true, isCycle: false },
      'src/orders → src/billing': { isMain: true, isCycle: true },
    });
  });

  it('makes a pipe to the shared code thin, and ends each pipe at the edges of the boxes', () => {
    const { stations, pipes } = layoutConnectionMap(LAYERED, ['bin']);
    const pipe = pipes.find(({ id }) => id === 'src/a → src/repo-files');
    const from = stations.find(({ part }) => part.path === 'src/a');
    const to = stations.find(({ part }) => part.path === 'src/repo-files');
    expect(pipe?.isMain).toBe(false);
    expect(pipe?.width).toBe(findQuietPipeWidth(1));
    expect(pipe?.path.startsWith(`M${from?.x} ${(from?.y ?? 0) + STATION_HEIGHT / 2} `)).toBe(true);
    expect(pipe?.path.endsWith(` ${to?.x} ${(to?.y ?? 0) - STATION_HEIGHT / 2}`)).toBe(true);
  });

  it('makes a pipe wider for more calls, up to a limit, and a quiet pipe thinner', () => {
    expect(findPipeWidth(1)).toBe(4.5);
    expect(findPipeWidth(3)).toBe(6);
    expect(findPipeWidth(2)).toBeLessThan(findPipeWidth(3));
    expect(findPipeWidth(10_000)).toBe(12);
    expect(findQuietPipeWidth(1)).toBeLessThan(findPipeWidth(1));
    expect(findQuietPipeWidth(1)).toBeLessThan(findQuietPipeWidth(1000));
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

  it('names a file without the folder of the opened module, and a module without `src/`', () => {
    expect(formatStationName('src/billing/charge-card.ts', 'src/billing')).toBe('charge-card.ts');
    expect(formatStationName('src/orders', 'src/billing')).toBe('orders');
    expect(formatStationName('src/orders', undefined)).toBe('orders');
    expect(formatStationName('bin', undefined)).toBe('bin');
    expect(formatStationName('index.js', '.')).toBe('index.js');
  });
});
