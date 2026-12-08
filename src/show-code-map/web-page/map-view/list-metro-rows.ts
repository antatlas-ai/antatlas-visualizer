import {
  createStationData,
  findStationKind,
  type MetroLine,
  type MetroStationData,
  type MetroStationNode,
} from './layout-metro-map.ts';

/** A part of a pipe at the left of a row: from the top to the symbol, and from the symbol to the bottom. */
export interface RowPipe {
  /** The column of the pipe: 0 for the line, 1 for a branch, 2 for a branch of a branch. */
  column: number;
  hasTop: boolean;
  hasBottom: boolean;
}

/** A row of the list of a narrow screen: a station, and the pipes at its left. */
export interface MetroRow {
  /** A feature of «Feature tree», or a function of «Code calls» (S71b). */
  station: MetroStationNode;
  data: MetroStationData;
  /** The column of the symbol. */
  column: number;
  pipes: RowPipe[];
  /** The row is the first station of a branch: its pipe comes from the column at the left. */
  isBranchStart: boolean;
}

/** The rows of a line. */
export interface MetroLineRows {
  line: MetroLine;
  rows: MetroRow[];
}

/** The space between two columns, and the most space that all of the columns take. */
const COLUMN_WIDTH = 20;
const MAX_INDENT = 120;

/** The space between two columns: deep branches are nearer to each other, thus the names keep their space. */
export function findColumnWidth(lines: readonly MetroLineRows[]): number {
  const lastColumn = Math.max(1, ...lines.flatMap(({ rows }) => rows.map((row) => row.column)));
  return Math.min(COLUMN_WIDTH, MAX_INDENT / lastColumn);
}

/** The level of a row in the tree of the features, for a screen reader: 1 for a feature at the top. */
export function findRowLevel({ data, column }: MetroRow): number {
  return data.kind === 'head' || data.kind === 'app-station' ? 1 : column + 2;
}

/**
 * The metro map as a list, for a narrow screen (S37b): the lines in the order of the map, then the
 * line of the top stations without actions. The actions of a station are visible when `expandedIds`
 * has it. The stations of a line are in column 0, and each branch is one column more to the right.
 * The stations are the features of «Feature tree» or the functions of «Code calls» (S71b).
 */
export function listMetroRows(
  topStations: readonly MetroStationNode[],
  expandedIds: ReadonlySet<string>,
): MetroLineRows[] {
  const isLineStation = (station: MetroStationNode): boolean => station.children.length > 0;

  // The rows of the stations of a line or a branch. `continuedColumns` are the columns at the left
  // whose pipe goes on below these rows.
  const listStationRows = (
    stations: readonly MetroStationNode[],
    line: MetroLine,
    column: number,
    continuedColumns: readonly number[],
  ): MetroRow[] =>
    stations.flatMap((station, index) => {
      const actions = station.children;
      const isExpanded = actions.length > 0 && expandedIds.has(station.id);
      const kind = findStationKind(station, line);
      const isLast = index === stations.length - 1;
      const isBranchStart = column > 0 && index === 0;
      // The app line starts at its first station. A line starts at its head: a pipe comes to its first station.
      const isLineStart = line === 'app' && index === 0;
      const row: MetroRow = {
        station,
        data: createStationData(kind, station.item, actions.length, isExpanded, line, station.ref),
        column,
        pipes: [
          ...continuedColumns.map((continued) => ({ column: continued, hasTop: true, hasBottom: true })),
          // The pipe of an open interchange goes down to its branch, also at the last station.
          { column, hasTop: !isBranchStart && !isLineStart, hasBottom: !isLast || isExpanded },
        ],
        isBranchStart,
      };
      if (!isExpanded) return [row];
      const columnsBelow = isLast ? continuedColumns : [...continuedColumns, column];
      return [row, ...listStationRows(actions, line, column + 1, columnsBelow)];
    });

  const lines = topStations.filter(isLineStation).map((station, index): MetroLineRows => {
    const line = index + 1;
    const actions = station.children;
    const isExpanded = expandedIds.has(station.id);
    const head: MetroRow = {
      station,
      data: createStationData('head', station.item, actions.length, isExpanded, line),
      column: 0,
      pipes: [{ column: 0, hasTop: false, hasBottom: isExpanded }],
      isBranchStart: false,
    };
    return { line, rows: isExpanded ? [head, ...listStationRows(actions, line, 0, [])] : [head] };
  });
  const appStations = topStations.filter((station) => !isLineStation(station));
  if (appStations.length === 0) return lines;
  return [...lines, { line: 'app', rows: listStationRows(appStations, 'app', 0, []) }];
}
