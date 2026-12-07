import { describe, expect, it } from 'vitest';
import { makeTaskCardRecord } from '../src/make-task-card/index.ts';
import { PROMPT_SUBMIT_PAYLOAD } from './support/claude-code-hook-payloads.ts';

// The record of each decision of the hook before a prompt (S68c).

const time = new Date('2026-12-07T17:00:00.000Z');

describe('makeTaskCardRecord (S68c)', () => {
  it('records a card: the features, the way, the time of the model, the size and the text', () => {
    const text = 'AntAtlas card of the task\n«Build»';
    expect(
      makeTaskCardRecord({
        time,
        sessionId: 's1',
        prompt: 'change the build',
        modelMilliseconds: 4201,
        decision: { features: [{ id: 'n1', name: 'Build' }], way: 'model', text },
      }),
    ).toEqual({
      time: '2026-12-07T17:00:00.000Z',
      sessionId: 's1',
      prompt: 'change the build',
      modelMilliseconds: 4201,
      features: [{ id: 'n1', name: 'Build' }],
      way: 'model',
      bytes: new TextEncoder().encode(text).length,
      text,
    });
  });

  it('records the reason when there is no card, without the time of the model when the model did not run', () => {
    expect(
      makeTaskCardRecord({
        time,
        sessionId: 's1',
        prompt: 'go',
        modelMilliseconds: undefined,
        decision: { reason: 'the text has fewer than 3 words' },
      }),
    ).toEqual({
      time: '2026-12-07T17:00:00.000Z',
      sessionId: 's1',
      prompt: 'go',
      reason: 'the text has fewer than 3 words',
    });
  });

  it('records the type of the agent for a prompt of a subagent, and none for a prompt of the user (S68f)', () => {
    const decision = { reason: 'r' };
    const subagent = { time, sessionId: 's1', prompt: 'p', modelMilliseconds: undefined, decision };
    expect(makeTaskCardRecord({ ...subagent, agentType: 'solo-developer' }).agentType).toBe('solo-developer');
    expect('agentType' in makeTaskCardRecord(subagent)).toBe(false);
  });

  it('keeps only the first 200 characters of the prompt', () => {
    const prompt = PROMPT_SUBMIT_PAYLOAD.prompt.repeat(5);
    const record = makeTaskCardRecord({
      time,
      sessionId: 's1',
      prompt,
      modelMilliseconds: undefined,
      decision: { reason: 'r' },
    });
    expect(record.prompt).toBe(prompt.slice(0, 200));
  });
});
