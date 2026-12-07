import { type CSSProperties, useMemo } from 'react';
import { findFirstSentence } from '../../../code-map-contract/find-first-sentence.ts';
import type { UnreachedItem } from './add-unreached-branch.ts';
import { FeatureTags } from './FeatureTags.tsx';
import type { SearchLight } from './find-search-lights.ts';
import { formatSearchLightClass } from './find-searched-features.ts';
import { formatLineClass } from './layout-metro-map.ts';
import { formatActionCount, listFeatureTags } from './list-feature-tags.ts';
import type { FeatureListItem } from './list-features.ts';
import { findColumnWidth, findRowLevel, listMetroRows, type MetroLineRows, type MetroRow } from './list-metro-rows.ts';
import type { FitRequest } from './MapView.tsx';
import { StationSymbol } from './StationSymbol.tsx';
import { useListScroll } from './use-list-scroll.ts';

interface Props {
  features: readonly FeatureListItem[];
  repoName: string;
  expandedIds: ReadonlySet<string>;
  selectedId: string | undefined;
  /** The violet light of the searches of the agents, by the id of a feature (S31b). */
  searchLights: ReadonlyMap<string, SearchLight>;
  /** Scroll to the row of this feature. */
  fit?: FitRequest | undefined;
  /** The functions that no code reaches: their card is the last row (S40c). Absent: no card. */
  unreachedItem: UnreachedItem | undefined;
  /** A click on a row: select the feature, and open or close its actions. */
  onStationSelect: (featureId: string) => void;
  /** A click on the last row: «Code calls» shows the functions that no code reaches. */
  onUnreachedSelect: () => void;
}

/** The x of the pipe of column 0. */
const FIRST_COLUMN_X = 20;
/** The space from the pipe to the text: the capsule of an interchange is wider than the other symbols. */
const LABEL_SPACE = 24;
const INTERCHANGE_LABEL_SPACE = 34;

// The theme «Feature tree» on a narrow screen (S37b, S55): the metro map as a list, with the pipes and the
// symbols of the stations at the left. Each row is a button: a click selects the feature, and opens
// or closes its actions.
export function MetroMapList({
  features,
  repoName,
  expandedIds,
  selectedId,
  searchLights,
  fit,
  unreachedItem,
  onStationSelect,
  onUnreachedSelect,
}: Props) {
  const lines = useMemo(() => listMetroRows(features, expandedIds), [features, expandedIds]);
  const listElement = useListScroll(fit);
  const topCount = useMemo(() => countTopFeatures(lines), [lines]);
  const columnWidth = useMemo(() => findColumnWidth(lines), [lines]);
  return (
    <div className="metro-list" ref={listElement}>
      <p className="metro-list__hub">
        <span className="metro-hub__name">{repoName}</span>
        <span className="metro-hub__count">
          {topCount} {topCount === 1 ? 'feature' : 'features'}
        </span>
      </p>
      {lines.map(({ line, rows }) => (
        <ul
          key={line}
          className={`metro-list__line ${formatLineClass(line)}`}
          aria-label={line === 'app' ? 'The features without actions' : `Line ${line}`}
        >
          {rows.map((row) => (
            <li key={row.feature.id} data-feature-id={row.feature.id}>
              <MetroListRow
                row={row}
                columnWidth={columnWidth}
                isSelected={row.feature.id === selectedId}
                searchLight={searchLights.get(row.feature.id)}
                onStationSelect={onStationSelect}
              />
            </li>
          ))}
        </ul>
      ))}
      {unreachedItem && (
        <button
          type="button"
          className={`metro-unreached metro-unreached--row${unreachedItem.editedFiles ? ' metro-unreached--edited' : ''}`}
          onClick={onUnreachedSelect}
        >
          <span className="metro-unreached__name">{unreachedItem.name}</span>
          <span className="metro-unreached__summary">{unreachedItem.summary}</span>
          {unreachedItem.editedFiles && (
            <span className="metro-station__meta">
              <FeatureTags tags={listFeatureTags(unreachedItem)} />
            </span>
          )}
        </button>
      )}
    </div>
  );
}

interface RowProps {
  row: MetroRow;
  /** The space between two columns. */
  columnWidth: number;
  isSelected: boolean;
  searchLight: SearchLight | undefined;
  onStationSelect: (featureId: string) => void;
}

function MetroListRow({ row, columnWidth, isSelected, searchLight, onStationSelect }: RowProps) {
  const { feature, data } = row;
  const symbolX = findColumnX(row.column, columnWidth);
  const labelLeft = symbolX + (data.kind === 'interchange' ? INTERCHANGE_LABEL_SPACE : LABEL_SPACE);
  return (
    <button
      type="button"
      className={formatRowClassName(row, isSelected, searchLight)}
      style={{ '--symbol-x': `${symbolX}px`, paddingLeft: labelLeft } as CSSProperties}
      aria-expanded={data.actionCount > 0 ? data.isExpanded : undefined}
      aria-current={isSelected ? 'true' : undefined}
      onClick={() => onStationSelect(feature.id)}
    >
      <RowPipes row={row} columnWidth={columnWidth} />
      <StationSymbol data={data} x={symbolX} />
      <span className="metro-row__name">
        {feature.name}
        {/* The indent tells the depth of a branch; a deep branch has less of it. */}
        {row.column > 0 && <span className="visually-hidden">, level {findRowLevel(row)}</span>}
      </span>
      <span className="metro-row__summary">
        {feature.description ? findFirstSentence(feature.description) : 'No description yet.'}
      </span>
      {(data.tags.length > 0 || data.actionCount > 0) && (
        <span className="metro-station__meta">
          <FeatureTags tags={data.tags} />
          {data.actionCount > 0 && (
            <span className="metro-station__actions">
              {formatActionCount(data.actionCount)} {data.isExpanded ? '▾' : '▸'}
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

function countTopFeatures(lines: readonly MetroLineRows[]): number {
  return lines.reduce((count, { line, rows }) => count + (line === 'app' ? rows.length : 1), 0);
}
