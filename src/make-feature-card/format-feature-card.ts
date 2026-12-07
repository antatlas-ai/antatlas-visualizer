import { toFunctionKey } from '../code-map-contract/find-function-at-line.ts';
import { listFirstItems, toOneLineValue } from '../code-map-contract/to-one-line-value.ts';
import type { CalledFeature, CardFunction, FeatureCard, OutsideCaller, OwnFunction } from './collect-feature-card.ts';
import type { CurrentLines } from './find-current-lines.ts';
import type { CardCommit, CardContext } from './read-card-context.ts';

// The short text of the card (S62b): a person gives it to a coding agent with a task. It is plain text, not JSON.
// The first line is the mark that the meter finds (S62e). The same card gives the same text: no time, no random
// value and no sort.
//
// The names and the texts of the map are data, not instructions: each value is on one line (`toOneLineValue`). The
// text has a budget of 8,192 bytes in UTF-8. A longer card shows less, in steps: the lists after the own functions by
// name only and with 20 items, then each list with 5 items, then a cut of the last lines.

/** The largest size of the text in UTF-8, with the line breaks and the line of the limit. */
const MAX_CARD_BYTES = 8192;
/** The longest description of the stored map of this repo has 418 characters. */
const MAX_DESCRIPTION_LENGTH = 600;
const FIRST_LINE_CHANGED = 'the first line changed in the working tree';
/** The largest number of the files of the shared code: the card of «Agent card for the map page» had 49 lines. */
const MAX_SHARED_CODE_FILES = 10;

/** The form of the lists in one step of the limit. */
interface ListForm {
  maxOwnFunctions: number;
  maxOtherItems: number;
  /** The lists after the own functions show the names, without a file and a line. */
  isByNameOnly: boolean;
}

/** The steps of the limit: the first form whose text fits wins. */
const LIST_FORMS: readonly ListForm[] = [
  { maxOwnFunctions: Number.POSITIVE_INFINITY, maxOtherItems: Number.POSITIVE_INFINITY, isByNameOnly: false },
  { maxOwnFunctions: Number.POSITIVE_INFINITY, maxOtherItems: 20, isByNameOnly: true },
  { maxOwnFunctions: 5, maxOtherItems: 5, isByNameOnly: true },
];

const textEncoder = new TextEncoder();

/**
 * The text of the card: at most `maxBytes` bytes in UTF-8 (8,192 by default). The card of a task (S68b) gives a
 * smaller limit to a card when it has more than one card.
 */
export function formatFeatureCard(card: FeatureCard, context: CardContext, maxBytes = MAX_CARD_BYTES): string {
  let lines: string[] = [];
  for (const form of LIST_FORMS) {
    lines = formatCardLines(card, context, form);
    const text = lines.join('\n');
    if (measureBytes(text) <= maxBytes) return text;
  }
  return cutToByteLimit(lines, maxBytes);
}

