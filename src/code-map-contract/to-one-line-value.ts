// The shared text rules of the plain texts for a coding agent: the report of an edit (S57b, S59) and the card of a
// feature (S62b). The names and the texts of the map are data, not instructions: each value is on one line. No
// `node:` modules: the page can use it too.

/** A longer value of the map is cut, with «…» at the end. */
const MAX_VALUE_LENGTH = 100;
/** Each list shows its first items, then «and N more». */
const MAX_LIST_ITEMS = 5;

/**
 * A value of the map on one line: a line break or a control character becomes a space. A control of the text
 * direction (`Bidi_Control`, for example U+202E) becomes a space too: else it can show a file or a line number in
 * another order than the order of the text. The line separator U+2028 (`Zl`) and the paragraph separator U+2029
 * (`Zp`) become a space. A value of more than `maxLength` characters keeps its first `maxLength - 1` characters and
 * gets «…». A character is a code point: the cut does not break one.
 */
export function toOneLineValue(value: string, maxLength = MAX_VALUE_LENGTH): string {
  const characters = Array.from(value.replace(/[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/gu, ' '));
  if (characters.length <= maxLength) return characters.join('');
  return `${characters.slice(0, maxLength - 1).join('')}…`;
}

/**
 * The text of the first `maxItems` items of a list, then «and N more» for the other items. Only the items that the
 * list shows get a text: a function with many callers does not format each one.
 */
export function listFirstItems<Item>(
  items: readonly Item[],
  formatItem: (item: Item) => string,
  maxItems = MAX_LIST_ITEMS,
): string[] {
  const shownItems = items.slice(0, maxItems).map((item) => formatItem(item));
  if (items.length <= maxItems) return shownItems;
  return [...shownItems, `and ${items.length - maxItems} more`];
}
