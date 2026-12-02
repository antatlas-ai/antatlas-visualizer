import type { MeasureText } from './layout-metro-map.ts';

/** The width of a character when the browser gives no canvas: a wide one. */
const WIDE_CHARACTER_WIDTH = 10;

let canvasContext: CanvasRenderingContext2D | null | undefined;

/** Measures a text with a canvas of the browser: the layout knows the lines of a name before the page draws it. */
export const measureTextWidth: MeasureText = (text, font) => {
  canvasContext ??= document.createElement('canvas').getContext('2d');
  if (!canvasContext) return text.length * WIDE_CHARACTER_WIDTH;
  canvasContext.font = font;
  return canvasContext.measureText(text).width;
};
