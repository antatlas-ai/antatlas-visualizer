import type { CanvasBox } from './move-next-to-panel.ts';

/** The panel of the selected feature over the canvas of React Flow. Absent: the panel is closed. */
export function measurePanel(): CanvasBox | undefined {
  const canvas = document.querySelector('.react-flow')?.getBoundingClientRect();
  const panel = document.querySelector('.feature-panel')?.getBoundingClientRect();
  if (!canvas || !panel) return undefined;
  return {
    left: panel.left - canvas.left,
    top: panel.top - canvas.top,
    right: panel.right - canvas.left,
    bottom: panel.bottom - canvas.top,
  };
}
