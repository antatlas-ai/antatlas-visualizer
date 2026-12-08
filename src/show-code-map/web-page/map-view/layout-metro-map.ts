import type { Edge, Node } from '@xyflow/react';
import { formatUnreachedLabel, type UnreachedItem } from './add-unreached-branch.ts';
import { findGroupsAbove, groupChildren } from './group-features.ts';
import { type FeatureTag, formatActionCount, listFeatureTags, measureTagWidth } from './list-feature-tags.ts';
import type { FeatureListItem, MarkedItem } from './list-features.ts';

// The layout of the theme «Feature tree» (S37a, S55): the features as a metro map. The same layout takes
// the tree of the code calls (S71a). x = 0 is the center of the hub, and y = 0 is the top of the bundle of
// the pipes that leave it.

/** The id of the hub of the metro map: the app. No feature has this id: a feature has the id of a node. */
export const APP_CARD_ID = 'feature-tree-app';

/** Gives the width of a text on one line, in px. `font` is a font of CSS, for example `600 13px system-ui`. */
export type MeasureText = (text: string, font: string) => number;

/** The number of the colors of the lines. A line after the last color starts again at the first one. */
export const LINE_COLORS = 36;

/** The space between the centers of two parallel pipes: a pipe is 8 px thick, and the gap is 3 px. */
const PIPE_PITCH = 11;
/** The radius of a corner of a pipe. */
const CORNER_RADIUS = 12;
/** The space between two columns of stations. */
const COLUMN_WIDTH = 236;
const FIRST_LINE_X = 96;
/** The side of the 45° part of a pipe that turns from the bundle down into its line. */
const LINE_TURN = 32;
const HEAD_SPACE = 72;
const FIRST_STATION_SPACE = 56;
const STATION_SPACE = 44;
/** The least space between the labels of two stations, and the additional space below an open interchange. */
const LABEL_SPACE = 12;
const OPEN_INTERCHANGE_SPACE = 20;
/** From the bottom of the label of an interchange to the horizontal pipe of its branch. */
const BRANCH_PIPE_SPACE = 14;
const BRANCH_STATION_SPACE = 44;
/** From the horizontal pipe of a branch to the label of its first station. */
const BRANCH_LABEL_SPACE = 16;
/** The branch leaves the capsule of an interchange on the right of its line. */
const BRANCH_START_X = 12;
const BRANCH_START_TURN = 12;
const BRANCH_END_TURN = 20;
/** The space that a label and a horizontal pipe keep free for the columns of the branches. */
const LABEL_MARGIN = 6;
const PIPE_MARGIN = 6;

/** The symbol of a station is at this x of its box, in the vertical middle. */
export const SYMBOL_X = 20;
const BOX_PADDING = 4;
/** The space on the right of a label: the text does not touch the frame of the selected station. */
const BOX_END = 8;
const MIN_BOX_HEIGHT = 28;
const HUB_WIDTH = 34;
const HUB_PADDING = 8;
const MIN_HUB_HEIGHT = 34;

// The card of the functions that no code reaches, below the hub (S40c). It has 1 line of the name and at
// most 2 lines of the summary. The first line is on its right, also the turn of its pipe.
const UNREACHED_CARD_WIDTH = 176;
const UNREACHED_CARD_HEIGHT = 82;
/** The additional height of the card for the line of its tags (S39a). */
const UNREACHED_TAGS_HEIGHT = 26;
const UNREACHED_CARD_SPACE = 24;

