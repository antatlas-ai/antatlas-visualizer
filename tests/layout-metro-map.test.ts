import { describe, expect, it } from 'vitest';
import {
  createUnreachedItem,
  type UnreachedItem,
} from '../src/show-code-map/web-page/map-view/add-unreached-branch.ts';
import { listFeatureGroups } from '../src/show-code-map/web-page/map-view/group-features.ts';
import {
  APP_CARD_ID,
  findFirstOpenStations,
  findPipeRoute,
  formatLineClass,
  formatPipePath,
  formatStationLabel,
  layoutMetroMap,
  listFeatureStations,
  type MeasureText,
  type MetroMapLayout,
  type MetroPoint,
  SYMBOL_X,
} from '../src/show-code-map/web-page/map-view/layout-metro-map.ts';
import type { FeatureListItem } from '../src/show-code-map/web-page/map-view/list-features.ts';

/** A text of usual letters, and a text of wide letters (a name in capital letters or in another alphabet). */
const measureText = (text: string): number => text.length * 6.6;
const measureWideText = (text: string): number => text.length * 13;

const feature = (id: string, parent?: string, extra: Partial<FeatureListItem> = {}): FeatureListItem => ({
  id,
  name: id,
  source: 'file',
  nodes: [id],
  modules: ['a.js'],
  namePath: [id],
  nodeName: id,
  location: 'a.js:1',
  ...(parent === undefined ? {} : { parent }),
  ...extra,
});

// Account → Log in → Google, Apple
//         → Log out
// Reports
// Chat → Send
// Health
const appFeatures = (): FeatureListItem[] => [
  feature('Account'),
  feature('Log in', 'Account'),
  feature('Google', 'Log in'),
  feature('Apple', 'Log in'),
  feature('Log out', 'Account'),
  feature('Reports'),
  feature('Chat'),
  feature('Send', 'Chat'),
  feature('Health'),
];

// The shape of the map of this repo: 13 top features, one with 40 actions, 4 levels, long names.
function largeFeatures(): FeatureListItem[] {
  const features: FeatureListItem[] = [];
  const names = ['Copy old-description marks from the stored map', 'Read the file', 'Make the map title', 'Find it'];
  const changes = [undefined, 'new', 'changed', undefined] as const;
  const addFeature = (level: number, parent?: string): void => {
    const index = features.length;
    const id = `f${index}`;
    const marks = { name: `${names[index % 4]} ${index}`, isStale: index % 5 === 0 };
    const change = changes[index % 4];
    features.push(feature(id, parent, { ...marks, ...(change && { change }) }));
    const count = level === 1 ? ([2, 17, 9, 2, 0, 40][index % 6] ?? 0) : level < 4 && index % 3 === 0 ? 5 - level : 0;
    for (let child = 0; child < count; child += 1) addFeature(level + 1, id);
  };
  for (let top = 0; top < 13; top += 1) addFeature(1);
  return features;
}

/** The layout of «Feature tree»: the stations of the features. */
const layoutFeatures = (
  features: readonly FeatureListItem[],
  repoName: string,
  expandedIds: ReadonlySet<string>,
  measure: MeasureText,
  unreachedItem?: UnreachedItem,
): MetroMapLayout => layoutMetroMap(listFeatureStations(features), repoName, expandedIds, measure, unreachedItem);

const findNode = ({ nodes }: MetroMapLayout, id: string) => {
  const node = nodes.find((item) => item.id === id);
  if (!node) throw new Error(`No station ${id}`);
  return node;
};
/** The center of the symbol of a station. */
const findSymbol = (layout: MetroMapLayout, id: string): MetroPoint => {
  const { position, style } = findNode(layout, id);
  return [position.x + SYMBOL_X, position.y + Number(style?.height) / 2];
};

