import type { CodeConnections, CodePart, PartConnection } from './list-module-connections.ts';

// The layout of the theme «Code connections» (S74c): the modules (or the files of an opened module) are stations
// in three horizontal bands from the top to the bottom: «Entry», «Features», «Shared code». The role of a station
// comes from the calls, not from the folder names (`findStationRoles`). In a band, the order of the stations is
// stable: the layout does not change when the user hovers or selects. A band with many stations wraps into more
// rows. The pipes from the entry are not drawn: the called stations count the calls from the entry.

/** The box of a station, and the space between the centers of two stations of a row. */
export const STATION_WIDTH = 200;
export const STATION_HEIGHT = 64;
export const COLUMN_WIDTH = 240;
/** The most stations in one row of a band. */
export const MAX_ROW_LENGTH = 6;
/** The space between two rows of a band, and between two bands. */
const ROW_GAP = 96;
const BAND_GAP = 72;
/** The space above the first row of a band for its title, and below its last row. */
const BAND_TITLE_HEIGHT = 40;
const BAND_BOTTOM_SPACE = 20;
/** The thinnest and the widest pipe. */
const MIN_PIPE_WIDTH = 3;
const MAX_PIPE_WIDTH = 12;

/** The role of a station: the entry, a feature, or code that the features share. */
export type StationRole = 'entry' | 'feature' | 'shared';

/** The bands from the top to the bottom, with their titles. */
export const BANDS: readonly { role: StationRole; title: string }[] = [
  { role: 'entry', title: 'Entry' },
  { role: 'feature', title: 'Features' },
  { role: 'shared', title: 'Shared code' },
];

/** The title of the band of a role: «Entry», «Features» or «Shared code». */
export function findBandTitle(role: StationRole): string {
  return BANDS.find((band) => band.role === role)?.title ?? role;
}

export type ConnectionPoint = readonly [x: number, y: number];

/** A module or a file on the map. */
export interface ConnectionStation {
  part: CodePart;
  role: StationRole;
  /** The row of the station on the whole map, from the top. */
  row: number;
  /** The center of the box of the station. */
  x: number;
  y: number;
  /** The calls to the station from other stations (the entry too), and from the station to other stations. */
  callsIn: number;
  callsOut: number;
  /** The calls from the entry to the station: the map shows them with the mark ▶, not with a pipe. */
  entryCalls: number;
}

/** A connection on the map: a curve from the edge of the caller box to the edge of the called box. */
export interface ConnectionPipe extends PartConnection {
  id: string;
  /** The SVG path of the curve. */
  path: string;
  /** The place of the call count: the middle of the curve. */
  labelPoint: ConnectionPoint;
  /** The width of the pipe: it grows with the call count. */
  width: number;
  /** A pipe from a feature to a feature: the main signal, in the accent color with its call count. */
  isMain: boolean;
  /** The called station also reaches the caller: the pipe is in a cycle, and it is dashed. */
  isCycle: boolean;
}

/** The area of a band behind its stations. */
export interface ConnectionBand {
  role: StationRole;
  title: string;
  top: number;
  height: number;
}

export interface ConnectionMapLayout {
  stations: ConnectionStation[];
  pipes: ConnectionPipe[];
  bands: ConnectionBand[];
  /** The width of the widest row: the bands are as wide as it. */
  width: number;
}

/**
 * The role of each part. «Entry»: a part in `startPaths` (the entry files and their modules) that no other part
 * calls. «Shared code»: a part
 * that 2 or more parts other than the entry call, and that calls only shared parts; the walk goes from the bottom
 * up until no part changes. Each other part: «Features». An outside part of an opened module keeps its role from
 * `outsideRoles` (the roles of the modules).
 */
export function findStationRoles(
  { parts, connections }: CodeConnections,
  startPaths: readonly string[],
  outsideRoles: ReadonlyMap<string, StationRole> = new Map(),
): Map<string, StationRole> {
  // A start part that another part calls is not the entry: for example the module of the page, which `bin` starts.
  const calledByOthers = new Set(connections.map(({ to }) => to));
  const starts = new Set(startPaths.filter((path) => !calledByOthers.has(path)));
  const roles = new Map<string, StationRole>();
  for (const { path, isOutside } of parts) {
    const fixedRole = isOutside ? outsideRoles.get(path) : undefined;
    roles.set(path, fixedRole ?? (starts.has(path) ? 'entry' : 'feature'));
  }
  const calledPaths = listCalledPaths(connections);
  const callerPaths = new Map<string, Set<string>>();
  for (const { from, to } of connections) {
    if (roles.get(from) === 'entry') continue;
    callerPaths.set(to, (callerPaths.get(to) ?? new Set()).add(from));
  }
  const isFree = (part: CodePart): boolean => !part.isOutside || !outsideRoles.has(part.path);
  let isChanged = true;
  while (isChanged) {
    isChanged = false;
    for (const part of parts) {
      if (roles.get(part.path) !== 'feature' || !isFree(part)) continue;
      const callerCount = callerPaths.get(part.path)?.size ?? 0;
      const callsOnlyShared = (calledPaths.get(part.path) ?? []).every((called) => roles.get(called) === 'shared');
      if (callerCount < 2 || !callsOnlyShared) continue;
      roles.set(part.path, 'shared');
      isChanged = true;
    }
  }
  return roles;
}

