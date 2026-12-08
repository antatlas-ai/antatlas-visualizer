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
import {
  APP_CARD_ID,
  CODE_WORDS,
  formatStationLabel,
  layoutMetroMap,
  type MetroStationNode,
} from '../src/show-code-map/web-page/map-view/layout-metro-map.ts';
import {
  findFirstOpenCodeStations,
  findStationsAbove,
  indexStations,
  listBranchStations,
  listCodeStations,
} from '../src/show-code-map/web-page/map-view/list-code-stations.ts';
import { listFeatureTags } from '../src/show-code-map/web-page/map-view/list-feature-tags.ts';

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

  it('gives the hub the id of the entry node: a ref to the entry finds the hub (qa of S71a)', async () => {
    const { root, pageRoot } = await readPageTree('sample-app');
    const { hubId, hubName, stations } = listCodeStations(pageRoot);
    expect(hubId).toBe(root.id);
    const openIds = listBranchStations(indexStations(stations));
    const layout = layoutMetroMap(stations, hubName, openIds, measureText, undefined, hubId);
    expect(layout.nodes[0]).toMatchObject({ id: root.id, type: 'hub' });
    expect(layout.nodes.some(({ id }) => id === APP_CARD_ID)).toBe(false);
    const stationIds = new Set(layout.nodes.map(({ id }) => id));
    for (const { data } of layout.nodes) if (data.ref !== undefined) expect(stationIds.has(data.ref)).toBe(true);
    // Each pipe of the bundle leaves the hub.
    expect(layout.edges.filter(({ source }) => source === root.id)).toHaveLength(stations.length);
  });

  it('gives a station with a ref the kind station, also on the line without a number (qa of S71a)', () => {
    const station = (id: string, children: MetroStationNode[] = [], ref?: string): MetroStationNode => ({
      id,
      item: { name: id },
      children,
      ...(ref !== undefined && { ref }),
    });
    const stations = [station('main', [station('load')]), station('again', [], 'main'), station('log')];
    const layout = layoutMetroMap(stations, 'index.ts', new Set(['main']), measureText, undefined, 'entry');
    const kindById = new Map(layout.nodes.map(({ id, data }) => [id, data.kind]));
    expect(kindById.get('again')).toBe('station');
    expect(kindById.get('log')).toBe('app-station');
    expect(kindById.get('main')).toBe('head');
  });

  it('marks new and changed code, the edits and the tests of a feature, and the repeats', async () => {
    const { root, pageRoot } = await readPageTree('sample-app');
    const nodes = listNodes(root).slice(1);
    const [first, second, third] = nodes;
    const repeat = nodes.find(({ mark }) => mark === 'repeat');
    const { stations } = listCodeStations(pageRoot, [], {
      changedCode: {
        newNodes: new Set([first?.id ?? '', second?.id ?? '']),
        changedNodes: new Set([second?.id ?? '']),
      },
      featureById: new Map([[third?.id ?? '', { editedFiles: ['a.ts'], isStale: true }]]),
      testNames: new Map([[first?.id ?? '', ['a.test.ts', 'b.test.ts']]]),
    });
    const { stationById } = indexStations(stations);
    const tagsOf = (id: string | undefined) => listFeatureTags(stationById.get(id ?? '')?.item).map(({ word }) => word);
    expect(tagsOf(first?.id)).toEqual(['New', '2 tests']);
    // A node that is new and changed is changed: the changes stay blue.
    expect(tagsOf(second?.id)).toEqual(['Changed']);
    expect(tagsOf(third?.id)).toEqual(['Edited', 'Old description']);
    expect(stationById.get(third?.id ?? '')?.item.name).toBe(`◆ ${third?.name}`);
    expect(stationById.get(first?.id ?? '')?.item.description).toBe(`${first?.file}:${first?.line}`);
    expect(stationById.get(repeat?.id ?? '')?.item.name).toBe(`${repeat?.name} · repeat`);
  });

  it('keeps the names of the test files of a station, not only their count (S73)', async () => {
    const { root, pageRoot } = await readPageTree('sample-app');
    const [first, second] = listNodes(root).slice(1);
    const { stations } = listCodeStations(pageRoot, [], {
      testNames: new Map([[first?.id ?? '', ['a.test.ts', 'b.test.ts']]]),
    });
    const { stationById } = indexStations(stations);
    expect(stationById.get(first?.id ?? '')?.item).toMatchObject({
      testCount: 2,
      testNames: ['a.test.ts', 'b.test.ts'],
    });
    // A function without tests has no names and no tag.
    expect(stationById.get(second?.id ?? '')?.item).not.toHaveProperty('testNames');
    expect(stationById.get(second?.id ?? '')?.item).not.toHaveProperty('testCount');
  });

  it('opens each line and the branches above the marked code at first, and each branch on «Expand all»', async () => {
    const { pageRoot } = await readPageTree('server-and-page');
    const { stations } = listCodeStations(pageRoot);
    const index = indexStations(stations);
    const lineIds = stations.filter(({ children }) => children.length > 0).map(({ id }) => id);
    expect(findFirstOpenCodeStations(stations, index, [])).toEqual(new Set(lineIds));
    const deepest = [...index.stationById.values()].reduce((best, station) => {
      const depth = (id: string): number => (index.parentById.has(id) ? 1 + depth(index.parentById.get(id) ?? '') : 0);
      return depth(station.id) > depth(best.id) ? station : best;
    });
    const above = findStationsAbove(index, [deepest.id]);
    expect(above.has(deepest.id)).toBe(false);
    expect(above.size).toBeGreaterThan(0);
    const opened = findFirstOpenCodeStations(stations, index, [deepest.id]);
    expect(opened).toEqual(new Set([...lineIds, ...above]));
    // The marked station is visible on the layout.
    const layout = layoutMetroMap(stations, 'hub', opened, measureText);
    expect(layout.nodes.some(({ id }) => id === deepest.id)).toBe(true);
    const branchIds = listBranchStations(index);
    expect([...branchIds].every((id) => (index.stationById.get(id)?.children.length ?? 0) > 0)).toBe(true);
    expect(branchIds.size).toBe([...index.stationById.values()].filter(({ children }) => children.length > 0).length);
  });

  it('counts the calls in the words of «Code calls»', () => {
    const station = { id: 'a', item: { name: 'main' }, children: [{ id: 'b', item: { name: 'load' }, children: [] }] };
    const { nodes } = layoutMetroMap([station], 'index.ts', new Set(), measureText);
    const [hub, head] = nodes;
    expect(hub && formatStationLabel(hub.data, CODE_WORDS)).toBe('index.ts, 1 call');
    expect(head && formatStationLabel(head.data, CODE_WORDS)).toBe('main, line 1, 1 call, closed');
    expect(head && formatStationLabel(head.data)).toBe('main, line 1, 1 action, closed');
  });

  it('gives no card when each function is reached and no file changed', async () => {
    const { pageRoot } = await readPageTree('sample-app');
    expect(listCodeStations(pageRoot).unreachedItem).toBeUndefined();
    expect(listCodeStations(pageRoot, ['notes/draft.ts']).unreachedItem?.editedFiles).toEqual(['notes/draft.ts']);
  });
});
