import { useEffect, useLayoutEffect, useRef } from 'react';
import { formatTestTypeCounts } from './add-feature-tests.ts';
import { FeatureTags } from './FeatureTags.tsx';
import { listFeatureTags } from './list-feature-tags.ts';
import type { TooltipItem } from './list-features.ts';
import { measurePanel } from './measure-panel.ts';
import type { CanvasBox } from './move-next-to-panel.ts';
import { findTooltipWidth, placeFeatureTooltip, type TooltipSide } from './place-feature-tooltip.ts';
import { TestFileNames } from './TestFileNames.tsx';
import type { HoveredFeature, TooltipHandlers } from './use-hovered-feature.ts';

const TOOLTIP_ID = 'feature-tooltip';
/** The most files that the tooltip names; the panel has all of them. */
const MAX_NAMED_FILES = 5;

interface Props {
  hovered: HoveredFeature | undefined;
  /** The sides of the node where the tooltip can be: the first one is the best. */
  sides: readonly TooltipSide[];
  handlers: TooltipHandlers;
}

// The tooltip of the feature below the pointer (S38): the features above it, its full name, its marks
// and its full description. It is next to the canvas of React Flow: the zoom of the map does not
// change the size of its text. The pointer can go to it, and the user can select its text.
export function FeatureTooltip({ hovered, sides, handlers }: Props) {
  const tooltipElement = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const tooltip = tooltipElement.current;
    const map = tooltip?.offsetParent?.getBoundingClientRect();
    if (!tooltip || !map || !hovered) return;
    const { nodeElement } = hovered;
    const measureBox = (element: Element): CanvasBox => {
      const box = element.getBoundingClientRect();
      return {
        left: box.left - map.left,
        top: box.top - map.top,
        right: box.right - map.left,
        bottom: box.bottom - map.top,
      };
    };
    const measureHeight = (width: number): number => {
      tooltip.style.maxWidth = `${width}px`;
      // The text can be higher than the box: the styles keep the box inside the map.
      return tooltip.scrollHeight + tooltip.offsetHeight - tooltip.clientHeight;
    };
    tooltip.style.maxWidth = `${findTooltipWidth(map, measureHeight)}px`;
    const otherNodes = [...(nodeElement.parentElement?.children ?? [])]
      .filter((element) => element !== nodeElement)
      .map(measureBox);
    const { x, y } = placeFeatureTooltip(measureBox(nodeElement), tooltip.getBoundingClientRect(), map, sides, {
      panel: measurePanel(),
      otherNodes,
    });
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
  }, [hovered, sides]);

  // The node tells its tooltip: the styles give it a border, and a screen reader reads the tooltip after
  // the help text of React Flow.
  const nodeElement = hovered?.nodeElement;
  useEffect(() => {
    if (!nodeElement) return;
    const helpId = nodeElement.getAttribute('aria-describedby');
    nodeElement.setAttribute('aria-describedby', helpId ? `${helpId} ${TOOLTIP_ID}` : TOOLTIP_ID);
    nodeElement.setAttribute('data-has-tooltip', '');
    return () => {
      nodeElement.removeAttribute('data-has-tooltip');
      if (helpId) nodeElement.setAttribute('aria-describedby', helpId);
      else nodeElement.removeAttribute('aria-describedby');
    };
  }, [nodeElement]);

  if (!hovered) return null;
  const { feature } = hovered;
  const parentPath = feature.namePath.slice(0, -1).join(' › ');
  const tags = listFeatureTags(feature);
  return (
    <div ref={tooltipElement} id={TOOLTIP_ID} className="feature-tooltip" role="tooltip" {...handlers}>
      {parentPath !== '' && <span className="feature-tooltip__path">{parentPath}</span>}
      <span className="feature-tooltip__name">{feature.name}</span>
      {tags.length > 0 && (
        <span className="feature-tooltip__tags">
          <FeatureTags tags={tags} />
        </span>
      )}
      {feature.tests && <span className="feature-tooltip__test-types">{formatTestTypeCounts(feature.tests)}</span>}
      <TestFileNames names={feature.testNames} className="feature-tooltip__test-names" />
      <FeatureText feature={feature} />
      <OutsideFiles files={feature.outsideFiles ?? []} />
    </div>
  );
}

/** The changed files that are in no feature: the mark «✎ Edited» does not tell them (S39a). */
function OutsideFiles({ files }: { files: readonly string[] }) {
  if (files.length === 0) return null;
  const otherCount = files.length - MAX_NAMED_FILES;
  return (
    <span className="feature-tooltip__files change-mark--edited">
      {files.slice(0, MAX_NAMED_FILES).map((file) => (
        <span key={file}>✎ {file} — in no feature</span>
      ))}
      {otherCount > 0 && <span>and {otherCount} more</span>}
    </span>
  );
}

/** The description, and the command that writes a new one when it is old or absent. */
function FeatureText({ feature }: { feature: TooltipItem }) {
  if (!feature.description) {
    return (
      <span className="feature-tooltip__description--none">
        No description. Run <code>antatlas-viz name</code> to write one.
      </span>
    );
  }
  return (
    <>
      <span>{feature.description}</span>
      {feature.isStale && (
        <span className="feature-tooltip__stale">
          ⚠ The description is older than the code. Run <code>antatlas-viz name</code> to write a new one.
        </span>
      )}
    </>
  );
}
