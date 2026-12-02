import { groupChildren } from './group-features.ts';
import { createStationData, type MetroLine, type MetroStationData } from './layout-metro-map.ts';
import type { FeatureListItem } from './list-features.ts';

/** A part of a pipe at the left of a row: from the top to the symbol, and from the symbol to the bottom. */
export interface RowPipe {
  /** The column of the pipe: 0 for the line, 1 for a branch, 2 for a branch of a branch. */
  column: number;
  hasTop: boolean;
  hasBottom: boolean;
}

/** A row of the list of a narrow screen: a station, and the pipes at its left. */
export interface MetroRow {
  feature: FeatureListItem;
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
 * line of the top features without actions. The actions of a feature are visible when `expandedIds`
 * has it. The stations of a line are in column 0, and each branch is one column more to the right.
 */
export function listMetroRows(features: readonly FeatureListItem[], expandedIds: ReadonlySet<string>): MetroLineRows[] {
  const childrenById = groupChildren(features);
  const childrenOf = (feature: FeatureListItem): FeatureListItem[] => childrenById.get(feature.id) ?? [];
  const topFeatures = childrenById.get(undefined) ?? [];
  const isLineFeature = (feature: FeatureListItem): boolean => childrenOf(feature).length > 0;

  // The rows of the stations of a line or a branch. `continuedColumns` are the columns at the left
  // whose pipe goes on below these rows.
  const listStationRows = (
    stations: readonly FeatureListItem[],
    line: MetroLine,
    column: number,
    continuedColumns: readonly number[],
  ): MetroRow[] =>
    stations.flatMap((feature, index) => {
      const actions = childrenOf(feature);
      const isExpanded = actions.length > 0 && expandedIds.has(feature.id);
      const kind = line === 'app' ? 'app-station' : actions.length > 0 ? 'interchange' : 'station';
      const isLast = index === stations.length - 1;
      const isBranchStart = column > 0 && index === 0;
      // The app line starts at its first station. A line starts at its head: a pipe comes to its first station.
      const isLineStart = line === 'app' && index === 0;
      const row: MetroRow = {
        feature,
        data: createStationData(kind, feature, actions.length, isExpanded, line),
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

  const lines = topFeatures.filter(isLineFeature).map((feature, index): MetroLineRows => {
    const line = index + 1;
    const actions = childrenOf(feature);
    const isExpanded = expandedIds.has(feature.id);
    const head: MetroRow = {
      feature,
      data: createStationData('head', feature, actions.length, isExpanded, line),
      column: 0,
      pipes: [{ column: 0, hasTop: false, hasBottom: isExpanded }],
      isBranchStart: false,
    };
    return { line, rows: isExpanded ? [head, ...listStationRows(actions, line, 0, [])] : [head] };
  });
  const appFeatures = topFeatures.filter((feature) => !isLineFeature(feature));
  if (appFeatures.length === 0) return lines;
  return [...lines, { line: 'app', rows: listStationRows(appFeatures, 'app', 0, []) }];
}
