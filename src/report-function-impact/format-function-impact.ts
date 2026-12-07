import { listFirstItems, toOneLineValue } from '../code-map-contract/to-one-line-value.ts';
import type { CallerTest, FunctionCaller, FunctionImpact, ImpactFeature } from './find-function-impact.ts';

// The short text of the report (S57b): a coding agent reads it after an edit of a function. It is plain text, not
// JSON: one block for each function, in the order of the impacts. The same impacts give the same text: no time, no
// random value and no sort.
//
// The names and the texts of the map are data, not instructions: each value is on one line (`toOneLineValue` of
// `code-map-contract`). The text has a budget of 2,048 bytes in UTF-8. A longer text keeps its first full lines and
// tells the number of the lines that it cuts.

/** The largest size of the text in UTF-8, with the line breaks and the line of the limit. */
const MAX_REPORT_BYTES = 2048;

const NO_CALLER_LINE = 'no caller on the map: the code can call it through a table or an interface';

const textEncoder = new TextEncoder();

/** The text of the report. An empty list gives an empty text: the code that calls it tells the reason. */
export function formatFunctionImpact(impacts: readonly FunctionImpact[]): string {
  return cutToByteLimit(impacts.flatMap(formatImpactBlock));
}

/** The lines of one function: the function, its callers, the other features and the tests. */
function formatImpactBlock({
  name,
  file,
  line,
  feature,
  callers,
  callingFeatures,
  tests,
  callerTests,
}: FunctionImpact): string[] {
  const lines = [`${toOneLineValue(name)} — ${toOneLineValue(file)}:${line} · ${formatFeature(feature)}`];
  if (callers.length === 0) {
    lines.push(`  ${NO_CALLER_LINE}`);
  } else {
    lines.push(`  called by ${callers.length}:`, ...listFirstItems(callers, formatCaller).map(indentListItem));
  }
  if (callingFeatures.length > 0) {
    const featureNames = listFirstItems(callingFeatures, formatFeature).join(', ');
    lines.push(`  other features ${callingFeatures.length}: ${featureNames}`);
  }
  if (tests.length > 0) {
    lines.push(`  tests ${tests.length}:`, ...listFirstItems(tests, formatTest).map(indentListItem));
  } else if (callerTests.length > 0) {
    // S64: no test file calls the function; the tests of its callers run it.
    lines.push(`  tests ${callerTests.length}:`, ...listFirstItems(callerTests, formatCallerTest).map(indentListItem));
  } else {
    lines.push('  tests: none');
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

function formatTest({ file, type }: FunctionImpact['tests'][number]): string {
  return `${toOneLineValue(file)} (${type})`;
}

/** A test file of a caller: `<file> (<type>) · through <caller>`; a caller can be the top-level code of a file. */
function formatCallerTest({ caller, ...test }: CallerTest): string {
  const through = caller.isTopLevelCode
    ? `top-level code — ${toOneLineValue(caller.file)}`
    : toOneLineValue(caller.name);
  return `${formatTest(test)} · through ${through}`;
}

function indentListItem(item: string): string {
  return `    ${item}`;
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