// The labels: the layout measures the names and breaks them into lines as the browser does. A label
// shows 3 lines, at most. The fonts are the fonts of `styles.css`.
const MAX_NAME_LINES = 3;
const FONT_FAMILY = 'system-ui, -apple-system, "Segoe UI", sans-serif';
interface LabelShape {
  left: number;
  width: number;
  font: string;
  lineHeight: number;
}
const LABEL_SHAPES: Record<StationKind, LabelShape> = {
  hub: { left: 0, width: 0, font: '', lineHeight: 0 },
  head: { left: SYMBOL_X + 22, width: 182, font: `700 15px ${FONT_FAMILY}`, lineHeight: 18 },
  station: { left: SYMBOL_X + 22, width: 176, font: `400 13px ${FONT_FAMILY}`, lineHeight: 16 },
  // A top feature without actions: its name is as large as the name of a head.
  'app-station': { left: SYMBOL_X + 22, width: 182, font: `700 15px ${FONT_FAMILY}`, lineHeight: 18 },
  interchange: { left: SYMBOL_X + 34, width: 168, font: `600 13px ${FONT_FAMILY}`, lineHeight: 16 },
  unreached: { left: 0, width: 0, font: '', lineHeight: 0 },
};
// The tags and the actions below a name. A character of a tag (11 px) is about 6.4 px wide, and its
// padding and border are 14 px (`measureTagWidth`). A character of the actions (12 px) is about 6.6 px wide.
const TAG_CHARACTER_WIDTH = 6.4;
const ACTIONS_CHARACTER_WIDTH = 6.6;
const META_SPACE = 4;
const META_LINE_HEIGHT = 22;

/**
 * `hub`: the app. `head`: the first station of a line, a top feature with actions. `interchange`: a
 * feature below a head that has actions. `station`: a feature below a head without actions.
 * `app-station`: a top feature without actions. `unreached`: the card of the functions that no code reaches.
 */
export type StationKind = 'hub' | 'head' | 'interchange' | 'station' | 'app-station' | 'unreached';

/** The line of a station or a pipe: its number from 1, or `app` for the line of the features without actions. */
export type MetroLine = number | 'app';

/** The data of a station of the metro map. */
export interface MetroStationData extends Record<string, unknown> {
  kind: StationKind;
  name: string;
  /** The line of the station. The hub is on each line: it has none. */
  line?: MetroLine;
  /** The number of the features directly below the station. */
  actionCount: number;
  /** The line or the branch of the station is visible. */
  isExpanded: boolean;
  labelLeft: number;
  labelWidth: number;
  tags: FeatureTag[];
  /** The marks of the feature of the station, or of the card `unreached`. Absent on the hub. */
  feature?: MarkedItem;
  /** The number of the functions of the card `unreached`, as a text. */
  summary?: string;
  /** An end station of a function that the map shows at another station: the id of that station (S71a). */
  ref?: string;
}

/**
 * The name and the marks of a station: a feature, or a function of the code. `description` is the description of a
 * feature, or the file and the line of a function: the list of a narrow screen shows it. `testNames` are the test
 * files that call a function of «Code calls» (S73): its tooltip and its row of the list name them.
 */
export type StationItem = MarkedItem & {
  name: string;
  description?: string | undefined;
  testNames?: readonly string[] | undefined;
};

/**
 * The words of the counts of a map (S71b): «Feature tree» counts the features of the app and the actions of a
 * feature, «Code calls» counts the calls. Each word is singular: the plural adds `s`.
 */
export interface MetroWords {
  /** The word of the count of the hub. */
  hubItem: string;
  /** The word of the count below a station. */
  action: string;
}

export const FEATURE_WORDS: MetroWords = { hubItem: 'feature', action: 'action' };
export const CODE_WORDS: MetroWords = { hubItem: 'call', action: 'call' };

/**
 * A station of the metro map before the layout (S71a): a feature, or a function of «Code calls». Its
 * children are the stations below it: the actions of a feature, or the calls of a function.
 */
export interface MetroStationNode {
  id: string;
  item: StationItem;
  children: readonly MetroStationNode[];
  /** A `repeat` or a `recursion` of the code: the id of the station of the same function. */
  ref?: string | undefined;
}

/** The data of a pipe: the points of its path, with the corners. */
export interface MetroPipeData extends Record<string, unknown> {
  points: MetroPoint[];
  line: MetroLine;
  /** A pipe of a branch is thinner than a pipe of a line. */
  isBranch: boolean;
}