describe('the layout of the metro map', () => {
  it('makes a line of each top feature with actions, and one line of the top features without actions', () => {
    const layout = layoutFeatures(appFeatures(), 'shop', new Set(['Account', 'Chat']), measureText);
    expect(layout.nodes.map(({ data }) => `${data.kind}: ${data.name}, ${data.line}`)).toEqual([
      'hub: shop, undefined',
      'head: Account, 1',
      'interchange: Log in, 1',
      'station: Log out, 1',
      'head: Chat, 2',
      'station: Send, 2',
      'app-station: Reports, app',
      'app-station: Health, app',
    ]);
    expect(layout.edges.map((edge) => `${edge.source}→${edge.target}`)).toEqual([
      `${APP_CARD_ID}→Account`,
      'Account→Log in',
      'Log in→Log out',
      `${APP_CARD_ID}→Chat`,
      'Chat→Send',
      `${APP_CARD_ID}→Reports`,
      'Reports→Health',
    ]);
    // The line without a number is the last column, at the height of the heads.
    expect(findSymbol(layout, 'Reports')[0]).toBeGreaterThan(findSymbol(layout, 'Chat')[0]);
    expect(findSymbol(layout, 'Reports')[1]).toBe(findSymbol(layout, 'Chat')[1]);
  });

  it('draws the pipes of the hub parallel: the first line is the lowest pipe', () => {
    const { edges } = layoutFeatures(appFeatures(), 'shop', new Set(), measureText);
    const starts = edges.filter((edge) => edge.source === APP_CARD_ID).map((edge) => edge.data?.points[0]?.[1]);
    expect(starts).toEqual([27.5, 16.5, 5.5]);
  });

  it('shows no stations below a closed line or a closed interchange', () => {
    const closed = layoutFeatures(appFeatures(), 'shop', new Set(), measureText);
    expect(closed.nodes.map((node) => node.id)).toEqual([APP_CARD_ID, 'Account', 'Chat', 'Reports', 'Health']);
    const open = layoutFeatures(appFeatures(), 'shop', new Set(['Account', 'Log in']), measureText);
    // The keyboard goes from an interchange to its branch, then to the next station of the line.
    expect(open.nodes.map((node) => node.id).slice(1, 6)).toEqual(['Account', 'Log in', 'Google', 'Apple', 'Log out']);
    const branchPipes = open.edges.filter((edge) => edge.data?.isBranch).map((edge) => edge.target);
    expect(branchPipes).toEqual(['Google', 'Apple']);
    expect(findSymbol(open, 'Google')[0]).toBeGreaterThan(findSymbol(open, 'Log in')[0]);
    // A branch keeps the line of its interchange.
    expect(findNode(open, 'Google').data.line).toBe(1);
  });

  it('has the card of the functions that no code reaches below the hub, without a pipe', () => {
    const withoutCard = layoutFeatures(appFeatures(), 'shop', new Set(), measureText);
    const layout = layoutFeatures(appFeatures(), 'shop', new Set(), measureText, createUnreachedItem(12, []));
    const hub = findNode(layout, APP_CARD_ID);
    const card = findNode(layout, 'unreached');
    expect(card.data).toMatchObject({ kind: 'unreached', summary: '12 functions that the app does not call' });
    expect(card.position.x).toBe(hub.position.x);
    expect(card.position.y).toBeGreaterThan(hub.position.y + Number(hub.style?.height));
    expect(layout.edges.map((edge) => edge.id)).toEqual(withoutCard.edges.map((edge) => edge.id));
    expect(findSymbol(layout, 'Account')[0]).toBeGreaterThan(findSymbol(withoutCard, 'Account')[0]);
    expect(formatStationLabel(card.data)).toBe(
      'Not reached, 12 functions that the app does not call. Enter shows them in «Code calls».',
    );
    // A changed file in no feature (S39a): the card has the tag, and the space for it.
    const item = createUnreachedItem(12, ['tests/new.test.ts']);
    const editedCard = findNode(layoutFeatures(appFeatures(), 'shop', new Set(), measureText, item), 'unreached');
    expect(editedCard.data.tags.map((tag) => tag.word)).toEqual(['Edited']);
    expect(Number(editedCard.style?.height)).toBeGreaterThan(Number(card.style?.height));
  });

  it('shows only the hub when the map has no features', () => {
    const { nodes, edges } = layoutFeatures([], 'empty', new Set(), measureText);
    expect(nodes.map(({ data }) => formatStationLabel(data))).toEqual(['empty, 0 features']);
    expect(edges).toEqual([]);
  });

  it.each([
    ['usual', measureText, 0],
    ['wide', measureWideText, 0],
    // The card of the functions that no code reaches is a label too (S40c).
    ['usual', measureText, 12],
  ])(
    'draws no pipe over a pipe or a label, and no label over a label, in a large map of %s letters',
    (_, measureWidth, unreachedCount) => {
      const features = largeFeatures();
      const layout = layoutFeatures(
        features,
        'large',
        listFeatureGroups(features),
        measureWidth,
        createUnreachedItem(unreachedCount, []),
      );
      expect(layout.nodes).toHaveLength(features.length + (unreachedCount > 0 ? 2 : 1));
      const stations = layout.nodes.filter(({ data }) => data.kind !== 'hub');
      const boxes = stations.map(({ id, position, style }) => ({
        id,
        left: position.x,
        right: position.x + Number(style?.width),
        top: position.y,
        bottom: position.y + Number(style?.height),
      }));
      const labels = stations.map(({ data }, index) => {
        const box = boxes[index];
        if (!box) throw new Error('No box');
        return { ...box, left: box.left + data.labelLeft };
      });
      type Box = (typeof boxes)[number];
      const isOver = (a: Omit<Box, 'id'>, b: Omit<Box, 'id'>) =>
        a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const overlaps = boxes.flatMap((box, index) =>
        boxes
          .slice(index + 1)
          .filter((other) => isOver(box, other))
          .map((other) => `${box.id} ${other.id}`),
      );
      expect(overlaps).toEqual([]);

      const parts = layout.edges.flatMap(({ id, data }) =>
        (data?.points ?? []).slice(1).map((end, index) => ({
          id,
          start: data?.points[index] as MetroPoint,
          end,
          half: data?.isBranch ? 2.5 : 4,
        })),
      );
      for (const { start, end } of parts) {
        const [width, height] = [Math.abs(end[0] - start[0]), Math.abs(end[1] - start[1])];
        expect(width === 0 || height === 0 || Math.abs(width - height) < 0.001).toBe(true);
      }
      const coveredLabels = parts.flatMap(({ id, start, end, half }) =>
        labels
          .filter((label) =>
            isOver(label, {
              left: Math.min(start[0], end[0]) - half,
              right: Math.max(start[0], end[0]) + half,
              top: Math.min(start[1], end[1]) - half,
              bottom: Math.max(start[1], end[1]) + half,
            }),
          )
          .map((label) => `${id} over ${label.id}`),
      );
      expect(coveredLabels).toEqual([]);

      const turn = (a: MetroPoint, b: MetroPoint, c: MetroPoint) =>
        Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
      const crossings = parts.flatMap((part, index) =>
        parts
          .slice(index + 1)
          .filter(
            (other) =>
              other.id !== part.id &&
              turn(part.start, part.end, other.start) * turn(part.start, part.end, other.end) < 0 &&
              turn(other.start, other.end, part.start) * turn(other.start, other.end, part.end) < 0,
          )
          .map((other) => `${part.id} ${other.id}`),
      );
      expect(crossings).toEqual([]);
    },
  );

  it('gives a name of wide letters the lines that it needs, 3 at most', () => {
    const named = appFeatures().map((item) =>
      item.id === 'Log out' ? { ...item, name: 'LOG OUT OF WORKSPACE' } : item,
    );
    const height = (measure: (text: string) => number) =>
      Number(findNode(layoutFeatures(named, 'shop', new Set(['Account']), measure), 'Log out').style?.height);
    expect(height(measureText)).toBe(28);
    expect(height(measureWideText)).toBe(40);
    expect(height((text) => text.length * 60)).toBe(56);
  });

  it('gives a station with marks more space than a station without them', () => {
    const marked = appFeatures().map((item) =>
      item.id === 'Log out' ? { ...item, change: 'changed' as const, isStale: true } : item,
    );
    const height = (items: FeatureListItem[]) =>
      Number(findNode(layoutFeatures(items, 'shop', new Set(['Account']), measureText), 'Log out').style?.height);
    expect(height(marked)).toBeGreaterThan(height(appFeatures()));
  });
});

