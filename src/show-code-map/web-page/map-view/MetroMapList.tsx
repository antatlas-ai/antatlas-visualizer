import { type CSSProperties, useMemo } from 'react';
import { findFirstSentence } from '../../../code-map-contract/find-first-sentence.ts';
import type { UnreachedItem } from './add-unreached-branch.ts';
import { FeatureTags } from './FeatureTags.tsx';
import type { SearchLight } from './find-search-lights.ts';
import { formatSearchLightClass } from './find-searched-features.ts';
import { formatHubCount, formatLineClass, type MetroStationNode, type MetroWords } from './layout-metro-map.ts';
import { formatActionCount, listFeatureTags } from './list-feature-tags.ts';
import { findColumnWidth, findRowLevel, listMetroRows, type MetroLineRows, type MetroRow } from './list-metro-rows.ts';
import { type BranchStationMark, type MarkedBranch, markBranchStation } from './mark-feature-branch.ts';
import { StationSymbol } from './StationSymbol.tsx';
import { TestFileNames } from './TestFileNames.tsx';
import type { FitRequest } from './use-feature-view.ts';
import { useListScroll } from './use-list-scroll.ts';

interface Props {
  /** The tree of the stations: the features, or the functions of «Code calls» (S71b). */
  stations: readonly MetroStationNode[];
  hubName: string;
  /** The words of the counts: features and actions, or calls. */
  words: MetroWords;
  expandedIds: ReadonlySet<string>;
  selectedId: string | undefined;
  /** «Code calls»: the branch of the selected feature and the code that it also uses get their marks (S72). */
  branch?: MarkedBranch | undefined;
  /** The violet light of the searches of the agents, by the id of a station (S31b). */
  searchLights: ReadonlyMap<string, SearchLight>;
  /** Scroll to the row of this station. */
  fit?: FitRequest | undefined;
  /** The functions that no code reaches: their card is the last row (S40c). Absent: no card. */
  unreachedItem: UnreachedItem | undefined;
  /** A click on a row: select the station, and open or close its actions. */
  onStationSelect: (stationId: string) => void;
  /** A click on the last row: «Code calls» shows the functions that no code reaches. Absent: it is not a button. */
  onUnreachedSelect?: (() => void) | undefined;
}

/** The x of the pipe of column 0. */
const FIRST_COLUMN_X = 20;
/** The space from the pipe to the text: the capsule of an interchange is wider than the other symbols. */
const LABEL_SPACE = 24;
const INTERCHANGE_LABEL_SPACE = 34;

// The themes «Feature tree» and «Code calls» on a narrow screen (S37b, S55, S71b): the metro map as a list, with the
// pipes and the symbols of the stations at the left. Each row is a button: a click selects the station, and opens
// or closes its actions.
export function MetroMapList({
  stations,
  hubName,
  words,
  expandedIds,
  selectedId,
  branch,
  searchLights,
  fit,
  unreachedItem,
  onStationSelect,
  onUnreachedSelect,
}: Props) {
  const lines = useMemo(() => listMetroRows(stations, expandedIds), [stations, expandedIds]);
  const listElement = useListScroll(fit);
  const topCount = useMemo(() => countTopStations(lines), [lines]);
  const columnWidth = useMemo(() => findColumnWidth(lines), [lines]);
  const unreachedClassName = `metro-unreached metro-unreached--row${unreachedItem?.editedFiles ? ' metro-unreached--edited' : ''}`;
  const unreachedContent = unreachedItem && (
    <>
      <span className="metro-unreached__name">{unreachedItem.name}</span>
      <span className="metro-unreached__summary">{unreachedItem.summary}</span>
      {unreachedItem.editedFiles && (
        <span className="metro-station__meta">
          <FeatureTags tags={listFeatureTags(unreachedItem)} />
        </span>
      )}
    </>
  );
  return (
    <div className="metro-list" ref={listElement}>
      <p className="metro-list__hub">
        <span className="metro-hub__name">{hubName}</span>
        <span className="metro-hub__count">{formatHubCount(topCount, words)}</span>
      </p>
      {lines.map(({ line, rows }) => (
        <ul
          key={line}
          className={`metro-list__line ${formatLineClass(line)}`}
          aria-label={line === 'app' ? `The stations without ${words.action}s` : `Line ${line}`}
        >
          {rows.map((row) => (
            <li key={row.station.id} data-feature-id={row.station.id}>
              <MetroListRow
                row={row}
                words={words}
                columnWidth={columnWidth}
                isSelected={row.station.id === selectedId}
                branchMark={markBranchStation(branch, row.station.id)}
                searchLight={searchLights.get(row.station.id)}
                onStationSelect={onStationSelect}
              />
            </li>
          ))}
        </ul>
      ))}
      {unreachedContent &&
        (onUnreachedSelect ? (
          <button type="button" className={unreachedClassName} onClick={onUnreachedSelect}>
            {unreachedContent}
          </button>
        ) : (
          <p className={unreachedClassName}>{unreachedContent}</p>
        ))}
    </div>
  );
}