export type MetroPoint = readonly [x: number, y: number];
export type MetroStation = Node<MetroStationData>;
export type MetroPipe = Edge<MetroPipeData>;

/** The stations and the pipes that React Flow draws. */
export interface MetroMapLayout {
  nodes: MetroStation[];
  edges: MetroPipe[];
}

/** A station at its place in a line or a branch. */
interface PlacedStation {
  station: MetroStationNode;
  data: MetroStationData;
  y: number;
  /** The height of the label: the lines of the name, the tags and the actions. */
  height: number;
  /** The open branch of an interchange. */
  branch?: PlacedBranch;
}

interface PlacedBranch {
  stations: PlacedStation[];
  /** The column of the branch, from the column of its interchange. */
  column: number;
  /** The y of the horizontal pipe. */
  pipeY: number;
}

/** A part of a column that a label or a pipe takes. Column 0 is the column of the line. */
interface TakenSpace {
  column: number;
  top: number;
  bottom: number;
}

/** The open stations and the measure of a name, for the placement. */
interface PlacementTree {
  expandedIds: ReadonlySet<string>;
  measureText: MeasureText;
}

interface PlacedLine {
  stations: PlacedStation[];
  takenSpaces: TakenSpace[];
}

/** The tree of the features as the stations of «Feature tree»: the top features, each with its actions. */
export function listFeatureStations(features: readonly FeatureListItem[]): MetroStationNode[] {
  const childrenById = groupChildren(features);
  const createNode = (feature: FeatureListItem): MetroStationNode => ({
    id: feature.id,
    item: feature,
    children: (childrenById.get(feature.id) ?? []).map(createNode),
  });
  return (childrenById.get(undefined) ?? []).map(createNode);
}

/**
 * The positions of the metro map (S37a, S71a). The hub is the app or the entry of the code: `hubId` is the
 * id of the entry node, thus a `ref` to the entry finds the hub (S71b). Each top
 * station with children is a line: a head station, then its children from the top to the bottom. The
 * top stations without children are the stations of one line without a number, in the last column. A
 * station below a head that has children is an interchange: its branch is visible when `expandedIds`
 * has it. The pipes are horizontal, vertical or at 45°, and no pipe crosses another pipe or a label.
 * The card of the functions that no code reaches is below the hub, without a pipe: then the lines are
 * more to the right (S40c).
 */
