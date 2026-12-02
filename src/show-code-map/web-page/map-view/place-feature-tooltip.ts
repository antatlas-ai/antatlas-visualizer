import type { Dimensions, XYPosition } from '@xyflow/react';
import type { CanvasBox } from './move-next-to-panel.ts';

/** The space between a node and its tooltip. */
const NODE_SPACE = 8;
/** The space between a tooltip and the edge of the map. */
const EDGE_SPACE = 8;
/** The width of a tooltip whose text fits into the map. */
const TOOLTIP_WIDTH = 340;

/** A side of a node where its tooltip can be. */
export type TooltipSide = 'right' | 'left' | 'below' | 'above';

/** «Classic»: the tree goes down, thus the tooltip is above the node. */
export const SIDES_ABOVE_FIRST: readonly TooltipSide[] = ['above', 'below'];
/** The themes of the features: the next nodes are below the node, thus the tooltip is at its side. */
export const SIDES_NEXT_FIRST: readonly TooltipSide[] = ['right', 'left', 'below', 'above'];

/** What the tooltip must not cover: the open panel, and the other nodes when a side is free of them. */
export interface TooltipObstacles {
  panel?: CanvasBox | undefined;
  otherNodes?: readonly CanvasBox[];
}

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
 * The place of the tooltip of a feature on the map (S38). It is at the first of the `sides` that has
 * space for it and covers no other node; else at the first one that has space. It is always inside
 * the map, and not over the open panel when a place without it exists.
 */
export function placeFeatureTooltip(
  node: CanvasBox,
  tooltip: Dimensions,
  map: Dimensions,
  sides: readonly TooltipSide[],
  { panel, otherNodes = [] }: TooltipObstacles = {},
): XYPosition {
  const places = sides
    .map((side) => placeAtSide(side, node, tooltip, map))
    .filter((place) => place !== undefined)
    .filter((place) => !panel || !isOverlap(place, tooltip, panel));
  const freePlace = places.find((place) => !otherNodes.some((other) => isOverlap(place, tooltip, other)));
  return freePlace ?? places[0] ?? placeWithoutSpace(node, tooltip, map, panel);
}

/** The place at one side of the node. Absent: the side has no space for the tooltip. */
function placeAtSide(side: TooltipSide, node: CanvasBox, tooltip: Dimensions, map: Dimensions): XYPosition | undefined {
  const lastX = map.width - tooltip.width - EDGE_SPACE;
  const lastY = map.height - tooltip.height - EDGE_SPACE;
  if (side === 'right' || side === 'left') {
    const x = side === 'right' ? node.right + NODE_SPACE : node.left - NODE_SPACE - tooltip.width;
    return x >= EDGE_SPACE && x <= lastX ? { x, y: keepInside(node.top, lastY) } : undefined;
  }
  const y = side === 'below' ? node.bottom + NODE_SPACE : node.top - NODE_SPACE - tooltip.height;
  return y >= EDGE_SPACE && y <= lastY ? { x: keepInside(findMiddleX(node, tooltip), lastX), y } : undefined;
}

// No side has space: the tooltip covers a part of the node, at the right of the panel when it can.
function placeWithoutSpace(
  node: CanvasBox,
  tooltip: Dimensions,
  map: Dimensions,
  panel: CanvasBox | undefined,
): XYPosition {
  const lastX = map.width - tooltip.width - EDGE_SPACE;
  const place = {
    x: keepInside(findMiddleX(node, tooltip), lastX),
    y: keepInside(node.bottom + NODE_SPACE, map.height - tooltip.height - EDGE_SPACE),
  };
  const rightOfPanel = panel && isOverlap(place, tooltip, panel) ? panel.right + EDGE_SPACE : undefined;
  return rightOfPanel !== undefined && rightOfPanel <= lastX ? { ...place, x: rightOfPanel } : place;
}

/** The x of a tooltip in the middle of its node. */
function findMiddleX(node: CanvasBox, tooltip: Dimensions): number {
  return (node.left + node.right - tooltip.width) / 2;
}

function isOverlap(place: XYPosition, size: Dimensions, box: CanvasBox): boolean {
  return (
    place.x < box.right && box.left < place.x + size.width && place.y < box.bottom && box.top < place.y + size.height
  );
}

function keepInside(start: number, lastStart: number): number {
  return Math.max(EDGE_SPACE, Math.min(start, lastStart));
}
