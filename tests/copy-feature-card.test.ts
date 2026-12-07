import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  copyFeatureCard,
  type PageClipboard,
  readPageClipboard,
} from '../src/show-code-map/web-page/map-view/copy-feature-card.ts';

// The copy of the button «Copy for the agent» (S62d): with `ClipboardItem`, the clipboard gets the text that comes
// later, in the click handler; without it, `writeText` after the request.

const CARD = 'AntAtlas card of the feature «Build»\nTests 0:';

/** A fake clipboard: it keeps each copied text. `writeError`: the clipboard refuses the write. */
function makeClipboard({ hasClipboardItem = true, writeError = undefined as Error | undefined } = {}) {
  const copiedTexts: string[] = [];
  const pageClipboard: PageClipboard = {
    writeText: async (text) => {
      if (writeError) throw writeError;
      copiedTexts.push(text);
    },
    writeLaterText: hasClipboardItem
      ? async (textBlob) => {
          const blob = await textBlob;
          if (writeError) throw writeError;
          copiedTexts.push(await blob.text());
        }
      : undefined,
  };
  return { pageClipboard, copiedTexts };
}

/** The clipboard of a browser: `navigator.clipboard`, and `ClipboardItem` when the browser has it. */
function stubBrowserClipboard({ hasClipboardItem }: { hasClipboardItem: boolean }) {
  const writtenItems: Record<string, Promise<Blob>>[] = [];
  const writtenTexts: string[] = [];
  vi.stubGlobal('navigator', {
    clipboard: {
      write: async (items: { types: Record<string, Promise<Blob>> }[]) => {
        for (const item of items) writtenItems.push(item.types);
      },
      writeText: async (text: string) => {
        writtenTexts.push(text);
      },
    },
  });
  vi.stubGlobal(
    'ClipboardItem',
    hasClipboardItem
      ? class {
          types: Record<string, Promise<Blob>>;
          constructor(types: Record<string, Promise<Blob>>) {
            this.types = types;
          }
        }
      : undefined,
  );
  return { writtenItems, writtenTexts };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('copyFeatureCard', () => {
  it('gives the text that comes later to the clipboard', async () => {
    const { pageClipboard, copiedTexts } = makeClipboard();
    await copyFeatureCard(Promise.resolve(CARD), pageClipboard);
    expect(copiedTexts).toEqual([CARD]);
  });

  it('writes the text after the request without ClipboardItem', async () => {
    const { pageClipboard, copiedTexts } = makeClipboard({ hasClipboardItem: false });
    await copyFeatureCard(Promise.resolve(CARD), pageClipboard);
    expect(copiedTexts).toEqual([CARD]);
  });

  it('throws with the message of the server when the request fails, and copies nothing', async () => {
    for (const hasClipboardItem of [true, false]) {
      const { pageClipboard, copiedTexts } = makeClipboard({ hasClipboardItem });
      const failedRequest = Promise.reject(new Error('The stored map changed after the page loaded it.'));
      await expect(copyFeatureCard(failedRequest, pageClipboard)).rejects.toThrow(
        'The stored map changed after the page loaded it.',
      );
      expect(copiedTexts).toEqual([]);
    }
  });

  it('throws with the message of the clipboard when it refuses the write', async () => {
    const { pageClipboard } = makeClipboard({ writeError: new Error('Document is not focused.') });
    await expect(copyFeatureCard(Promise.resolve(CARD), pageClipboard)).rejects.toThrow('Document is not focused.');
  });

  it('tells a page without a clipboard', async () => {
    await expect(copyFeatureCard(Promise.reject(new Error('no card')), undefined)).rejects.toThrow(
      'the browser gives no clipboard to this page.',
    );
  });
});

describe('readPageClipboard', () => {
  it('writes a ClipboardItem of text/plain whose Blob has the text of the card', async () => {
    const { writtenItems, writtenTexts } = stubBrowserClipboard({ hasClipboardItem: true });
    await copyFeatureCard(Promise.resolve(CARD), readPageClipboard());
    expect(writtenItems.map((types) => Object.keys(types))).toEqual([['text/plain']]);
    const blob = await writtenItems[0]?.['text/plain'];
    expect(blob?.type).toBe('text/plain');
    expect(await blob?.text()).toBe(CARD);
    expect(writtenTexts).toEqual([]);
  });

  it('uses writeText in a browser without ClipboardItem', async () => {
    const { writtenItems, writtenTexts } = stubBrowserClipboard({ hasClipboardItem: false });
    await copyFeatureCard(Promise.resolve(CARD), readPageClipboard());
    expect(writtenTexts).toEqual([CARD]);
    expect(writtenItems).toEqual([]);
  });

  it('gives no clipboard when the browser gives none to the page', () => {
    vi.stubGlobal('navigator', {});
    expect(readPageClipboard()).toBeUndefined();
  });
});
