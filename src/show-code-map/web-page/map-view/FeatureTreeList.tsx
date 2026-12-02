import { useMemo } from 'react';
import type { UnreachedItem } from './add-unreached-branch.ts';
import { FeatureTags } from './FeatureTags.tsx';
import type { SearchLight } from './find-search-lights.ts';
import { formatSearchLightClass } from './find-searched-features.ts';
import { groupFeatures } from './group-features.ts';
import { findFirstSentence, formatActionCount, listFeatureTags } from './layout-feature-tree.ts';
import type { FeatureListItem } from './list-features.ts';
import type { FitRequest } from './MapView.tsx';
import { useListScroll } from './use-list-scroll.ts';

interface FeatureTreeListProps {
  features: readonly FeatureListItem[];
  repoName: string;
  expandedIds: ReadonlySet<string>;
  selectedId: string | undefined;
  /** The features that the selected test covers, or «Not reached» (S43b): they look as the selected feature. */
  coveredIds: ReadonlySet<string>;
  /** The violet light of the searches of the agents, by the id of a feature (S31b). */
  searchLights: ReadonlyMap<string, SearchLight>;
  /** Scroll to the line of this feature. */
  fit?: FitRequest | undefined;
  /** The functions that no code reaches: their card is the last line (S40c). Absent: no card. */
  unreachedItem: UnreachedItem | undefined;
  /** A click on a line: select the feature, and open or close its group. */
  onCardSelect: (featureId: string) => void;
  /** A click on the last line: «Classic» shows the functions that no code reaches. */
  onUnreachedSelect: () => void;
}

// The tree as an indented list, for a narrow screen. Each line is a button: a click selects the
// feature, and opens or closes its actions. A fit request scrolls the list to the line of its
// feature: a search opens the groups above a feature (qa of S29b).
export function FeatureTreeList({
  features,
  repoName,
  expandedIds,
  selectedId,
  coveredIds,
  searchLights,
  fit,
  unreachedItem,
  onCardSelect,
  onUnreachedSelect,
}: FeatureTreeListProps) {
  const rows = useMemo(() => groupFeatures(features, '', expandedIds), [features, expandedIds]);
  const topCount = rows.filter((row) => row.level === 1).length;
  const listElement = useListScroll(fit);
  return (
    <div className="feature-list" ref={listElement}>
      <p className="feature-list__app">
        <span className="feature-card__name">{repoName}</span>
        <span className="feature-card__summary">
          {topCount} {topCount === 1 ? 'feature' : 'features'}
        </span>
      </p>
      <ul className="feature-list__lines">
        {rows.map(({ feature, level, isExpanded }) => {
          const actionCount = features.filter((item) => item.parent === feature.id).length;
          const tags = listFeatureTags(feature, actionCount > 0 && !isExpanded);
          return (
            <li
              key={feature.id}
              data-feature-id={feature.id}
              className={`feature-list__line${level > 1 ? ' feature-list__line--nested' : ''}`}
              style={{ marginLeft: `${(level - 1) * 20}px` }}
            >
              <button
                type="button"
                className={`feature-list__button${feature.id === selectedId || coveredIds.has(feature.id) ? ' feature-list__button--selected' : ''}${feature.editedFiles ? ' feature-list__button--edited' : ''}${formatSearchLightClass(searchLights.get(feature.id))}`}
                aria-expanded={actionCount > 0 ? isExpanded : undefined}
                aria-current={feature.id === selectedId ? 'true' : undefined}
                onClick={() => onCardSelect(feature.id)}
              >
                <span className="feature-card__name">{feature.name}</span>
                <span className="feature-card__summary">
                  {feature.description ? findFirstSentence(feature.description) : 'No description yet.'}
                </span>
                {(actionCount > 0 || tags.length > 0) && (
                  <span className="feature-card__footer">
                    <span className="feature-card__tags">
                      <FeatureTags tags={tags} />
                    </span>
                    {actionCount > 0 && (
                      <span className="feature-card__actions">
                        {formatActionCount(actionCount)} {isExpanded ? '▾' : '▸'}
                      </span>
                    )}
                  </span>
                )}
              </button>
            </li>
          );
        })}
        {unreachedItem && (
          <li className="feature-list__line" data-feature-id={unreachedItem.id}>
            <button
              type="button"
              className={`feature-list__button feature-list__button--unreached${coveredIds.has(unreachedItem.id) ? ' feature-list__button--selected' : ''}${unreachedItem.editedFiles ? ' feature-list__button--edited' : ''}`}
              onClick={onUnreachedSelect}
            >
              <span className="feature-card__name">{unreachedItem.name}</span>
              <span className="feature-card__summary">{unreachedItem.summary}</span>
              {listFeatureTags(unreachedItem).length > 0 && (
                <span className="feature-card__footer">
                  <span className="feature-card__tags">
                    <FeatureTags tags={listFeatureTags(unreachedItem)} />
                  </span>
                </span>
              )}
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