/**
 * The stations, the pipes and the bands of «Code connections». `startPaths` are the entry files and their modules.
 * `outsideRoles` gives the roles of the outside modules of an opened module.
 */
export function layoutConnectionMap(
  connections: CodeConnections,
  startPaths: readonly string[],
  outsideRoles?: ReadonlyMap<string, StationRole>,
): ConnectionMapLayout {
  const roles = findStationRoles(connections, startPaths, outsideRoles);
  const calledPaths = listCalledPaths(connections.connections);
  const callsIn = new Map<string, number>();
  const callsOut = new Map<string, number>();
  const entryCalls = new Map<string, number>();
  for (const { from, to, callCount } of connections.connections) {
    callsOut.set(from, (callsOut.get(from) ?? 0) + callCount);
    callsIn.set(to, (callsIn.get(to) ?? 0) + callCount);
    if (roles.get(from) === 'entry') entryCalls.set(to, (entryCalls.get(to) ?? 0) + callCount);
  }
  const bandParts = BANDS.map(({ role, title }) => {
    const parts = connections.parts.filter(({ path }) => roles.get(path) === role);
    return { role, title, parts: role === 'shared' ? orderSharedParts(parts, calledPaths) : parts };
  }).filter(({ parts }) => parts.length > 0);
  const widestRow = Math.max(1, ...bandParts.map(({ parts }) => Math.min(parts.length, MAX_ROW_LENGTH)));
  const hasStaggeredRow = bandParts.some(({ parts }) => parts.length > MAX_ROW_LENGTH);
  const width = (widestRow - 1 + (hasStaggeredRow ? 0.5 : 0)) * COLUMN_WIDTH + STATION_WIDTH;
  const stations: ConnectionStation[] = [];
  const bands: ConnectionBand[] = [];
  /** The top of each row of the map, from the top. */
  const rowTops: number[] = [];
  let top = 0;
  for (const { role, title, parts } of bandParts) {
    let rowTop = top + BAND_TITLE_HEIGHT;
    const rows = splitIntoRows(parts);
    rows.forEach((rowParts, bandRow) => {
      // A next row of a band moves by half a column: a pipe from the row above goes down between its boxes.
      const shift = (widestRow - rowParts.length) / 2 + (bandRow % 2 === 1 ? 0.5 : 0);
      rowParts.forEach((part, column) => {
        stations.push({
          part,
          role,
          row: rowTops.length,
          x: STATION_WIDTH / 2 + (shift + column) * COLUMN_WIDTH,
          y: rowTop + STATION_HEIGHT / 2,
          callsIn: callsIn.get(part.path) ?? 0,
          callsOut: callsOut.get(part.path) ?? 0,
          entryCalls: entryCalls.get(part.path) ?? 0,
        });
      });
      rowTops.push(rowTop);
      rowTop += STATION_HEIGHT + ROW_GAP;
    });
    const bottom = rowTop - ROW_GAP + BAND_BOTTOM_SPACE;
    bands.push({ role, title, top, height: bottom - top });
    top = bottom + BAND_GAP;
  }
  const stationByPath = new Map(stations.map((station) => [station.part.path, station] as const));
  const pipes = connections.connections.flatMap((connection): ConnectionPipe[] => {
    const from = stationByPath.get(connection.from);
    const to = stationByPath.get(connection.to);
    if (!from || !to || from.role === 'entry') return [];
    const isMain = from.role === 'feature' && to.role === 'feature';
    const { path, labelPoint } = drawPipe(from, to, rowTops);
    return [
      {
        ...connection,
        id: `${connection.from} → ${connection.to}`,
        path,
        labelPoint,
        width: isMain ? findPipeWidth(connection.callCount) : findQuietPipeWidth(connection.callCount),
        isMain,
        isCycle: canReach(calledPaths, connection.to, connection.from),
      },
    ];
  });
  return { stations, pipes, bands, width };
}

