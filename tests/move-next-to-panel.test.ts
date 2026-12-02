import { describe, expect, it } from 'vitest';
import { moveNextToPanel } from '../src/show-code-map/web-page/map-view/move-next-to-panel.ts';

const panel = { left: 12, top: 12, right: 392, bottom: 300 };
const node = { x: 100, y: 200, width: 226, height: 40 };

describe('the view next to the panel', () => {
  it('moves a covered node to the right of the panel', () => {
    expect(moveNextToPanel({ x: 0, y: 0, zoom: 1 }, node, panel)).toEqual({ x: 304, y: 0, zoom: 1 });
    expect(moveNextToPanel({ x: 0, y: 0, zoom: 0.5 }, node, panel)).toEqual({ x: 354, y: 0, zoom: 0.5 });
  });

  it('keeps the view when the node is below the panel, or at its right, or the panel is closed', () => {
    const below = { x: 0, y: 100, zoom: 1 };
    expect(moveNextToPanel(below, node, panel)).toBe(below);
    const right = { x: 300, y: 0, zoom: 1 };
    expect(moveNextToPanel(right, node, panel)).toBe(right);
    const view = { x: 0, y: 0, zoom: 1 };
    expect(moveNextToPanel(view, node, undefined)).toBe(view);
  });
});
