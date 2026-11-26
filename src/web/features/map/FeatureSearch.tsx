import { type KeyboardEvent, useEffect, useId, useMemo, useState } from 'react';
import { type FeatureItem, featureLabel, filterFeatures } from '../../lib/features.ts';

interface Props {
  features: readonly FeatureItem[];
  selected: FeatureItem | undefined;
  onSelect: (item: FeatureItem | undefined) => void;
}

// A search field with a dropdown list of the features. The user types a part of a name, then
// selects a feature with the mouse or with the arrow keys and Enter. Escape closes the list.
export function FeatureSearch({ features, selected, onSelect }: Props) {
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const matches = useMemo(() => filterFeatures(features, query), [features, query]);
  const activeId = open && matches[active] ? `${listId}-${matches[active].nodeId}` : undefined;

  // The arrow keys move the active line. Keep it in the visible part of the list.
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  if (features.length === 0) {
    return <input className="feature-search__input" disabled placeholder="No features found" aria-label="Features" />;
  }

  const choose = (item: FeatureItem): void => {
    onSelect(item);
    setQuery(featureLabel(item));
    setOpen(false);
  };
  const clear = (): void => {
    onSelect(undefined);
    setQuery('');
    setActive(0);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setOpen(true);
      setActive((index) => (matches.length === 0 ? 0 : (index + step + matches.length) % matches.length));
    } else if (event.key === 'Enter') {
      const item = matches[active];
      if (open && item) choose(item);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="feature-search">
      <input
        className="feature-search__input"
        role="combobox"
        aria-label="Find a feature"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={activeId}
        placeholder={`Find a feature (${features.length})…`}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {(selected || query !== '') && (
        <button type="button" className="feature-search__clear" aria-label="Clear the feature" onClick={clear}>
          ×
        </button>
      )}
      {open && (
        <div className="feature-search__list" id={listId} role="listbox">
          {matches.length === 0 && <div className="feature-search__empty">No match</div>}
          {matches.map((item, index) => (
            <div
              key={item.nodeId}
              id={`${listId}-${item.nodeId}`}
              role="option"
              tabIndex={-1}
              aria-selected={index === active}
              className={`feature-search__item${index === active ? ' feature-search__item--active' : ''}`}
              style={{ paddingLeft: `${8 + (item.path.length - 1) * 16}px` }}
              // `mousedown` comes before the `blur` of the field, which closes the list.
              onMouseDown={(event) => {
                event.preventDefault();
                choose(item);
              }}
              onMouseEnter={() => setActive(index)}
            >
              <span className="feature-search__text">
                <span className="feature-search__name">{featureLabel(item)}</span>
                {item.description && <span className="feature-search__description">{item.description}</span>}
              </span>
              <span className="feature-search__node">{item.node}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
