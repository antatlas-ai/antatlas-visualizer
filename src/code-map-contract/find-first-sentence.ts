// The first sentence of a description of a feature. The page (a station and the list of «Feature tree») and the card
// of the repo (S67a) show it. No `node:` modules: the page uses this file.

/** The first sentence of a description: the text up to the first `.`, `!` or `?` before a space or the end. */
export function findFirstSentence(text: string): string {
  const match = /^.*?[.!?](?=\s|$)/s.exec(text.trim());
  return match ? match[0] : text.trim();
}
