import { describe, expect, it } from 'vitest';
import {
  describeCardPosition,
  describeCardReceiver,
  describeCardSize,
  describeRecordAgent,
  describeRecordTime,
  describeSelectionWay,
  findFirstPromptLine,
  findSentCards,
} from '../src/show-code-map/web-page/map-view/describe-task-card.ts';

describe('describeCardPosition and describeCardReceiver (the panel «Agent context»)', () => {
  it('tells the position with the count, and the receiver in words', () => {
    expect(describeCardPosition(0, 13)).toBe('Card 1 of 13 · the newest');
    expect(describeCardPosition(2, 13)).toBe('Card 3 of 13');
    expect(describeCardReceiver({ agentType: 'solo-designer' })).toBe('the subagent solo-designer');
    expect(describeCardReceiver({})).toBe('the agent of the session');
  });
});

describe('findSentCards (the panel «Agent context»)', () => {
  const card = (time: string) => ({
    time,
    sessionId: 's1',
    prompt: 'change the board',
    features: [{ id: 'n1', name: 'Board' }],
    way: 'name' as const,
    bytes: 10,
    text: `card ${time}`,
  });
  const noCard = { time: 't3', sessionId: 's1', prompt: 'go', reason: 'the text has fewer than 3 words' };

  it('keeps only the records with a card, the newest first, and a new record keeps the key of an older card', () => {
    const before = findSentCards([noCard, card('t2'), card('t1')]);
    expect(before.map((sent) => sent.record.text)).toEqual(['card t2', 'card t1']);
    const after = findSentCards([card('t4'), noCard, card('t2'), card('t1')]);
    expect(after[1]?.key).toBe(before[0]?.key);
  });
});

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