export function layoutMetroMap(
  topStations: readonly MetroStationNode[],
  hubName: string,
  expandedIds: ReadonlySet<string>,
  measureText: MeasureText,
  unreachedItem?: UnreachedItem,
  hubId: string = APP_CARD_ID,
): MetroMapLayout {
  const tree: PlacementTree = { expandedIds, measureText };
  const lineStations = topStations.filter(({ children }) => children.length > 0);
  const appStations = topStations.filter(({ children }) => children.length === 0);
  const bundleCount = lineStations.length + (appStations.length > 0 ? 1 : 0);
  const heads = lineStations.map((station, index) => {
    const data = createNodeData('head', station, expandedIds.has(station.id), index + 1);
    return { station, data, height: computeLabelHeight(data, measureText) };
  });
  const appHeights = appStations.map((station) =>
    computeLabelHeight(createNodeData('app-station', station, false, 'app'), measureText),
  );
  // The heads are below the turns of the pipes, also a head with a high label.
  const highestLabel = Math.max(0, ...heads.map(({ height }) => height), ...appHeights.slice(0, 1));
  const headY = bundleCount * PIPE_PITCH + Math.max(HEAD_SPACE, LINE_TURN + LABEL_SPACE + highestLabel / 2);
  const hub = createHub(hubId, hubName, topStations.length, bundleCount);
  const nodes: MetroStation[] = [hub];
  const unreachedCard = unreachedItem && createUnreachedCard(hub, unreachedItem);
  if (unreachedCard) nodes.push(unreachedCard);
  const edges: MetroPipe[] = [];

  // Draws the stations of a line or a branch, each with its open branch directly after it: the
  // keyboard moves through the map in the order of the tree. `firstPipe` comes to the first station.
  const drawStations = (
    stations: readonly PlacedStation[],
    x: number,
    line: MetroLine,
    isBranch: boolean,
    firstPipe: MetroPipe,
  ): void => {
    stations.forEach(({ station, data, y, height, branch }, index) => {
      const previous = stations[index - 1];
      nodes.push(createStation(station.id, data, x, y, height));
      edges.push(
        previous
          ? createPipe(previous.station.id, station.id, createStraightPoints(x, previous.y, y), line, isBranch)
          : firstPipe,
      );
      const firstOfBranch = branch?.stations[0];
      if (!branch || !firstOfBranch) return;
      const branchX = x + branch.column * COLUMN_WIDTH;
      const points: MetroPoint[] = [
        [x + BRANCH_START_X, y],
        [x + BRANCH_START_X, branch.pipeY - BRANCH_START_TURN],
        [x + BRANCH_START_X + BRANCH_START_TURN, branch.pipeY],
        [branchX - BRANCH_END_TURN, branch.pipeY],
        [branchX, branch.pipeY + BRANCH_END_TURN],
        [branchX, firstOfBranch.y],
      ];
      const branchPipe = createPipe(station.id, firstOfBranch.station.id, points, line, true);
      drawStations(branch.stations, branchX, line, true, branchPipe);
    });
  };
  // The pipe of the column `index` of the bundle: the lowest pipe turns down first, thus no pipes cross.
  const createBundlePipe = (target: string, index: number, x: number, line: MetroLine): MetroPipe => {
    const pipeY = (bundleCount - index - 0.5) * PIPE_PITCH;
    const points: MetroPoint[] = [
      [0, pipeY],
      [x - LINE_TURN, pipeY],
      [x, pipeY + LINE_TURN],
      [x, headY],
    ];
    return createPipe(hubId, target, points, line, false);
  };

  let x = unreachedCard
    ? unreachedCard.position.x + UNREACHED_CARD_WIDTH + UNREACHED_CARD_SPACE + LINE_TURN
    : FIRST_LINE_X;
  heads.forEach(({ station: head, data, height }, index) => {
    const line = index + 1;
    nodes.push(createStation(head.id, data, x, headY, height));
    edges.push(createBundlePipe(head.id, index, x, line));
    if (!data.isExpanded) {
      x += COLUMN_WIDTH;
      return;
    }
    const { stations, takenSpaces } = placeLine(
      head.children,
      line,
      tree,
      (firstHeight) => headY + Math.max(FIRST_STATION_SPACE, height / 2 + LABEL_SPACE + firstHeight / 2),
    );
    const [first] = stations;
    if (first) {
      const firstPipe = createPipe(head.id, first.station.id, createStraightPoints(x, headY, first.y), line, false);
      drawStations(stations, x, line, false, firstPipe);
    }
    x += COLUMN_WIDTH * (1 + Math.max(...takenSpaces.map((space) => space.column)));
  });
  const { stations: placedAppStations } = placeLine(appStations, 'app', tree, () => headY);
  const [firstAppStation] = placedAppStations;
  if (firstAppStation) {
    const firstPipe = createBundlePipe(firstAppStation.station.id, heads.length, x, 'app');
    drawStations(placedAppStations, x, 'app', false, firstPipe);
  }
  return { nodes, edges };
}

/**
 * The stations of a line or a branch, and the columns of their open branches. The branches go into
 * the first column where the branch, its own branches and its horizontal pipe touch nothing that is
 * already placed. The order is from the bottom to the top: each placed branch is below the horizontal
 * pipe of the next one, thus a free column always exists.
 */