interface RowProps {
  row: MetroRow;
  words: MetroWords;
  /** The space between two columns. */
  columnWidth: number;
  isSelected: boolean;
  /** The mark of the branch of the selected feature (S72). */
  branchMark: BranchStationMark | undefined;
  searchLight: SearchLight | undefined;
  onStationSelect: (stationId: string) => void;
}

function MetroListRow({ row, words, columnWidth, isSelected, branchMark, searchLight, onStationSelect }: RowProps) {
  const { station, data } = row;
  const { item } = station;
  const symbolX = findColumnX(row.column, columnWidth);
  const labelLeft = symbolX + (data.kind === 'interchange' ? INTERCHANGE_LABEL_SPACE : LABEL_SPACE);
  return (
    <button
      type="button"
      className={`${formatRowClassName(row, isSelected, searchLight)}${branchMark ? ` ${branchMark.rowClass}` : ''}`}
      style={{ '--symbol-x': `${symbolX}px`, paddingLeft: labelLeft } as CSSProperties}
      aria-expanded={data.actionCount > 0 ? data.isExpanded : undefined}
      aria-current={isSelected ? 'true' : undefined}
      onClick={() => onStationSelect(station.id)}
    >
      <RowPipes row={row} columnWidth={columnWidth} />
      <StationSymbol data={data} x={symbolX} />
      <span className="metro-row__name">
        {item.name}
        {/* The indent tells the depth of a branch; a deep branch has less of it. */}
        {row.column > 0 && <span className="visually-hidden">, level {findRowLevel(row)}</span>}
        {branchMark && <span className="visually-hidden">{branchMark.label}</span>}
      </span>
      <span className="metro-row__summary">
        {item.description ? findFirstSentence(item.description) : 'No description yet.'}
      </span>
      <TestFileNames names={item.testNames} className="metro-row__test-names" />
      {(data.tags.length > 0 || data.actionCount > 0) && (
        <span className="metro-station__meta">
          <FeatureTags tags={data.tags} />
          {data.actionCount > 0 && (
            <span className="metro-station__actions">
              {formatActionCount(data.actionCount, words.action)} {data.isExpanded ? '▾' : '▸'}
            </span>
          )}
        </span>
      )}
    </button>
  );
}

/** The pipes at the left of a row: the pipe of its station, and the pipes that go on below it. */
function RowPipes({ row: { pipes, column, isBranchStart }, columnWidth }: Pick<RowProps, 'row' | 'columnWidth'>) {
  return (
    <>
      {pipes
        .filter((pipe) => pipe.hasTop || pipe.hasBottom)
        .map((pipe) => (
          <span
            key={pipe.column}
            className={`metro-row__pipe${pipe.hasTop ? ' metro-row__pipe--top' : ''}${pipe.hasBottom ? ' metro-row__pipe--bottom' : ''}${pipe.column > 0 ? ' metro-row__pipe--branch' : ''}`}
            style={{ left: findColumnX(pipe.column, columnWidth) }}
          />
        ))}
      {isBranchStart && (
        // The pipe of a branch leaves the column at the left at 45°.
        <svg
          className="metro-row__turn"
          style={{ left: findColumnX(column - 1, columnWidth) }}
          viewBox="0 0 20 22"
          aria-hidden="true"
        >
          <path d={`M0 -2 L0 0 L${columnWidth} ${columnWidth} L${columnWidth} 22`} />
        </svg>
      )}
    </>
  );
}

function formatRowClassName({ data }: MetroRow, isSelected: boolean, searchLight: SearchLight | undefined): string {
  const classes = [
    'metro-row',
    'metro-node',
    `metro-node--${data.kind}`,
    `metro-station--${data.kind}`,
    data.feature?.change !== undefined && 'metro-node--marked',
    data.feature?.editedFiles !== undefined && 'metro-node--edited',
    isSelected && 'metro-row--selected',
  ].filter(Boolean);
  return `${classes.join(' ')}${formatSearchLightClass(searchLight)}`;
}

function findColumnX(column: number, columnWidth: number): number {
  return FIRST_COLUMN_X + column * columnWidth;
}

function countTopStations(lines: readonly MetroLineRows[]): number {
  return lines.reduce((count, { line, rows }) => count + (line === 'app' ? rows.length : 1), 0);
}
