import type { CodeConnections, CodePart, PartConnection } from './list-module-connections.ts';

// The layout of the theme «Code connections» (S74b): a metro map of the modules, without ELK. A module (or a file of
// an opened module) is a station. The column of a station is its depth from the start stations along the shortest
// path of the calls. The stations that no path reaches go into the last column. In a column, the order of the
// stations is the order of their paths: the layout does not change when the user hovers or selects.

/** The space between two columns, and between two stations of a column. */
export const COLUMN_WIDTH = 300;
export const ROW_HEIGHT = 110;
/** The thinnest and the widest pipe. */
const MIN_PIPE_WIDTH = 3;
const MAX_PIPE_WIDTH = 12;

export type ConnectionPoint = readonly [x: number, y: number];

/** A module or a file on the map. */
export interface ConnectionStation {
  part: CodePart;
  column: number;
  row: number;
  /** The center of the symbol of the station. */
  x: number;
  y: number;
  /** The line color of the station: 1 for the first part, 2 for the next one. */
  line: number;
  /** The calls to the station from other stations, and from the station to other stations. */
  callsIn: number;
  callsOut: number;
}

/** A connection on the map: a metro curve from the caller to the called station. */
export interface ConnectionPipe extends PartConnection {
  id: string;
  /** The SVG path of the curve. */
  path: string;
  /** The place of the call count: the middle of the curve. */
  labelPoint: ConnectionPoint;
  /** The width of the pipe: it grows with the call count. */
  width: number;
  /** The called station is not in a later column: the pipe is an arc. */
  isBack: boolean;
  /** The called station also reaches the caller: the pipe is in a cycle, and it is dashed. */
  isCycle: boolean;
  /** The line color of the caller. */
  line: number;
}

export interface ConnectionMapLayout {
  stations: ConnectionStation[];
  pipes: ConnectionPipe[];
}

/**
 * The stations and the pipes of «Code connections». `startPaths` are the stations of column 0: the module of the
 * entry file. Without one of them in the parts, the stations that no other station calls start the map.
 */
export function layoutConnectionMap(
  { parts, connections }: CodeConnections,
  startPaths: readonly string[],
): ConnectionMapLayout {
  const calledPaths = listCalledPaths(connections);
  const columnByPath = findColumns(parts, calledPaths, startPaths);
  const rowCounts = new Map<number, number>();
  const callsIn = new Map<string, number>();
  const callsOut = new Map<string, number>();
  for (const { from, to, callCount } of connections) {
    callsOut.set(from, (callsOut.get(from) ?? 0) + callCount);
    callsIn.set(to, (callsIn.get(to) ?? 0) + callCount);
  }
  const stations = parts.map((part, index): ConnectionStation => {
    const column = columnByPath.get(part.path) ?? 0;
    const row = rowCounts.get(column) ?? 0;
    rowCounts.set(column, row + 1);
    return {
      part,
      column,
      row,
      x: column * COLUMN_WIDTH,
      y: row * ROW_HEIGHT,
      line: index + 1,
      callsIn: callsIn.get(part.path) ?? 0,
      callsOut: callsOut.get(part.path) ?? 0,
    };
  });
  const stationByPath = new Map(stations.map((station) => [station.part.path, station] as const));
  const pipes = connections.flatMap((connection): ConnectionPipe[] => {
    const from = stationByPath.get(connection.from);
    const to = stationByPath.get(connection.to);
    if (!from || !to) return [];
    const isBack = to.column <= from.column;
    const { path, labelPoint } = isBack ? drawArc(from, to) : drawCurve(from, to);
    return [
      {
        ...connection,
        id: `${connection.from} → ${connection.to}`,
        path,
        labelPoint,
        width: findPipeWidth(connection.callCount),
        isBack,
        isCycle: canReach(calledPaths, connection.to, connection.from),
        line: from.line,
      },
    ];
  });
  return { stations, pipes };
}

/** The width of a pipe: 4.5 px for one call, 1.5 px more for each doubling of the calls, at most 12 px. */
export function findPipeWidth(callCount: number): number {
  const width = MIN_PIPE_WIDTH + Math.log2(callCount + 1) * 1.5;
  return Math.min(MAX_PIPE_WIDTH, Math.round(width * 2) / 2);
}