function placeLine(
  lineStations: readonly MetroStationNode[],
  line: MetroLine,
  tree: PlacementTree,
  findFirstY: (labelHeight: number) => number,
): PlacedLine {
  const { expandedIds, measureText } = tree;
  const stations: PlacedStation[] = [];
  for (const station of lineStations) {
    const hasChildren = station.children.length > 0;
    const kind = findStationKind(station, line);
    const data = createNodeData(kind, station, hasChildren && expandedIds.has(station.id), line);
    const height = computeLabelHeight(data, measureText);
    const previous = stations[stations.length - 1];
    const y = previous
      ? previous.y +
        Math.max(STATION_SPACE, previous.height / 2 + LABEL_SPACE + height / 2) +
        (previous.data.isExpanded ? OPEN_INTERCHANGE_SPACE : 0)
      : findFirstY(height);
    stations.push({ station, data, y, height });
  }
  const takenSpaces: TakenSpace[] = stations.map(({ y, height }) => ({
    column: 0,
    top: y - height / 2 - LABEL_MARGIN,
    bottom: y + height / 2 + LABEL_MARGIN,
  }));
  const branchSpaces: TakenSpace[] = [];
  for (const station of [...stations].reverse()) {
    if (!station.data.isExpanded) continue;
    const pipeY = station.y + station.height / 2 + BRANCH_PIPE_SPACE;
    const branch = placeLine(station.station.children, line, tree, (height) =>
      Math.max(pipeY + BRANCH_STATION_SPACE, pipeY + BRANCH_LABEL_SPACE + height / 2),
    );
    const findSpaces = (column: number): TakenSpace[] => [
      ...branch.takenSpaces.map((space) => ({ ...space, column: space.column + column })),
      { column, top: pipeY - PIPE_MARGIN, bottom: pipeY + BRANCH_STATION_SPACE },
      ...Array.from({ length: column - 1 }, (_, index) => ({
        column: index + 1,
        top: pipeY - PIPE_MARGIN,
        bottom: pipeY + PIPE_MARGIN,
      })),
    ];
    let column = 1;
    while (hasOverlap(findSpaces(column), branchSpaces)) column += 1;
    branchSpaces.push(...findSpaces(column));
    station.branch = { stations: branch.stations, column, pipeY };
  }
  return { stations, takenSpaces: [...takenSpaces, ...branchSpaces] };
}

/**
 * The kind of a station below the hub that is not a head. A station with a `ref` is always a `station`: it is
 * an end station of the code on each line (qa of S71a).
 */
export function findStationKind(
  { children, ref }: Pick<MetroStationNode, 'children' | 'ref'>,
  line: MetroLine,
): Exclude<StationKind, 'hub' | 'head' | 'unreached'> {
  if (ref !== undefined) return 'station';
  if (line === 'app') return 'app-station';
  return children.length > 0 ? 'interchange' : 'station';
}

function hasOverlap(spaces: readonly TakenSpace[], takenSpaces: readonly TakenSpace[]): boolean {
  return spaces.some((space) =>
    takenSpaces.some((taken) => space.column === taken.column && space.top < taken.bottom && taken.top < space.bottom),
  );
}

function createHub(id: string, name: string, stationCount: number, bundleCount: number): MetroStation {
  const data: MetroStationData = {
    kind: 'hub',
    name,
    actionCount: stationCount,
    isExpanded: true,
    labelLeft: 0,
    labelWidth: 0,
    tags: [],
  };
  return {
    id,
    type: 'hub',
    position: { x: -HUB_WIDTH / 2, y: -HUB_PADDING },
    data,
    style: { width: HUB_WIDTH, height: Math.max(MIN_HUB_HEIGHT, bundleCount * PIPE_PITCH + 2 * HUB_PADDING) },
  };
}

