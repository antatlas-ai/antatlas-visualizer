/** The clipboard of the browser, as the copy of a card uses it. A test gives a fake one. */
export interface PageClipboard {
  /** `navigator.clipboard.writeText`. */
  writeText: (text: string) => Promise<void>;
  /**
   * `navigator.clipboard.write` with a `ClipboardItem` of `text/plain` whose text comes later. Absent: the browser has
   * no `ClipboardItem`.
   */
  writeLaterText?: ((textBlob: Promise<Blob>) => Promise<void>) | undefined;
}

/** The parts of the browser that the copy uses. The types of Node do not have them: the tests run in Node. */
interface ClipboardGlobals {
  navigator?: {
    clipboard?: { write: (items: unknown[]) => Promise<void>; writeText: (text: string) => Promise<void> };
  };
  ClipboardItem?: new (items: Record<string, Promise<Blob>>) => unknown;
}

/** The clipboard of this page. `undefined`: the browser gives no clipboard to the page. */
export function readPageClipboard(): PageClipboard | undefined {
  const browser = globalThis as unknown as ClipboardGlobals;
  const clipboard = browser.navigator?.clipboard;
  const ClipboardItemClass = browser.ClipboardItem;
  if (clipboard === undefined) return undefined;
  return {
    writeText: (text) => clipboard.writeText(text),
    writeLaterText:
      ClipboardItemClass && ((textBlob) => clipboard.write([new ClipboardItemClass({ 'text/plain': textBlob })])),
  };
}

/**
 * Copies the card of a feature into the clipboard (S62d). Call it in the click handler, before the text comes: with
 * `ClipboardItem`, the browser keeps the user gesture of the click while the server makes the card (Safari needs
 * it). Without `ClipboardItem`, it writes the text after the request. Throws with the message of the server, or of the
 * clipboard.
 */
export async function copyFeatureCard(
  cardText: Promise<string>,
  pageClipboard: PageClipboard | undefined,
): Promise<void> {
  if (pageClipboard === undefined) {
    // The page does not wait for the request: its failure is not a second error.
    cardText.catch(() => {});
    throw new Error('the browser gives no clipboard to this page.');
  }
  const { writeText, writeLaterText } = pageClipboard;
  if (writeLaterText === undefined) {
    await writeText(await cardText);
    return;
  }
  const textBlob = cardText.then((text) => new Blob([text], { type: 'text/plain' }));
  // A clipboard that fails first does not read the text: its failure is not a second error.
  textBlob.catch(() => {});
  // A failed request gives the message of the server: it fails before the clipboard, which waits for the text.
  await Promise.all([cardText, writeLaterText(textBlob)]);
}
