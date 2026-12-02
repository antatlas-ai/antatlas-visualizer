import { describe, expect, it } from 'vitest';
import { findTooltipWidth, placeFeatureTooltip } from '../src/show-code-map/web-page/map-view/place-feature-tooltip.ts';

const map = { width: 1000, height: 600 };
const tooltip = { width: 320, height: 100 };

describe('the place of the tooltip of a feature', () => {
  it('is below the node, in the middle of it', () => {
    expect(placeFeatureTooltip({ left: 400, top: 200, right: 600, bottom: 240 }, tooltip, map)).toEqual({
      x: 340,
      y: 248,
    });
  });

  it('is above the node when the space below is too small', () => {
    expect(placeFeatureTooltip({ left: 400, top: 500, right: 600, bottom: 540 }, tooltip, map)).toEqual({
      x: 340,
      y: 392,
    });
  });

  it('stays inside the map at the left and at the right edge', () => {
    expect(placeFeatureTooltip({ left: -20, top: 200, right: 100, bottom: 240 }, tooltip, map).x).toBe(8);
    expect(placeFeatureTooltip({ left: 900, top: 200, right: 1100, bottom: 240 }, tooltip, map).x).toBe(672);
  });

  it('stays inside the map when a large node has no space above and below', () => {
    expect(placeFeatureTooltip({ left: 300, top: 20, right: 700, bottom: 590 }, tooltip, map)).toEqual({
      x: 340,
      y: 492,
    });
  });
});

describe('the width of the tooltip of a feature', () => {
  // The height of a text at a width: a wider text has fewer lines.
  const measureText = (area: number) => (width: number) => area / width;

  it('is 340 px when the text fits into the map', () => {
    expect(findTooltipWidth(map, measureText(340 * 584))).toBe(340);
  });

  it('grows until the text fits, at most to the width of the map', () => {
    expect(findTooltipWidth(map, measureText(340 * 585))).toBe(680);
    expect(findTooltipWidth(map, measureText(10_000_000))).toBe(984);
  });

  it('is not wider than a narrow map', () => {
    expect(findTooltipWidth({ width: 300, height: 600 }, measureText(1000))).toBe(284);
  });
});