/** The card of the functions that no code reaches, below the hub. */
function createUnreachedCard(hub: MetroStation, item: UnreachedItem): MetroStation {
  const tags = listFeatureTags(item);
  const data: MetroStationData = {
    kind: 'unreached',
    name: item.name,
    actionCount: 0,
    isExpanded: false,
    labelLeft: 0,
    labelWidth: 0,
    tags,
    feature: item,
    summary: item.summary,
  };
  return {
    id: item.id,
    type: 'unreached',
    position: { x: hub.position.x, y: hub.position.y + Number(hub.style?.height) + UNREACHED_CARD_SPACE },
    data,
    style: {
      width: UNREACHED_CARD_WIDTH,
      height: UNREACHED_CARD_HEIGHT + (tags.length > 0 ? UNREACHED_TAGS_HEIGHT : 0),
    },
  };
}

/** The data of a station of a feature or of a function. `ref` marks an end station of the code (S71a). */
export function createStationData(
  kind: Exclude<StationKind, 'hub' | 'unreached'>,
  item: StationItem,
  actionCount: number,
  isExpanded: boolean,
  line: MetroLine,
  ref?: string,
): MetroStationData {
  return {
    kind,
    name: item.name,
    line,
    actionCount,
    isExpanded,
    labelLeft: LABEL_SHAPES[kind].left,
    labelWidth: LABEL_SHAPES[kind].width,
    tags: listFeatureTags(item),
    feature: item,
    ...(ref !== undefined && { ref }),
  };
}

function createNodeData(
  kind: Exclude<StationKind, 'hub' | 'unreached'>,
  { item, children, ref }: MetroStationNode,
  isExpanded: boolean,
  line: MetroLine,
): MetroStationData {
  return createStationData(kind, item, children.length, isExpanded, line, ref);
}

/** A station box: the symbol is at `SYMBOL_X`, in the vertical middle, and the label is on its right. */
function createStation(id: string, data: MetroStationData, x: number, y: number, labelHeight: number): MetroStation {
  const height = Math.max(MIN_BOX_HEIGHT, labelHeight + 2 * BOX_PADDING);
  return {
    id,
    type: data.kind,
    position: { x: x - SYMBOL_X, y: y - height / 2 },
    data,
    style: { width: data.labelLeft + data.labelWidth + BOX_END, height },
  };
}

function createPipe(
  source: string,
  target: string,
  points: MetroPoint[],
  line: MetroLine,
  isBranch: boolean,
): MetroPipe {
  return { id: `${source}-${target}`, type: 'pipe', source, target, data: { points, line, isBranch } };
}

function createStraightPoints(x: number, top: number, bottom: number): MetroPoint[] {
  return [
    [x, top],
    [x, bottom],
  ];
}

/** The height of a label: the lines of the name, then the lines of the tags and the actions. */
function computeLabelHeight({ kind, name, tags, actionCount }: MetroStationData, measureText: MeasureText): number {
  const { width, font, lineHeight } = LABEL_SHAPES[kind];
  const nameLines = Math.min(
    MAX_NAME_LINES,
    countNameLines(name, width, (text) => measureText(text, font)),
  );
  return nameLines * lineHeight + countMetaLines(tags, actionCount, width) * META_LINE_HEIGHT;
}

/** The lines of a name: a word goes to a new line when the line is full, and a long word breaks. */
function countNameLines(name: string, width: number, measureWidth: (text: string) => number): number {
  let lines = 1;
  let line = '';
  for (const word of name.split(/\s+/)) {
    const lineWithWord = line === '' ? word : `${line} ${word}`;
    if (measureWidth(lineWithWord) <= width) {
      line = lineWithWord;
      continue;
    }
    if (line !== '') lines += 1;
    line = '';
    for (const character of word) {
      if (line !== '' && measureWidth(line + character) > width) {
        lines += 1;
        line = '';
      }
      line += character;
    }
  }
  return lines;
}

function countMetaLines(tags: readonly FeatureTag[], actionCount: number, width: number): number {
  const itemWidths = tags.map((tag) => measureTagWidth(tag, TAG_CHARACTER_WIDTH));
  if (actionCount > 0) itemWidths.push(`${formatActionCount(actionCount)} ▸`.length * ACTIONS_CHARACTER_WIDTH);
  let lines = 0;
  let usedWidth = width;
  for (const itemWidth of itemWidths) {
    if (usedWidth + META_SPACE + itemWidth > width) {
      lines += 1;
      usedWidth = itemWidth;
    } else {
      usedWidth += META_SPACE + itemWidth;
    }
  }
  return lines;
}

