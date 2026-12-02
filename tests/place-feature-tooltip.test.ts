import { describe, expect, it } from 'vitest';
import {
  findTooltipWidth,
  placeFeatureTooltip,
  SIDES_BELOW_FIRST,
  SIDES_NEXT_FIRST,
} from '../src/show-code-map/web-page/map-view/place-feature-tooltip.ts';

const map = { width: 1000, height: 600 };
const tooltip = { width: 320, height: 100 };

describe('the place of the tooltip of a feature, below first', () => {
  const place = (node: { left: number; top: number; right: number; bottom: number }) =>
    placeFeatureTooltip(node, tooltip, map, SIDES_BELOW_FIRST);

  it('is below the node, in the middle of it', () => {
    expect(place({ left: 400, top: 200, right: 600, bottom: 240 })).toEqual({ x: 340, y: 248 });
  });

  it('is above the node when the space below is too small', () => {
    expect(place({ left: 400, top: 500, right: 600, bottom: 540 })).toEqual({ x: 340, y: 392 });
  });

  it('stays inside the map at the left and at the right edge', () => {
    expect(place({ left: -20, top: 200, right: 100, bottom: 240 }).x).toBe(8);
    expect(place({ left: 900, top: 200, right: 1100, bottom: 240 }).x).toBe(672);
  });

  it('stays inside the map when a large node has no space above and below', () => {
    expect(place({ left: 300, top: 20, right: 700, bottom: 590 })).toEqual({ x: 340, y: 492 });
  });
});

describe('the place of the tooltip of a feature, next to its node', () => {
  const node = { left: 400, top: 200, right: 600, bottom: 260 };
  const place = (obstacles?: Parameters<typeof placeFeatureTooltip>[4], box = node) =>
    placeFeatureTooltip(box, tooltip, map, SIDES_NEXT_FIRST, obstacles);

  it('is at the right of the node, at its top', () => {
    expect(place()).toEqual({ x: 608, y: 200 });
  });

  it('is at the left without space at the right', () => {
    expect(place({}, { left: 700, top: 200, right: 900, bottom: 260 })).toEqual({ x: 372, y: 200 });
  });

  it('is below without space at the two sides', () => {
    expect(place({}, { left: 300, top: 200, right: 800, bottom: 260 })).toEqual({ x: 390, y: 268 });
  });

  it('stays inside the map when the node is at the bottom', () => {
    expect(place({}, { left: 400, top: 560, right: 600, bottom: 590 })).toEqual({ x: 608, y: 492 });
  });

  it('is at the first side that covers no other node', () => {
    const openedCards = [{ left: 640, top: 180, right: 880, bottom: 240 }];
    expect(place({ otherNodes: openedCards })).toEqual({ x: 72, y: 200 });
  });

  it('is at the first side with space when each side covers a node', () => {
    const otherNodes = [
      { left: 0, top: 0, right: 1000, bottom: 190 },
      { left: 640, top: 180, right: 880, bottom: 600 },
      { left: 0, top: 180, right: 390, bottom: 600 },
      { left: 400, top: 300, right: 600, bottom: 600 },
    ];
    expect(place({ otherNodes })).toEqual({ x: 608, y: 200 });
  });

  it('is not over the open panel', () => {
    const panel = { left: 12, top: 12, right: 392, bottom: 320 };
    const openedCards = [{ left: 640, top: 180, right: 880, bottom: 240 }];
    expect(place({ panel, otherNodes: openedCards })).toEqual({ x: 608, y: 200 });
    expect(place({ panel }, { left: 400, top: 200, right: 900, bottom: 590 })).toEqual({ x: 490, y: 92 });
  });

  it('is at the right of the panel when no side has space', () => {
    const panel = { left: 12, top: 12, right: 392, bottom: 590 };
    expect(place({ panel }, { left: 100, top: 20, right: 900, bottom: 590 })).toEqual({ x: 400, y: 492 });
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