describe('the route to a station', () => {
  it('follows the pipes from the hub, also through the stations before it and through an interchange', () => {
    const { edges } = layoutFeatures(appFeatures(), 'shop', new Set(['Account', 'Log in']), measureText);
    expect(findPipeRoute(edges, 'Apple')).toEqual(
      new Set(['Google-Apple', 'Log in-Google', 'Account-Log in', `${APP_CARD_ID}-Account`]),
    );
    expect(findPipeRoute(edges, 'Health')).toEqual(new Set(['Reports-Health', `${APP_CARD_ID}-Reports`]));
    expect(findPipeRoute(edges, undefined)).toEqual(new Set());
  });

  it('draws straight parts with round corners', () => {
    expect(
      formatPipePath([
        [0, 0],
        [40, 0],
        [40, 10],
      ]),
    ).toBe('M0 0 L28 0 Q40 0 40 5 L40 10');
  });
});

describe('the first view of the metro map', () => {
  it('opens each line, and the branches above a new, changed or edited feature', () => {
    expect(findFirstOpenStations(appFeatures())).toEqual(new Set(['Account', 'Chat']));
    const marked = appFeatures().map((item) => (item.id === 'Apple' ? { ...item, editedFiles: ['a.js'] } : item));
    expect(findFirstOpenStations(marked)).toEqual(new Set(['Account', 'Chat', 'Log in']));
  });
});