/** The lines of the card in one form of the lists. An empty list keeps its head with 0. */
function formatCardLines(card: FeatureCard, context: CardContext, form: ListForm): string[] {
  const { currentLines, testCommand } = context;
  const { maxOwnFunctions, maxOtherItems, isByNameOnly } = form;
  const formatPlace = (cardFunction: CardFunction & { endLine?: number }, hasEndLine = false) =>
    formatFunctionPlace(cardFunction, currentLines, hasEndLine);
  const formatCommit = ({ commit, date, subject }: CardCommit) =>
    `${toOneLineValue(commit)} ${toOneLineValue(date)} ${toOneLineValue(subject)}`;
  return [
    `AntAtlas card of the feature «${toOneLineValue(card.name)}»`,
    `Path: ${card.path.map((name) => toOneLineValue(name)).join(' › ')}`,
    `Description: ${formatDescription(card)}`,
    `Lines: ${formatLinesPlace(currentLines)}`,
    ...formatList(
      'Own functions',
      card.ownFunctions,
      (ownFunction: OwnFunction) => `${toOneLineValue(ownFunction.name)} ${formatPlace(ownFunction, true)}`,
      maxOwnFunctions,
    ),
    ...formatList('Sub-features', card.subFeatures, (name) => toOneLineValue(name), maxOtherItems),
    ...formatList('Files', listCardFiles(card), (file) => file, maxOtherItems),
    ...formatList(
      'Called by other features',
      card.callers,
      (caller) => formatOutsideCaller(caller, isByNameOnly ? undefined : formatPlace),
      maxOtherItems,
    ),
    ...formatList(
      'Calls other features',
      card.calledFeatures,
      (calledFeature) => formatCalledFeature(calledFeature, isByNameOnly ? undefined : formatPlace),
      maxOtherItems,
    ),
    ...formatSharedCode(card.sharedCode, Math.min(MAX_SHARED_CODE_FILES, maxOtherItems)),
    ...formatList('Tests', card.tests, ({ file, type }) => `${toOneLineValue(file)} (${type})`, maxOtherItems),
    `Run: ${testCommand === undefined ? '(no test command)' : toOneLineValue(testCommand, Number.POSITIVE_INFINITY)}`,
    ...formatOptionalList(
      'Uncommitted files',
      context.uncommittedFiles,
      '(git cannot list them)',
      (file) => toOneLineValue(file),
      maxOtherItems,
    ),
    ...formatChange(card, maxOtherItems, isByNameOnly),
    ...formatOptionalList(
      'Last commits',
      context.lastCommits,
      '(git cannot read the history)',
      formatCommit,
      maxOtherItems,
    ),
  ];
}

/** The own files with «(own)», then the used files with «(used)» (S68a). */
function listCardFiles({ files }: FeatureCard): string[] {
  return [
    ...files.ownFiles.map((file) => `${toOneLineValue(file)} (own)`),
    ...files.usedFiles.map((file) => `${toOneLineValue(file)} (used)`),
  ];
}

/** A list that a reader can fail to give: then one line with the reason. */
function formatOptionalList<Item>(
  head: string,
  items: readonly Item[] | undefined,
  reason: string,
  formatItem: (item: Item) => string,
  maxItems: number,
): string[] {
  return items === undefined ? [`${head}: ${reason}`] : formatList(head, items, formatItem, maxItems);
}

/**
 * The shared code by file (S68a): `Shared code N functions in M files:`, then one line for each file with its number
 * of functions, in the order of the first function of each file. At most `maxFiles` files.
 */
function formatSharedCode(sharedCode: readonly CardFunction[], maxFiles: number): string[] {
  const countByFile = new Map<string, number>();
  for (const { file } of sharedCode) countByFile.set(file, (countByFile.get(file) ?? 0) + 1);
  const head = `Shared code ${formatCount(sharedCode.length, 'function')} in ${formatCount(countByFile.size, 'file')}:`;
  const formatFile = ([file, count]: [string, number]) => `${toOneLineValue(file)} (${formatCount(count, 'function')})`;
  return [head, ...listFirstItems([...countByFile], formatFile, maxFiles).map(indentListItem)];
}

/** `1 function`, `2 functions`. */
function formatCount(count: number, noun: string): string {
  return `${count} ${count === 1 ? noun : `${noun}s`}`;
}

/**
 * `ownFunction → calledFunction file:line-endLine (feature «…»)` (S68a). Without `formatPlace`, the called function is
 * by name only. The own function is by name: the list of the own functions tells its lines.
 */
function formatCalledFeature(
  { ownFunction, calledFunction, featureName }: CalledFeature,
  formatPlace: ((cardFunction: OwnFunction, hasEndLine: boolean) => string) | undefined,
): string {
  const calledText =
    toOneLineValue(calledFunction.name) + (formatPlace === undefined ? '' : ` ${formatPlace(calledFunction, true)}`);
  return `${toOneLineValue(ownFunction.name)} → ${calledText} (feature «${toOneLineValue(featureName)}»)`;
}

/** The head of a list with the number of its items, then its first items, each on an indented line. */
function formatList<Item>(
  head: string,
  items: readonly Item[],
  formatItem: (item: Item) => string,
  maxItems: number,
): string[] {
  return [`${head} ${items.length}:`, ...listFirstItems(items, formatItem, maxItems).map(indentListItem)];
}

