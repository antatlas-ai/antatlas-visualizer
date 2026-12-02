import { useEffect, useMemo, useRef } from 'react';
import { FeatureTags } from './FeatureTags.tsx';
import type { SearchLight } from './find-search-lights.ts';
import { formatSearchLightClass } from './find-searched-features.ts';
import { groupFeatures } from './group-features.ts';
import { findFirstSentence, formatActionCount, listFeatureTags } from './layout-feature-tree.ts';
import type { FeatureListItem } from './list-features.ts';
import type { FitRequest } from './MapView.tsx';
import { isMotionReduced } from './use-media-query.ts';

interface FeatureTreeListProps {
  features: readonly FeatureListItem[];
  repoName: string;
  expandedIds: ReadonlySet<string>;
  selectedId: string | undefined;
  /** The violet light of the searches of the agents, by the id of a feature (S31b). */
  searchLights: ReadonlyMap<string, SearchLight>;
  /** Scroll to the line of this feature. */
  fit?: FitRequest | undefined;
  /** A click on a line: select the feature, and open or close its group. */
  onCardSelect: (featureId: string) => void;
}

// The tree as an indented list, for a narrow screen. Each line is a button: a click selects the
// feature, and opens or closes its actions. A fit request scrolls the list to the line of its
// feature: a search opens the groups above a feature (qa of S29b).
export function FeatureTreeList({
  features,
  repoName,
  expandedIds,
  selectedId,
  searchLights,
  fit,
  onCardSelect,
}: FeatureTreeListProps) {
  const rows = useMemo(() => groupFeatures(features, '', expandedIds), [features, expandedIds]);
  const topCount = rows.filter((row) => row.level === 1).length;
  const listElement = useRef<HTMLDivElement>(null);
  const lastFitKey = useRef<number | undefined>(undefined);
  useEffect(() => {
    const featureId = fit?.nodes?.[0];
    if (!fit || fit.key === lastFitKey.current || featureId === undefined) return;
    lastFitKey.current = fit.key;
    listElement.current
      ?.querySelector(`[data-feature-id="${CSS.escape(featureId)}"]`)
      ?.scrollIntoView({ block: 'center', behavior: isMotionReduced() ? 'auto' : 'smooth' });
  }, [fit]);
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
          return (
            <li
              key={feature.id}
              data-feature-id={feature.id}
              className={`feature-list__line${level > 1 ? ' feature-list__line--nested' : ''}`}
              style={{ marginLeft: `${(level - 1) * 20}px` }}
            >
              <button
                type="button"
                className={`feature-list__button${feature.id === selectedId ? ' feature-list__button--selected' : ''}${feature.editedFiles ? ' feature-list__button--edited' : ''}${formatSearchLightClass(searchLights.get(feature.id))}`}
                aria-expanded={actionCount > 0 ? isExpanded : undefined}
                aria-current={feature.id === selectedId ? 'true' : undefined}
                onClick={() => onCardSelect(feature.id)}
              >
                <span className="feature-card__name">{feature.name}</span>
                <span className="feature-card__summary">
                  {feature.description ? findFirstSentence(feature.description) : 'No description yet.'}
                </span>
                {(actionCount > 0 || listFeatureTags(feature).length > 0) && (
                  <span className="feature-card__footer">
                    <span className="feature-card__tags">
                      <FeatureTags feature={feature} />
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
      </ul>
    </div>
  );
}
