import type { Dimensions, XYPosition } from '@xyflow/react';
import type { CanvasBox } from './move-next-to-panel.ts';

/** The space between a node and its tooltip. */
const NODE_SPACE = 8;
/** The space between a tooltip and the edge of the map. */
const EDGE_SPACE = 8;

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