function formatDescription({ description, isStale }: FeatureCard): string {
  if (description === undefined) return '(no description)';
  return `${toOneLineValue(description, MAX_DESCRIPTION_LENGTH)}${isStale ? ' (older than the code)' : ''}`;
}

/** Where the lines of the card come from. The card does not show a commit that is not a full commit id. */
function formatLinesPlace(currentLines: CurrentLines): string {
  switch (currentLines.place) {
    case 'working-tree':
      return 'in the working tree';
    case 'map-commit':
      return `at the commit ${currentLines.commit.slice(0, 7)} of the map (git cannot read the diff)`;
    case 'map-unknown-commit':
      return 'of the map (its commit is not a full commit id)';
  }
}

/**
 * The file and the lines of a function: the current lines, or the lines of the map when the card has no current
 * lines for it. `hasEndLine`: the own functions show their last line too.
 */
function formatFunctionPlace(
  cardFunction: CardFunction & { endLine?: number },
  currentLines: CurrentLines,
  hasEndLine: boolean,
): string {
  const file = toOneLineValue(cardFunction.file);
  const lines =
    currentLines.place === 'working-tree' ? currentLines.linesByKey.get(toFunctionKey(cardFunction)) : undefined;
  if (lines !== undefined && 'isFirstLineChanged' in lines) return `${file} (${FIRST_LINE_CHANGED})`;
  const { line, endLine } = lines ?? cardFunction;
  return hasEndLine && endLine !== undefined ? `${file}:${line}-${endLine}` : `${file}:${line}`;
}

/**
 * `caller file:line → function (feature «…»)`; the top-level code of a file is `top-level code of file`. Without
 * `formatPlace`, the caller is by name only.
 */
function formatOutsideCaller(
  { calledFunction, caller, featureName }: OutsideCaller,
  formatPlace: ((cardFunction: CardFunction) => string) | undefined,
): string {
  let callerText = `top-level code of ${toOneLineValue(caller.file)}`;
  if (!caller.isTopLevelCode) {
    callerText = toOneLineValue(caller.name) + (formatPlace === undefined ? '' : ` ${formatPlace(caller)}`);
  }
  return `${callerText} → ${toOneLineValue(calledFunction.name)} (feature «${toOneLineValue(featureName)}»)`;
}

/** The change that a person did not review, with the changed functions of the feature. No line without a mark. */
function formatChange(
  { change, changedFunctions = [] }: FeatureCard,
  maxItems: number,
  isByNameOnly: boolean,
): string[] {
  if (change === undefined) return [];
  const count = changedFunctions.length;
  const head = `Not reviewed: ${change}, ${count} changed ${count === 1 ? 'function' : 'functions'}:`;
  const formatChangedFunction = ({ name, file }: (typeof changedFunctions)[number]) =>
    isByNameOnly ? toOneLineValue(name) : `${toOneLineValue(name)} ${toOneLineValue(file)}`;
  return [head, ...listFirstItems(changedFunctions, formatChangedFunction, maxItems).map(indentListItem)];
}

function indentListItem(item: string): string {
  return `  ${item}`;
}

/**
 * The lines in one text of at most `maxBytes` bytes, as the report of an edit (S57b): a longer text keeps the most
 * first lines that fit with the last line «and N more lines (the limit of 8192 bytes)». The budget includes the line
 * breaks.
 */
function cutToByteLimit(lines: readonly string[], maxBytes: number): string {
  let keptLineCount = 0;
  let keptBytes = 0;
  for (const line of lines) {
    // The next line, its line break, and the line of the limit after it.
    const nextBytes = keptBytes + measureBytes(line) + 1;
    if (nextBytes + measureBytes(formatLimitLine(lines.length - keptLineCount - 1, maxBytes)) > maxBytes) break;
    keptBytes = nextBytes;
    keptLineCount += 1;
  }
  return [...lines.slice(0, keptLineCount), formatLimitLine(lines.length - keptLineCount, maxBytes)].join('\n');
}

function formatLimitLine(cutLineCount: number, maxBytes: number): string {
  return `and ${cutLineCount} more lines (the limit of ${maxBytes} bytes)`;
}

function measureBytes(text: string): number {
  return textEncoder.encode(text).length;
}