/** The path of a pipe as an SVG path: straight parts, with round corners. */
export function formatPipePath(points: readonly MetroPoint[]): string {
  const [first] = points;
  if (!first) return '';
  const commands = [`M${first.join(' ')}`];
  for (let index = 1; index < points.length; index += 1) {
    const corner = points[index] as MetroPoint;
    const before = points[index - 1] as MetroPoint;
    const after = points[index + 1];
    if (!after) {
      commands.push(`L${corner.join(' ')}`);
      continue;
    }
    const start = findPointTowards(corner, before);
    const end = findPointTowards(corner, after);
    commands.push(`L${start.join(' ')}`, `Q${corner.join(' ')} ${end.join(' ')}`);
  }
  return commands.join(' ');
}

/** The point at the corner radius from `corner` towards `other`, or in the middle of a short part. */
function findPointTowards(corner: MetroPoint, other: MetroPoint): MetroPoint {
  const length = Math.hypot(other[0] - corner[0], other[1] - corner[1]);
  if (length === 0) return corner;
  const ratio = Math.min(CORNER_RADIUS, length / 2) / length;
  return [corner[0] + (other[0] - corner[0]) * ratio, corner[1] + (other[1] - corner[1]) * ratio];
}

/** The ids of the pipes from the hub to a station. Each station has one pipe that comes to it. */
export function findPipeRoute(edges: readonly MetroPipe[], stationId: string | undefined): Set<string> {
  const pipeByTarget = new Map(edges.map((edge) => [edge.target, edge]));
  const route = new Set<string>();
  for (
    let pipe = stationId === undefined ? undefined : pipeByTarget.get(stationId);
    pipe;
    pipe = pipeByTarget.get(pipe.source)
  ) {
    route.add(pipe.id);
  }
  return route;
}

/**
 * The stations that are open when a map opens: each line, and the branches above a new, changed or
 * edited feature (S24).
 */
export function findFirstOpenStations(features: readonly FeatureListItem[]): Set<string> {
  const childrenById = groupChildren(features);
  const lineIds = (childrenById.get(undefined) ?? [])
    .filter((feature) => (childrenById.get(feature.id) ?? []).length > 0)
    .map((feature) => feature.id);
  const groupsAbove = findGroupsAbove(
    features,
    (feature) => feature.change !== undefined || feature.editedFiles !== undefined,
  );
  return new Set([...lineIds, ...groupsAbove]);
}

/** The count of the hub: «12 features», or «3 calls». */
export function formatHubCount(count: number, words: MetroWords): string {
  return `${count} ${words.hubItem}${count === 1 ? '' : 's'}`;
}

/** The text of a station for a screen reader: its name, its marks, its line and the state of its actions. */
export function formatStationLabel(data: MetroStationData, words: MetroWords = FEATURE_WORDS): string {
  const { kind, name, line, actionCount, isExpanded, tags, summary } = data;
  if (kind === 'hub') return `${name}, ${formatHubCount(actionCount, words)}`;
  const marks = tags.map((tag) => tag.word);
  if (kind === 'unreached') return formatUnreachedLabel(summary ?? '', marks);
  const lineText = line === undefined || line === 'app' ? [] : [`line ${line}`];
  const actions =
    actionCount === 0
      ? `no ${words.action}s`
      : `${formatActionCount(actionCount, words.action)}, ${isExpanded ? 'open' : 'closed'}`;
  return [name, ...marks, ...lineText, actions].join(', ');
}

/** The class of the color of a line: 1 to `LINE_COLORS`, or `app`. */
export function formatLineClass(line: MetroLine | undefined): string {
  if (line === undefined || line === 'app') return 'metro-line--app';
  return `metro-line--${((line - 1) % LINE_COLORS) + 1}`;
}
