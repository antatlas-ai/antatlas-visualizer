import { describe, expect, it } from 'vitest';
import { makeTaskCardDecision, makeTaskCardRecord } from '../src/make-task-card/index.ts';
import { parseTaskCardRecords } from '../src/show-code-map/http-server/parse-task-card-records.ts';

// The records of `<git dir>/antatlas/task-cards.jsonl` on the board (S68d). The hook writes them with
// `makeTaskCardRecord`, and the board reads them with the schema of `code-map-contract`.

const time = new Date('2026-12-07T17:00:00.000Z');
const card = makeTaskCardRecord({
  time,
  sessionId: 's1',
  prompt: 'change the build of the map',
  modelMilliseconds: 4201,
  decision: { features: [{ id: 'n1', name: 'Build' }], way: 'model', text: 'AntAtlas card of the task\n«Build»' },
});
const noCard = makeTaskCardRecord({
  time: new Date('2026-12-07T17:01:00.000Z'),
  sessionId: 's1',
  prompt: 'go',
  modelMilliseconds: undefined,
  decision: { reason: 'the text has fewer than 3 words' },
});

describe('parseTaskCardRecords (S68d)', () => {
  it('reads each record that the hook writes, the newest first', () => {
    const text = `${JSON.stringify(card)}\n${JSON.stringify(noCard)}\n`;
    expect(parseTaskCardRecords(text)).toEqual([noCard, card]);
  });

  it('skips a line that is not JSON, a cut first line and a record of another shape, and keeps the other records', () => {
    const text = [
      '"prompt":"the end of a cut line"}',
      JSON.stringify(card),
      'not json',
      JSON.stringify({ time: 'x', sessionId: 's1', prompt: 'p', way: 'model' }),
      JSON.stringify({ ...card, bytes: -1 }),
      '',
      JSON.stringify(noCard),
      '',
    ].join('\n');
    expect(parseTaskCardRecords(text)).toEqual([noCard, card]);
  });

  it('reads a record of a subagent with the type of its agent, next to an old record without it (S68f)', () => {
    const subagentCard = { ...card, time: '2026-12-07T17:02:00.000Z', agentType: 'solo-developer' };
    const text = `${JSON.stringify(card)}\n${JSON.stringify(subagentCard)}\n`;
    expect(parseTaskCardRecords(text)).toEqual([subagentCard, card]);
  });

  it('gives no record for an empty file', () => {
    expect(parseTaskCardRecords('')).toEqual([]);
  });

  it('keeps only the newest records', () => {
    const lines = Array.from({ length: 5 }, (_, index) => JSON.stringify({ ...noCard, prompt: `task ${index}` }));
    expect(parseTaskCardRecords(lines.join('\n'), 2).map(({ prompt }) => prompt)).toEqual(['task 4', 'task 3']);
  });
});

describe('makeTaskCardDecision (S68d)', () => {
  it('gives the preview the same decision as the record, without the time, the session and the prompt', () => {
    const { time: _time, sessionId: _sessionId, prompt: _prompt, ...decision } = card;
    expect(
      makeTaskCardDecision({
        modelMilliseconds: 4201,
        decision: { features: [{ id: 'n1', name: 'Build' }], way: 'model', text: 'AntAtlas card of the task\n«Build»' },
      }),
    ).toEqual(decision);
  });
});
