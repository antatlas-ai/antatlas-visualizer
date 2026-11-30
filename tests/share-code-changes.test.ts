import { describe, expect, it, vi } from 'vitest';
import type { CodeChangeEvent } from '../src/code-map-contract/code-change-events.ts';
import { queueCodeChanges, shareCodeChanges } from '../src/show-code-map/http-server/share-code-changes.ts';

/** A send that the test finishes: it keeps the sent events. */
function createSlowSend() {
  const sent: CodeChangeEvent[] = [];
  let finishSend = (): void => {};
  const send = (event: CodeChangeEvent) => {
    sent.push(event);
    return new Promise<void>((resolve) => {
      finishSend = resolve;
    });
  };
  return { sent, send, finishSend: () => finishSend() };
}

describe('queueCodeChanges', () => {
  it('sends one event at a time, and one event for all of the changes during a write', async () => {
    const { sent, send, finishSend } = createSlowSend();
    const onCodeChange = queueCodeChanges(send);
    onCodeChange('code-change');
    onCodeChange('code-change');
    onCodeChange('map-change');
    onCodeChange('code-change');
    expect(sent).toEqual(['code-change']);
    finishSend();
    await vi.waitFor(() => expect(sent).toEqual(['code-change', 'map-change']));
    finishSend();
    await vi.waitFor(() => {
      onCodeChange('code-change');
      expect(sent).toEqual(['code-change', 'map-change', 'code-change']);
    });
  });

  it('does not lose a change that comes at the end of a write', async () => {
    const { sent, send, finishSend } = createSlowSend();
    const onCodeChange = queueCodeChanges(send);
    onCodeChange('code-change');
    finishSend();
    onCodeChange('map-change');
    await vi.waitFor(() => expect(sent).toEqual(['code-change', 'map-change']));
  });

  it('sends the next change after a write that failed', async () => {
    const send = vi.fn<(event: CodeChangeEvent) => Promise<void>>().mockRejectedValueOnce(new Error('closed'));
    const onCodeChange = queueCodeChanges(send);
    onCodeChange('code-change');
    await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
    await new Promise((resolve) => setTimeout(resolve, 0));
    onCodeChange('map-change');
    await vi.waitFor(() => expect(send).toHaveBeenLastCalledWith('map-change'));
  });
});

describe('shareCodeChanges', () => {
  it('gives each change to each page until the page leaves, and ends each page when the server stops', () => {
    const feed = shareCodeChanges();
    const first = { onCodeChange: vi.fn(), onEnd: vi.fn() };
    const second = { onCodeChange: vi.fn(), onEnd: vi.fn() };
    feed.subscribe(first);
    const removeSecond = feed.subscribe(second);
    feed.publish('code-change');
    removeSecond();
    feed.publish('map-change');
    feed.end();
    feed.publish('code-change');
    expect(first.onCodeChange.mock.calls).toEqual([['code-change'], ['map-change']]);
    expect(second.onCodeChange.mock.calls).toEqual([['code-change']]);
    expect(first.onEnd).toHaveBeenCalledOnce();
    expect(second.onEnd).not.toHaveBeenCalled();
  });
});
