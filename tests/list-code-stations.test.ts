import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildMap, findTarget } from '../src/build-code-map/index.ts';
import type { TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import {
  addUnreachedBranch,
  countUnreachedFunctions,
  type PageNode,
  UNREACHED_ID,
} from '../src/show-code-map/web-page/map-view/add-unreached-branch.ts';
import { APP_CARD_ID, layoutMetroMap } from '../src/show-code-map/web-page/map-view/layout-metro-map.ts';
import { listCodeStations } from '../src/show-code-map/web-page/map-view/list-code-stations.ts';

const measureText = (text: string): number => text.length * 6.6;

/** The tree of the page of a fixture repo: the map, and the branch «Not reached». */
async function readPageTree(fixture: string) {
  const map = await buildMap(findTarget(fileURLToPath(new URL(`./fixtures/${fixture}`, import.meta.url))), []);
  const unreached = map.unreached ?? [];
  return { root: map.root, unreached, pageRoot: addUnreachedBranch(map.root, unreached) };
}

function listNodes(node: TreeNode): TreeNode[] {
  return [node, ...node.children.flatMap(listNodes)];
}

/** The layout of the code with each branch open. */
function layoutOpenCode(root: TreeNode, pageRoot: PageNode) {
  const { hubName, stations, unreachedItem } = listCodeStations(pageRoot);
  const openIds = new Set(listNodes(root).flatMap(({ id, children }) => (children.length > 0 ? [id] : [])));
  return { layout: layoutMetroMap(stations, hubName, openIds, measureText, unreachedItem), unreachedItem };
}

describe('the tree of the code calls as a metro map', () => {
  it('makes the entry the hub, a top function with calls a line, and a function with calls an interchange', async () => {
    const { root, pageRoot } = await readPageTree('sample-app');
    const { layout } = layoutOpenCode(root, pageRoot);
    const hub = layout.nodes.find(({ id }) => id === APP_CARD_ID);
    expect(hub?.data.name).toBe(root.name);
    const [main] = root.children;
    expect(layout.nodes.find(({ id }) => id === main?.id)?.data).toMatchObject({ kind: 'head', line: 1, name: 'main' });
    const interchanges = layout.nodes.filter(({ data }) => data.kind === 'interchange');
    expect(interchanges.length).toBeGreaterThan(0);
    for (const { id, data } of interchanges) expect(data.isExpanded, id).toBe(true);
    // Each node of the tree has its station, and each station has one pipe that comes to it.
    const nodes = listNodes(root).slice(1);
    expect(layout.nodes.map(({ id }) => id).sort()).toEqual([APP_CARD_ID, ...nodes.map(({ id }) => id)].sort());
    expect(layout.edges).toHaveLength(nodes.length);
  });

  it('makes a repeat or a recursion an end station with its ref', async () => {
    const { root, pageRoot } = await readPageTree('sample-app');
    const { layout } = layoutOpenCode(root, pageRoot);
    const marked = listNodes(root).filter(({ mark }) => mark !== undefined);
    expect(new Set(marked.map(({ mark }) => mark))).toEqual(new Set(['repeat', 'recursion']));
    const stationIds = new Set(layout.nodes.map(({ id }) => id));
    for (const node of marked) {
      const station = layout.nodes.find(({ id }) => id === node.id);
      expect(station?.data).toMatchObject({ kind: 'station', ref: node.ref, actionCount: 0 });
      expect(stationIds.has(node.ref ?? '')).toBe(true);
    }
  });

  it('opens a branch only when the ids of the open stations have it', async () => {
    const { pageRoot } = await readPageTree('sample-app');
    const { hubName, stations } = listCodeStations(pageRoot);
    const [main] = stations;
    const closed = layoutMetroMap(stations, hubName, new Set(), measureText);
    expect(closed.nodes.map(({ id }) => id)).toEqual([APP_CARD_ID, main?.id]);
    const open = layoutMetroMap(stations, hubName, new Set([main?.id ?? '']), measureText);
    expect(open.nodes.map(({ id }) => id)).toEqual([
      APP_CARD_ID,
      main?.id,
      ...(main?.children ?? []).map(({ id }) => id),
    ]);
  });

  it('puts the functions that no code reaches into the card «Not reached», not into a line', async () => {
    const { root, pageRoot, unreached } = await readPageTree('server-and-page');
    expect(pageRoot.children.some(({ id }) => id === UNREACHED_ID)).toBe(true);
    const { layout, unreachedItem } = layoutOpenCode(root, pageRoot);
    // The card counts the functions as «Feature tree» counts them from the map.
    expect(unreachedItem?.summary).toBe(`${countUnreachedFunctions(unreached)} functions that the app does not call`);
    expect(unreachedItem?.summary).toBe('5 functions that the app does not call');
    expect(layout.nodes.find(({ id }) => id === UNREACHED_ID)?.data.kind).toBe('unreached');
    expect(layout.nodes.filter(({ data }) => data.kind === 'head').map(({ data }) => data.line)).toEqual([1, 2, 3]);
    const mapIds = new Set([APP_CARD_ID, UNREACHED_ID, ...listNodes(root).map(({ id }) => id)]);
    expect(layout.nodes.filter(({ id }) => !mapIds.has(id))).toEqual([]);
  });

  it('gives no card when each function is reached and no file changed', async () => {
    const { pageRoot } = await readPageTree('sample-app');
    expect(listCodeStations(pageRoot).unreachedItem).toBeUndefined();
    expect(listCodeStations(pageRoot, ['notes/draft.ts']).unreachedItem?.editedFiles).toEqual(['notes/draft.ts']);
  });
});
