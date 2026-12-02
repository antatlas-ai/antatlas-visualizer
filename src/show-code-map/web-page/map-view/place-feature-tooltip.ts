import type { Dimensions, XYPosition } from '@xyflow/react';
import type { CanvasBox } from './move-next-to-panel.ts';

/** The space between a node and its tooltip. */
const NODE_SPACE = 8;
/** The space between a tooltip and the edge of the map. */
const EDGE_SPACE = 8;
/** The width of a tooltip whose text fits into the map. */
const TOOLTIP_WIDTH = 340;

/**
 * The largest width of the tooltip: wider only when its text is too high for the map, for example a
 * long description or a low window (qa of S38). `measureHeight` gives the height at a width.
 */
export function findTooltipWidth(map: Dimensions, measureHeight: (width: number) => number): number {
  const widest = map.width - 2 * EDGE_SPACE;
  let width = Math.min(TOOLTIP_WIDTH, widest);
  while (width < widest && measureHeight(width) > map.height - 2 * EDGE_SPACE) width = Math.min(2 * width, widest);
  return width;
}

/**
 * The place of the tooltip of a feature on the map (S38): below its node, or above it when the space
 * below is too small. The tooltip is in the middle of the node, and always inside the map.
 */
export function placeFeatureTooltip(node: CanvasBox, tooltip: Dimensions, map: Dimensions): XYPosition {
  const below = node.bottom + NODE_SPACE;
  const above = node.top - NODE_SPACE - tooltip.height;
  const isBelow = below + tooltip.height + EDGE_SPACE <= map.height || above < EDGE_SPACE;
  return {
    x: keepInside((node.left + node.right - tooltip.width) / 2, map.width - tooltip.width - EDGE_SPACE),
    y: keepInside(isBelow ? below : above, map.height - tooltip.height - EDGE_SPACE),
  };
}

function keepInside(start: number, lastStart: number): number {
  return Math.max(EDGE_SPACE, Math.min(start, lastStart));
}