/** The name of a station: a file of the opened module without the folder of the module, or the path of a module. */
export function formatStationName(path: string, openedModule: string | undefined): string {
  if (openedModule === undefined) return path;
  const folder = openedModule === '.' ? '' : `${openedModule}/`;
  return path.startsWith(folder) ? path.slice(folder.length) : path;
}

/** A count and its word: «1 file», «2 files». */
export function formatCount(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function listCalledPaths(connections: readonly PartConnection[]): Map<string, string[]> {
  const calledPaths = new Map<string, string[]>();
  for (const { from, to } of connections) calledPaths.set(from, [...(calledPaths.get(from) ?? []), to]);
  return calledPaths;
}

/** The depth of each part from the start parts, by a walk in breadth. The parts that the walk misses are last. */
function findColumns(
  parts: readonly CodePart[],
  calledPaths: ReadonlyMap<string, readonly string[]>,
  startPaths: readonly string[],
): Map<string, number> {
  const paths = new Set(parts.map(({ path }) => path));
  const isCalled = new Set([...calledPaths.values()].flat());
  let starts = startPaths.filter((path) => paths.has(path));
  if (starts.length === 0) starts = [...paths].filter((path) => !isCalled.has(path));
  if (starts.length === 0) starts = [...paths].slice(0, 1);
  const columnByPath = new Map<string, number>(starts.map((path) => [path, 0]));
  const queue = [...starts];
  for (let index = 0; index < queue.length; index += 1) {
    const path = queue[index] as string;
    const column = (columnByPath.get(path) ?? 0) + 1;
    for (const called of calledPaths.get(path) ?? []) {
      if (columnByPath.has(called) || !paths.has(called)) continue;
      columnByPath.set(called, column);
      queue.push(called);
    }
  }
  const lastColumn = Math.max(...columnByPath.values()) + 1;
  for (const path of paths) if (!columnByPath.has(path)) columnByPath.set(path, lastColumn);
  return columnByPath;
}

/** The part `to` reaches the part `from` along the calls. */
function canReach(calledPaths: ReadonlyMap<string, readonly string[]>, from: string, to: string): boolean {
  const seen = new Set([from]);
  const queue = [from];
  for (let index = 0; index < queue.length; index += 1) {
    for (const called of calledPaths.get(queue[index] as string) ?? []) {
      if (called === to) return true;
      if (seen.has(called)) continue;
      seen.add(called);
      queue.push(called);
    }
  }
  return false;
}

interface Curve {
  path: string;
  labelPoint: ConnectionPoint;
}

/** A pipe to a later column: it leaves the caller to the right and comes to the called station from the left. */
function drawCurve(from: ConnectionStation, to: ConnectionStation): Curve {
  const bend = (to.x - from.x) / 2;
  return drawBezier([from.x, from.y], [from.x + bend, from.y], [to.x - bend, to.y], [to.x, to.y]);
}

/**
 * A pipe to the same column or to an earlier column: an arc. In one column, the arc goes out to the right of the
 * column. To an earlier column, the arc goes above the two stations.
 */
function drawArc(from: ConnectionStation, to: ConnectionStation): Curve {
  if (from.column === to.column) {
    const reach = Math.min(70 + 20 * Math.abs(from.row - to.row), COLUMN_WIDTH / 2);
    return drawBezier([from.x, from.y], [from.x + reach, from.y], [to.x + reach, to.y], [to.x, to.y]);
  }
  const top = Math.min(from.y, to.y) - 60 - 20 * (from.column - to.column);
  return drawBezier([from.x, from.y], [from.x + 90, top], [to.x - 90, top], [to.x, to.y]);
}

function drawBezier(
  start: ConnectionPoint,
  first: ConnectionPoint,
  second: ConnectionPoint,
  end: ConnectionPoint,
): Curve {
  const middle = (axis: 0 | 1): number => (start[axis] + 3 * first[axis] + 3 * second[axis] + end[axis]) / 8;
  return {
    path: `M${start.join(' ')} C${first.join(' ')} ${second.join(' ')} ${end.join(' ')}`,
    labelPoint: [middle(0), middle(1)],
  };
}
