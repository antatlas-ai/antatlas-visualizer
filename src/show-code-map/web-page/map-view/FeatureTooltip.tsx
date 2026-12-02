import { useLayoutEffect, useRef } from 'react';
import { findTooltipWidth, placeFeatureTooltip } from './place-feature-tooltip.ts';
import type { HoveredFeature } from './use-hovered-feature.ts';

// The tooltip of the feature below the pointer (S38): its full name and its full description. It is
// next to the canvas of React Flow: the zoom of the map does not change the size of its text.
export function FeatureTooltip({ hovered }: { hovered: HoveredFeature | undefined }) {
  const tooltipElement = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const tooltip = tooltipElement.current;
    const map = tooltip?.offsetParent?.getBoundingClientRect();
    if (!tooltip || !map || !hovered) return;
    const node = hovered.nodeElement.getBoundingClientRect();
    const nodeBox = {
      left: node.left - map.left,
      top: node.top - map.top,
      right: node.right - map.left,
      bottom: node.bottom - map.top,
    };
    const measureHeight = (width: number): number => {
      tooltip.style.maxWidth = `${width}px`;
      // The text can be higher than the box: the styles keep the box inside the map.
      return tooltip.scrollHeight + tooltip.offsetHeight - tooltip.clientHeight;
    };
    tooltip.style.maxWidth = `${findTooltipWidth(map, measureHeight)}px`;
    const { x, y } = placeFeatureTooltip(nodeBox, tooltip.getBoundingClientRect(), map);
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
  }, [hovered]);
  if (!hovered) return null;
  const { feature } = hovered;
  return (
    <div ref={tooltipElement} className="feature-tooltip" role="tooltip">
      <span className="feature-tooltip__name">{feature.name}</span>
      {feature.isStale && <span className="feature-tooltip__stale">⚠ Old description</span>}
      <span
        className={`feature-tooltip__description${feature.description ? '' : ' feature-tooltip__description--none'}`}
      >
        {feature.description ?? 'No description yet.'}
      </span>
    </div>
  );
}
