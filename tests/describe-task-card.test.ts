import { describe, expect, it } from 'vitest';
import {
  describeCardSize,
  describeRecordAgent,
  describeRecordTime,
  describeSelectionWay,
  findFirstPromptLine,
} from '../src/show-code-map/web-page/map-view/describe-task-card.ts';

// The texts of a record of the panel «Task cards» (S68d).

describe('describeRecordAgent (S68f)', () => {
  it('gives the type of the agent of a subagent card, and nothing for a card of a prompt of the user', () => {
    expect(describeRecordAgent({ agentType: 'solo-developer' })).toBe('subagent · solo-developer');
    expect(describeRecordAgent({})).toBeUndefined();
  });
});

describe('findFirstPromptLine', () => {
  it('gives the first line of the prompt', () => {
    expect(findFirstPromptLine('\n  change the build\nof the map')).toBe('change the build');
    expect(findFirstPromptLine('  ')).toBe('(empty)');
  });
});

describe('describeCardSize', () => {
  it('gives the bytes and the tokens as bytes / 4', () => {
    expect(describeCardSize(6234)).toBe('6,234 bytes · ≈ 1,559 tokens');
  });
});

describe('describeSelectionWay', () => {
  const card = { features: [], bytes: 1, text: 'x' };
  it('tells the way, and the time of the model', () => {
    expect(describeSelectionWay({ ...card, way: 'name' })).toBe('by name');
    expect(describeSelectionWay({ ...card, way: 'model', modelMilliseconds: 3412 })).toBe('by the model in 3.4 s');
  });

  it('tells the time of the model for a task without a card, and nothing when the model did not run', () => {
    expect(describeSelectionWay({ reason: 'no feature', modelMilliseconds: 900 })).toBe('the model ran in 0.9 s');
    expect(describeSelectionWay({ reason: 'a short text' })).toBeUndefined();
  });
});

describe('describeRecordTime', () => {
  it('gives the clock for a record of today, and the date too for another day', () => {
    const now = new Date(2026, 11, 7, 18, 0, 0);
    expect(describeRecordTime(new Date(2026, 11, 7, 17, 5, 9).toISOString(), now)).toBe('17:05:09');
    expect(describeRecordTime(new Date(2026, 11, 6, 9, 0, 0).toISOString(), now)).toBe('2026-12-06 09:00:00');
    expect(describeRecordTime('not a time', now)).toBe('not a time');
  });
});
