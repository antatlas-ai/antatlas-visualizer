// The card of a feature in the prompt of a task (S62e): the meter compares the tasks with a card and the tasks without
// a card. The meter keeps its own copy of the mark of the card (S62b): it does not import `make-feature-card`. The test
// of this module gives the output of `formatFeatureCard` to `hasFeatureCard`: a change of the card then fails it.

/** The first line of a card: `AntAtlas card of the feature «<name>»`, the full line. */
const CARD_FIRST_LINE = /^AntAtlas card of the feature «.*»$/;
/** The start of the second line of a card. */
const CARD_PATH_START = 'Path: ';

/**
 * True when a line of the prompt is the first line of a card and the next line starts with `Path: `. The card can be
 * anywhere in the prompt. A text that only names the mark, also on a line of its own, does not count.
 */
export function hasFeatureCard(prompt: string): boolean {
  const lines = prompt.split(/\r?\n/);
  return lines.some(
    (line, index) => CARD_FIRST_LINE.test(line) && (lines[index + 1]?.startsWith(CARD_PATH_START) ?? false),
  );
}
