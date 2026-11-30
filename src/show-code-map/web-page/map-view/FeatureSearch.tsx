import { type KeyboardEvent, useEffect, useId, useMemo, useState } from 'react';
import { type FeatureListItem, filterFeatures, formatFeaturePath } from './list-features.ts';

interface Props {
  features: readonly FeatureListItem[];
  selected: FeatureListItem | undefined;
  onSelect: (feature: FeatureListItem | undefined) => void;
}

// A search field with a dropdown list of the features. The user types a part of a name, then
// selects a feature with the mouse or with the arrow keys and Enter. Escape closes the list.
export function FeatureSearch({ features, selected, onSelect }: Props) {
  const listId = useId();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const matches = useMemo(() => filterFeatures(features, query), [features, query]);
  const activeOptionId = isOpen && matches[activeIndex] ? `${listId}-${matches[activeIndex].id}` : undefined;

  // The arrow keys move the active line. Keep it in the visible part of the list.
  useEffect(() => {
    if (activeOptionId) document.getElementById(activeOptionId)?.scrollIntoView({ block: 'nearest' });
  }, [activeOptionId]);

  if (features.length === 0) {
    return <input className="feature-search__input" disabled placeholder="No features found" aria-label="Features" />;
  }

  const chooseFeature = (feature: FeatureListItem): void => {
    onSelect(feature);
    setQuery(formatFeaturePath(feature));
    setIsOpen(false);
  };
  const clearSelection = (): void => {
    onSelect(undefined);
    setQuery('');
    setActiveIndex(0);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setIsOpen(true);
      setActiveIndex((index) => (matches.length === 0 ? 0 : (index + step + matches.length) % matches.length));
    } else if (event.key === 'Enter') {
      const feature = matches[activeIndex];
      if (isOpen && feature) chooseFeature(feature);
    } else if (event.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className="feature-search">
      <input
        className="feature-search__input"
        role="combobox"
        aria-label="Find a feature"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-activedescendant={activeOptionId}
        placeholder={`Find a feature (${features.length})…`}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
        onKeyDown={onKeyDown}
      />
      {(selected || query !== '') && (
        <button type="button" className="feature-search__clear" aria-label="Clear the feature" onClick={clearSelection}>
          ×
        </button>
      )}
      {isOpen && (
        <div className="feature-search__list" id={listId} role="listbox">
          {matches.length === 0 && <div className="feature-search__empty">No match</div>}
          {matches.map((feature, index) => (
            <div
              key={feature.id}
              id={`${listId}-${feature.id}`}
              role="option"
              tabIndex={-1}
              aria-selected={index === activeIndex}
              className={`feature-search__item${index === activeIndex ? ' feature-search__item--active' : ''}`}
              style={{ paddingLeft: `${8 + (feature.namePath.length - 1) * 16}px` }}
              // `mousedown` comes before the `blur` of the field, which closes the list.
              onMouseDown={(event) => {
                event.preventDefault();
                chooseFeature(feature);
              }}
              onMouseEnter={() => setActiveIndex(index)}
            >
              <span className="feature-search__text">
                <span className="feature-search__name">
                  {formatFeaturePath(feature)}
                  {feature.change && (
                    <span className={`change-mark change-mark--${feature.change}`}> ● {feature.change}</span>
                  )}
                  {feature.editedFiles && <span className="change-mark change-mark--edited"> ✎ edited</span>}
                </span>
                {feature.description && <span className="feature-search__description">{feature.description}</span>}
              </span>
              <span className="feature-search__node">{feature.nodeName}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