/** The width of a main pipe: 4.5 px for one call, 1.5 px more for each doubling of the calls, at most 12 px. */
export function findPipeWidth(callCount: number): number {
  const width = MIN_PIPE_WIDTH + Math.log2(callCount + 1) * 1.5;
  return Math.min(MAX_PIPE_WIDTH, Math.round(width * 2) / 2);
}

/** The width of a pipe that is not a main pipe: thin, 1.5 px or more, and it also grows with the calls. */
export function findQuietPipeWidth(callCount: number): number {
  return Math.max(1.5, Math.round(findPipeWidth(callCount) * 0.4 * 2) / 2);
}

/**
 * The name of a station: a file of the opened module without the folder of the module, or the path of a module
 * without the prefix `src/`.
 */
export function formatStationName(path: string, openedModule: string | undefined): string {
  const folder = openedModule === undefined || openedModule === '.' ? '' : `${openedModule}/`;
  if (folder !== '' && path.startsWith(folder)) return path.slice(folder.length);
  return path.startsWith('src/') && path.length > 'src/'.length ? path.slice('src/'.length) : path;
}

/** A count and its word: «1 file», «2 files». */
export function formatCount(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

export function listCalledPaths(connections: readonly PartConnection[]): Map<string, string[]> {
  const calledPaths = new Map<string, string[]>();
  for (const { from, to } of connections) calledPaths.set(from, [...(calledPaths.get(from) ?? []), to]);
  return calledPaths;
}

/**
 * The shared parts in the order of their height: a part that calls another shared part is to the left of it, so a
 * pipe in the band goes to the right. Parts of the same height keep the order of their paths.
 */
function orderSharedParts(parts: readonly CodePart[], calledPaths: ReadonlyMap<string, readonly string[]>): CodePart[] {
  const paths = new Set(parts.map(({ path }) => path));
  const heights = new Map<string, number>();
  const findHeight = (path: string): number => {
    const known = heights.get(path);
    if (known !== undefined) return known;
    heights.set(path, 0);
    const called = (calledPaths.get(path) ?? []).filter((calledPath) => paths.has(calledPath));
    const height = called.length === 0 ? 0 : 1 + Math.max(...called.map(findHeight));
    heights.set(path, height);
    return height;
  };
  return parts
    .map((part, index) => ({ part, index, height: findHeight(part.path) }))
    .sort((first, second) => second.height - first.height || first.index - second.index)
    .map(({ part }) => part);
}

function splitIntoRows(parts: readonly CodePart[]): CodePart[][] {
  const rows: CodePart[][] = [];
  for (let index = 0; index < parts.length; index += MAX_ROW_LENGTH) {
    rows.push(parts.slice(index, index + MAX_ROW_LENGTH));
  }
  return rows;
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

/**
 * A pipe from the edge of one box to the edge of the other box. To a lower row: from the bottom of the caller
 * straight down to the gap above the row of the called station, then a curve to its top. To an upper row: the
 * same, upward. In one row: an arc below the row, from the bottom of the caller to the bottom of the called station.
 */
function drawPipe(from: ConnectionStation, to: ConnectionStation, rowTops: readonly number[]): Curve {
  const half = STATION_HEIGHT / 2;
  if (from.row === to.row) {
    const depth = Math.min(ROW_GAP * 0.6, 24 + (12 * Math.abs(to.x - from.x)) / COLUMN_WIDTH);
    const bottom = from.y + half;
    return drawBezier([from.x, bottom], [from.x, bottom + depth], [to.x, bottom + depth], [to.x, bottom]);
  }
  if (to.row > from.row) {
    const turn = (rowTops[to.row - 1] ?? 0) + STATION_HEIGHT;
    return drawBend([from.x, from.y + half], turn, [to.x, to.y - half]);
  }
  const turn = rowTops[to.row + 1] ?? 0;
  return drawBend([from.x, from.y - half], turn, [to.x, to.y + half]);
}

/** A straight line from `start` to the height `turn`, then a curve to `end`. */
function drawBend(start: ConnectionPoint, turn: number, end: ConnectionPoint): Curve {
  const middle = (turn + end[1]) / 2;
  const curve = drawBezier([start[0], turn], [start[0], middle], [end[0], middle], end);
  if (turn === start[1]) return curve;
  const bend = curve.path.slice(curve.path.indexOf('C'));
  return { ...curve, path: `M${start.join(' ')} L${start[0]} ${turn} ${bend}` };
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
