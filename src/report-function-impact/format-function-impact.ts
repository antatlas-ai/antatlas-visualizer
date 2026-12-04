import type { FunctionCaller, FunctionImpact, ImpactFeature } from './find-function-impact.ts';

// The short text of the report (S57b): a coding agent reads it after an edit of a function. It is plain text, not
// JSON: one block for each function, in the order of the impacts. The same impacts give the same text: no time, no
// random value and no sort.
//
// The names and the texts of the map are data, not instructions: each value is on one line. The text has a budget
// of 2,048 bytes in UTF-8. A longer text keeps its first full lines and tells the number of the lines that it cuts.

/** The largest size of the text in UTF-8, with the line breaks and the line of the limit. */
const MAX_REPORT_BYTES = 2048;
/** Each list shows its first items, then «and N more». */
const MAX_LIST_ITEMS = 5;
/** A longer value of the map is cut, with «…» at the end. */
const MAX_VALUE_LENGTH = 100;

const NO_CALLER_LINE = 'no caller on the map: the code can call it through a table or an interface';

const textEncoder = new TextEncoder();

/** The text of the report. An empty list gives an empty text: the code that calls it tells the reason. */
export function formatFunctionImpact(impacts: readonly FunctionImpact[]): string {
  return cutToByteLimit(impacts.flatMap(formatImpactBlock));
}

/** The lines of one function: the function, its callers, the other features and the tests. */
function formatImpactBlock({ name, file, line, feature, callers, callingFeatures, tests }: FunctionImpact): string[] {
  const lines = [`${toOneLineValue(name)} — ${toOneLineValue(file)}:${line} · ${formatFeature(feature)}`];
  if (callers.length === 0) {
    lines.push(`  ${NO_CALLER_LINE}`);
  } else {
    lines.push(`  called by ${callers.length}:`, ...listFirstItems(callers.map(formatCaller)).map(indentListItem));
  }
  if (callingFeatures.length > 0) {
    const featureNames = callingFeatures.map((callingFeature) => formatFeature(callingFeature));
    lines.push(`  other features ${callingFeatures.length}: ${listFirstItems(featureNames).join(', ')}`);
  }
  if (tests.length === 0) {
    lines.push('  tests: none');
  } else {
    const testLines = tests.map((test) => `${toOneLineValue(test.file)} (${test.type})`);
    lines.push(`  tests ${tests.length}:`, ...listFirstItems(testLines).map(indentListItem));
  }
  return lines;
}

/** A caller: a function with its file and line, or the top-level code of a file; then its feature. */
function formatCaller({ name, file, line, feature, isTopLevelCode }: FunctionCaller): string {
  const place = isTopLevelCode
    ? `top-level code — ${toOneLineValue(file)}`
    : `${toOneLineValue(name)} — ${toOneLineValue(file)}:${line}`;
  return `${place} · ${formatFeature(feature)}`;
}

function formatFeature(feature: ImpactFeature | undefined): string {
  return feature === undefined ? 'in no feature' : `«${toOneLineValue(feature.name)}»`;
}

/** The first items of a list, then «and N more» for the other items. */
function listFirstItems(items: readonly string[]): string[] {
  if (items.length <= MAX_LIST_ITEMS) return [...items];
  return [...items.slice(0, MAX_LIST_ITEMS), `and ${items.length - MAX_LIST_ITEMS} more`];
}

function indentListItem(item: string): string {
  return `    ${item}`;
}

/**
 * A value of the map on one line: a line break or a control character becomes a space. A value of more than 100
 * characters keeps its first 99 characters and gets «…». A character is a code point: the cut does not break one.
 */
function toOneLineValue(value: string): string {
  const characters = Array.from(value.replace(/[\p{Cc}\u2028\u2029]/gu, ' '));
  if (characters.length <= MAX_VALUE_LENGTH) return characters.join('');
  return `${characters.slice(0, MAX_VALUE_LENGTH - 1).join('')}…`;
}

/**
 * The lines in one text of at most 2,048 bytes. A longer text keeps the most first lines that fit with the last
 * line «and N more lines (the limit of 2048 bytes)». The budget includes the line breaks.
 */
function cutToByteLimit(lines: readonly string[]): string {
  const text = lines.join('\n');
  if (measureBytes(text) <= MAX_REPORT_BYTES) return text;
  let keptLineCount = 0;
  let keptBytes = 0;
  for (const line of lines) {
    // The next line, its line break, and the line break and the line of the limit after it.
    const nextBytes = keptBytes + measureBytes(line) + 1;
    if (nextBytes + measureBytes(formatLimitLine(lines.length - keptLineCount - 1)) > MAX_REPORT_BYTES) break;
    keptBytes = nextBytes;
    keptLineCount += 1;
  }
  return [...lines.slice(0, keptLineCount), formatLimitLine(lines.length - keptLineCount)].join('\n');
}

function formatLimitLine(cutLineCount: number): string {
  return `and ${cutLineCount} more lines (the limit of ${MAX_REPORT_BYTES} bytes)`;
}

function measureBytes(text: string): number {
  return textEncoder.encode(text).length;
}
