import type { Viewport, XYPosition } from '@xyflow/react';

/** The space between the panel and an item that the view moves next to it. */
const PANEL_SPACE = 12;

/** A box on the canvas, from its top left corner, in px of the screen. */
export interface CanvasBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A node on the map: its position and its size at the zoom 1. */
export interface NodeBox extends XYPosition {
  width: number;
  height: number;
}

/** The view where the panel of the selected feature does not cover the node: the node is on its right. */
export function moveNextToPanel(viewport: Viewport, node: NodeBox, panel: CanvasBox | undefined): Viewport {
  if (!panel) return viewport;
  const left = viewport.x + node.x * viewport.zoom;
  const top = viewport.y + node.y * viewport.zoom;
  const right = left + node.width * viewport.zoom;
  const bottom = top + node.height * viewport.zoom;
  const isCovered = left < panel.right && panel.left < right && top < panel.bottom && panel.top < bottom;
  return isCovered ? { ...viewport, x: viewport.x + panel.right + PANEL_SPACE - left } : viewport;
}
