import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type FeatureMark,
  type FeatureRow,
  findAncestorIds,
  groupFeatures,
  type MarksBelow,
} from './group-features.ts';
import { type FeatureListItem, findMatchRange, formatFeaturePath } from './list-features.ts';

/** A request to open the list with only the features with a mark. Each request has a new `key`. */
export interface MarkRequest {
  key: number;
  mark: FeatureMark;
}

interface Props {
  features: readonly FeatureListItem[];
  selected: FeatureListItem | undefined;
  onSelect: (feature: FeatureListItem | undefined) => void;
  /** The last click on a count of the header (S29a). */
  markRequest?: MarkRequest | undefined;
}

// A search field with a dropdown tree of the features (S27). A feature at the top is the header of
// a group. Without a query, the groups are collapsed, and `→`/`←` open and close them. With a
// query, each group with a match is open. A count of the header opens the list with only the
// features with its mark, until the list closes (S29a). The user selects a feature with the mouse
// or with the arrow keys and Enter. Escape closes the list. A panel at the bottom tells the active
// feature. When the panel of the selected feature closes with the focus in it, the field gets the
// focus back, and the list stays closed.
export function FeatureSearch({ features, selected, onSelect, markRequest }: Props) {
  const treeId = useId();
  // The text that the user typed. `undefined`: the user did not type after the last selection,
  // and the field shows the path of the selected feature. The filter is then empty.
  const [typedQuery, setTypedQuery] = useState<string | undefined>();
  const [isOpen, setIsOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | undefined>();
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(new Set());
  // The mark of the last count that the user clicked: the list shows only these features.
  const [mark, setMark] = useState<FeatureMark | undefined>();
  const field = useRef<HTMLInputElement>(null);
  // The next focus of the field gives the focus back: it does not open the list.
  const isFocusReturned = useRef(false);
  // A click into the field focuses it and then puts the cursor on `mouseup`. Keep the selection
  // of all of the text that the focus made.
  const isFocusedByMouse = useRef(false);
  const query = typedQuery ?? '';
  // With a query or a mark, each group with a match is open.
  const isFiltered = query.trim() !== '' || mark !== undefined;
  const rows = useMemo(() => groupFeatures(features, query, expandedIds, mark), [features, query, expandedIds, mark]);
  const activeIndex = findActiveIndex(rows, activeId);
  const activeRow = rows[activeIndex];
  const optionId = (featureId: string): string => `${treeId}-${featureId}`;
  const activeOptionId = isOpen && activeRow ? optionId(activeRow.feature.id) : undefined;

  // The arrow keys move the active line. Keep it in the visible part of the list.
  useEffect(() => {
    if (activeOptionId) document.getElementById(activeOptionId)?.scrollIntoView({ block: 'nearest' });
  }, [activeOptionId]);

  // A click on a count of the header: the list opens with only the features with its mark.
  const lastMarkKey = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!markRequest || markRequest.key === lastMarkKey.current) return;
    lastMarkKey.current = markRequest.key;
    setMark(markRequest.mark);
    setTypedQuery('');
    setActiveId(undefined);
    setIsOpen(true);
    field.current?.focus();
  }, [markRequest]);

  // The selected feature is cleared, and its panel or the clear button had the focus: the focus is
  // now on the page body. Give it back to the field.
  const hasSelected = selected !== undefined;
  const hadSelected = useRef(hasSelected);
  useEffect(() => {
    const isCleared = hadSelected.current && !hasSelected;
    hadSelected.current = hasSelected;
    if (!isCleared || document.activeElement !== document.body) return;
    isFocusReturned.current = true;
    field.current?.focus();
  }, [hasSelected]);

  if (features.length === 0) {
    return <input className="feature-search__input" disabled placeholder="No features found" aria-label="Features" />;
  }

  // The mark of a count applies only until the list closes.
  const closeList = (): void => {
    setIsOpen(false);
    setMark(undefined);
  };
  const chooseFeature = (feature: FeatureListItem): void => {
    onSelect(feature);
    setTypedQuery(undefined);
    setActiveId(feature.id);
    closeList();
  };
  const clearSelection = (): void => {
    onSelect(undefined);
    setTypedQuery(undefined);
    setActiveId(undefined);
  };
  const setGroupExpanded = (featureId: string, isExpanded: boolean): void => {
    setExpandedIds((ids) => {
      const nextIds = new Set(ids);
      if (isExpanded) nextIds.add(featureId);
      else nextIds.delete(featureId);
      return nextIds;
    });
  };
  const moveActive = (step: number): void => {
    const row = rows[(activeIndex + step + rows.length) % rows.length];
    if (row) setActiveId(row.feature.id);
  };
  // Opens the list. Without a query, the list shows the selected feature: each group above it is
  // open, and it is the active line.
  const openList = (): void => {
    setIsOpen(true);
    if (selected && typedQuery === undefined) {
      const ancestorIds = findAncestorIds(features, selected.id);
      setExpandedIds((ids) => new Set([...ids, ...ancestorIds]));
      setActiveId(selected.id);
    }
  };
  const onFocus = (event: FocusEvent<HTMLInputElement>): void => {
    if (isFocusReturned.current) {
      isFocusReturned.current = false;
      return;
    }
    event.currentTarget.select();
    openList();
  };
  // `←` and `→` act on the tree only without a query. With a query, they move the cursor in the text.
  const moveInTree = (key: 'ArrowLeft' | 'ArrowRight'): boolean => {
    if (!isOpen || isFiltered || !activeRow) return false;
    const { feature, featureCountBelow, isExpanded } = activeRow;
    if (key === 'ArrowRight' && featureCountBelow > 0) {
      if (isExpanded) moveActive(1);
      else setGroupExpanded(feature.id, true);
    } else if (key === 'ArrowLeft') {
      if (isExpanded) setGroupExpanded(feature.id, false);
      else if (rows.some((row) => row.feature.id === feature.parent)) setActiveId(feature.parent);
    }
    return true;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setIsOpen(true);
      moveActive(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (moveInTree(event.key)) event.preventDefault();
    } else if (event.key === 'Enter') {
      if (isOpen && activeRow) chooseFeature(activeRow.feature);
    } else if (event.key === 'Escape' && isOpen) {
      // The page closes the panel of the feature on the next Escape, not on this one.
      event.preventDefault();
      closeList();
    }
  };

  return (
    <div className="feature-search">
      <input
        ref={field}
        className="feature-search__input"
        role="combobox"
        aria-label="Find a feature"
        aria-haspopup="tree"
        aria-expanded={isOpen}
        aria-controls={treeId}
        aria-activedescendant={activeOptionId}
        placeholder={mark ? `Find a ${mark} feature…` : `Find a feature (${features.length})…`}
        value={typedQuery ?? (selected ? formatFeaturePath(selected) : '')}
        onChange={(event) => {
          setTypedQuery(event.target.value);
          setActiveId(undefined);
          setIsOpen(true);
        }}
        onMouseDown={(event) => {
          const isFocused = document.activeElement === event.currentTarget;
          isFocusedByMouse.current = !isFocused;
          // The field keeps the focus after a selection or Escape: a click opens the list again.
          if (isFocused && !isOpen) openList();
        }}
        onMouseUp={(event) => {
          if (isFocusedByMouse.current) event.preventDefault();
          isFocusedByMouse.current = false;
        }}
        onFocus={onFocus}
        onBlur={closeList}
        onKeyDown={onKeyDown}
      />
      {(selected || query !== '') && (
        <button type="button" className="feature-search__clear" aria-label="Clear the feature" onClick={clearSelection}>
          ×
        </button>
      )}
      {isOpen && (
        <div className="feature-search__popup">
          {mark && <div className="feature-search__filter">Only the {mark} features</div>}
          {rows.length === 0 ? (
            <div className="feature-search__empty">No match</div>
          ) : (
            <div className="feature-search__list" id={treeId} role="tree" aria-label="Features">
              {rows.map((row) => (
                <FeatureLine
                  key={row.feature.id}
                  id={optionId(row.feature.id)}
                  row={row}
                  query={query}
                  isActive={row === activeRow}
                  hasChevron={!isFiltered && row.featureCountBelow > 0}
                  onChoose={() => chooseFeature(row.feature)}
                  onActivate={() => setActiveId(row.feature.id)}
                  onToggle={() => setGroupExpanded(row.feature.id, !row.isExpanded)}
                />
              ))}
            </div>
          )}
          {activeRow && (
            <div className="feature-search__preview">
              {/* A match in the file of a feature shows here: the line shows the node name. */}
              <span className="feature-search__location">
                <MatchedText text={activeRow.feature.location} query={query} />
              </span>
              <span className="feature-search__description">
                {activeRow.feature.description ?? 'No description yet.'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface FeatureLineProps {
  id: string;
  row: FeatureRow;
  query: string;
  isActive: boolean;
  hasChevron: boolean;
  onChoose: () => void;
  onActivate: () => void;
  onToggle: () => void;
}

// One line of the tree: the chevron, the name, the number of the features below, the marks, and
// the node name at the right.
function FeatureLine({ id, row, query, isActive, hasChevron, onChoose, onActivate, onToggle }: FeatureLineProps) {
  const { feature } = row;
  const classNames = [
    'feature-search__item',
    isActive && 'feature-search__item--active',
    row.isContext && 'feature-search__item--context',
  ];
  // `mousedown` comes before the `blur` of the field, which closes the list.
  const onChevronMouseDown = (event: MouseEvent): void => {
    event.preventDefault();
    event.stopPropagation();
    onToggle();
  };
  return (
    <div
      id={id}
      role="treeitem"
      tabIndex={-1}
      aria-level={row.level}
      aria-expanded={row.featureCountBelow > 0 ? row.isExpanded : undefined}
      aria-selected={isActive}
      className={classNames.filter(Boolean).join(' ')}
      style={{ paddingLeft: `${4 + (row.level - 1) * 16}px` }}
      title={formatFeaturePath(feature)}
      onMouseDown={(event) => {
        event.preventDefault();
        onChoose();
      }}
      onMouseEnter={onActivate}
    >
      {hasChevron ? (
        <span
          className={`feature-search__chevron feature-search__chevron--${row.isExpanded ? 'expanded' : 'collapsed'}`}
          aria-hidden="true"
          onMouseDown={onChevronMouseDown}
        />
      ) : (
        <span className="feature-search__chevron" aria-hidden="true" />
      )}
      <span className="feature-search__name">
        <MatchedText text={feature.name} query={query} />
      </span>
      {row.featureCountBelow > 0 && <span className="feature-search__count">{row.featureCountBelow}</span>}
      {feature.change && <span className={`change-mark change-mark--${feature.change}`}>● {feature.change}</span>}
      {feature.editedFiles && <span className="change-mark change-mark--edited">✎ edited</span>}
      {row.marksBelow && <MarksBelowLabel marks={row.marksBelow} />}
      <span className="feature-search__node">
        <MatchedText text={feature.nodeName} query={query} />
      </span>
    </div>
  );
}

// The sum of the marks below a collapsed group: the marks do not hide in it.
function MarksBelowLabel({ marks }: { marks: MarksBelow }) {
  return (
    <span className="feature-search__marks-below" title="The marks of the features in this group">
      {marks.new > 0 && <span className="change-mark change-mark--new">● {marks.new} new</span>}
      {marks.changed > 0 && <span className="change-mark change-mark--changed">● {marks.changed} changed</span>}
      {marks.edited > 0 && <span className="change-mark change-mark--edited">✎ {marks.edited} edited</span>}
    </span>
  );
}

// The text with the part that the search found in bold.
function MatchedText({ text, query }: { text: string; query: string }) {
  const range = findMatchRange(text, query);
  if (!range) return text;
  return (
    <>
      {text.slice(0, range.start)}
      <mark className="feature-search__match">{text.slice(range.start, range.end)}</mark>
      {text.slice(range.end)}
    </>
  );
}

/** The index of the active line. Without it in the list, the first line that matches the query. */
function findActiveIndex(rows: readonly FeatureRow[], activeId: string | undefined): number {
  const index = rows.findIndex((row) => row.feature.id === activeId);
  if (index >= 0) return index;
  return Math.max(
    0,
    rows.findIndex((row) => !row.isContext),
  );
}