describe('the text and the color of a station', () => {
  it('tells the line, the marks and the state of the actions', () => {
    const features = appFeatures().map((item) => (item.id === 'Log in' ? { ...item, change: 'new' as const } : item));
    const layout = layoutFeatures(features, 'shop', new Set(['Account']), measureText);
    const label = (id: string) => formatStationLabel(findNode(layout, id).data);
    expect(label('Account')).toBe('Account, line 1, 2 actions, open');
    expect(label('Log in')).toBe('Log in, New, line 1, 2 actions, closed');
    expect(label('Log out')).toBe('Log out, line 1, no actions');
    expect(label('Reports')).toBe('Reports, no actions');
    expect(label(APP_CARD_ID)).toBe('shop, 4 features');
  });

  it('starts the colors again after the last one', () => {
    expect([1, 36, 37].map((line) => formatLineClass(line))).toEqual([
      'metro-line--1',
      'metro-line--36',
      'metro-line--1',
    ]);
    expect(formatLineClass('app')).toBe('metro-line--app');
  });
});

// The positions of «Feature tree» from before S71a, when the layout took only the list of the features.
// The layout of the generic tree of the stations must give the same positions for the same features.
describe('the layout of «Feature tree» stays the same', () => {
  const describeLayout = ({ nodes, edges }: MetroMapLayout): string[] => [
    ...nodes.map(
      ({ id, type, position, style, data }) =>
        `${type} ${id} ${position.x},${position.y} ${style?.width}x${style?.height} line=${data.line} open=${data.isExpanded}`,
    ),
    ...edges.map(({ id, data }) => `pipe ${id} ${data?.isBranch ? 'branch' : 'line'} ${data?.points.join(' ')}`),
  ];

  it.each([
    ['closed', appFeatures(), new Set<string>(), undefined],
    ['open', appFeatures(), new Set(['Account', 'Log in', 'Chat']), createUnreachedItem(3, ['b.js'])],
    ['large', largeFeatures(), listFeatureGroups(largeFeatures()), createUnreachedItem(12, [])],
  ])('gives the same positions for the %s map', (_, features, expandedIds, unreachedItem) => {
    const layout = layoutFeatures(features, 'shop', expandedIds, measureText, unreachedItem);
    expect(describeLayout(layout)).toMatchSnapshot();
  });
});
