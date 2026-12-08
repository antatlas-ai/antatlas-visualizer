import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildMap, findTarget } from '../src/build-code-map/index.ts';
import type { CodeMap, TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import {
  findModuleFolder,
  listFileConnections,
  listModuleConnections,
} from '../src/show-code-map/web-page/map-view/list-module-connections.ts';

// The fixture `module-connections`: `bin/shop.ts` calls `src/orders` and `src/billing`, and these two modules call
// each other. No code calls `src/legacy`: its function is in `unreached`.
async function buildShopMap(): Promise<CodeMap> {
  return buildMap(findTarget(fileURLToPath(new URL('./fixtures/module-connections', import.meta.url))), []);
}

function findNode(node: TreeNode, name: string): TreeNode | undefined {
  if (node.name === name && node.mark === undefined) return node;
  for (const child of node.children) {
    const found = findNode(child, name);
    if (found) return found;
  }
  return undefined;
}

describe('the connections between the modules', () => {
  it('finds the module of a file from its first two folders', () => {
    expect(findModuleFolder('src/build-code-map/read-call-graph/find-target.ts')).toBe('src/build-code-map');
    expect(findModuleFolder('src/orders/place-order.ts')).toBe('src/orders');
    expect(findModuleFolder('bin/shop.ts')).toBe('bin');
    expect(findModuleFolder('index.js')).toBe('.');
  });

  it('gives the modules with their files, and the calls between them with their counts', async () => {
    const { parts, connections } = listModuleConnections(await buildShopMap());
    expect(parts.map(({ path, files }) => ({ path, files }))).toEqual([
      { path: 'bin', files: ['bin/shop.ts'] },
      {
        path: 'src/billing',
        files: ['src/billing/charge-card.ts', 'src/billing/format-price.ts', 'src/billing/refund-order.ts'],
      },
      { path: 'src/legacy', files: ['src/legacy/old-report.ts'] },
      {
        path: 'src/orders',
        files: ['src/orders/check-stock.ts', 'src/orders/find-order.ts', 'src/orders/place-order.ts'],
      },
    ]);
    expect(connections).toEqual([
      { from: 'bin', to: 'src/billing', callCount: 1 },
      { from: 'bin', to: 'src/orders', callCount: 1 },
      // `refundOrder` → `findOrder`, and `chargeCard` → `findOrder`.
      { from: 'src/billing', to: 'src/orders', callCount: 2 },
      // The unreached function calls two `repeat` nodes: each call counts one time, and the calls of their `ref` do not.
      { from: 'src/legacy', to: 'src/billing', callCount: 1 },
      { from: 'src/legacy', to: 'src/orders', callCount: 1 },
      { from: 'src/orders', to: 'src/billing', callCount: 1 },
    ]);
  });

  it('keeps a cycle of two modules as two connections, and a call inside a module is no connection', async () => {
    const { connections } = listModuleConnections(await buildShopMap());
    const pairs = connections.map(({ from, to }) => `${from} → ${to}`);
    expect(pairs).toContain('src/orders → src/billing');
    expect(pairs).toContain('src/billing → src/orders');
    for (const { from, to } of connections) expect(from).not.toBe(to);
  });

  it('gives the features of the code steps in the files of each module', async () => {
    const map = await buildShopMap();
    const placeOrder = findNode(map.root, 'placeOrder');
    expect(placeOrder).toBeDefined();
    const feature = {
      id: placeOrder?.id ?? '',
      name: 'Place an order',
      source: 'file' as const,
      nodes: [placeOrder?.id ?? ''],
      modules: ['src/orders/place-order.ts'],
    };
    const { parts } = listModuleConnections({ ...map, features: [feature] });
    const featureIdsByPath = Object.fromEntries(parts.map(({ path, featureIds }) => [path, featureIds]));
    // The feature holds `placeOrder` and the calls below it: `checkStock`, `chargeCard` and the steps below them.
    expect(featureIdsByPath).toEqual({
      bin: [],
      'src/billing': [feature.id],
      'src/legacy': [],
      'src/orders': [feature.id],
    });
  });

  it('gives the files of one module and the calls between them, without the calls inside one file', async () => {
    const map = await buildShopMap();
    expect(listFileConnections(map, 'src/billing')).toEqual({
      parts: [
        { path: 'src/billing/charge-card.ts', files: ['src/billing/charge-card.ts'], featureIds: [] },
        { path: 'src/billing/format-price.ts', files: ['src/billing/format-price.ts'], featureIds: [] },
        { path: 'src/billing/refund-order.ts', files: ['src/billing/refund-order.ts'], featureIds: [] },
      ],
      connections: [
        { from: 'src/billing/charge-card.ts', to: 'src/billing/format-price.ts', callCount: 1 },
        { from: 'src/billing/refund-order.ts', to: 'src/billing/format-price.ts', callCount: 1 },
      ],
    });
    expect(listFileConnections(map, 'src/orders').connections).toEqual([
      { from: 'src/orders/place-order.ts', to: 'src/orders/check-stock.ts', callCount: 1 },
    ]);
    expect(listFileConnections(map, 'src/unknown')).toEqual({ parts: [], connections: [] });
  });
});
