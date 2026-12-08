import { type RefObject, useEffect, useRef } from 'react';
import type { FitRequest } from './use-feature-view.ts';
import { isMotionReduced } from './use-media-query.ts';

/**
 * The list of a narrow screen scrolls to the line of a new fit request: a search opens the groups
 * above a feature (qa of S29b). A line has `data-feature-id`: the id of its station.
 */
export function useListScroll(fit: FitRequest | undefined): RefObject<HTMLDivElement | null> {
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
  return listElement;
}
