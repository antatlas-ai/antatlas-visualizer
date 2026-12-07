// The reader of a report of the hook `edit-hook` (S60a) in a session log (S61d). The report has the format of S57b
// (`formatFunctionImpact` of `report-function-impact`): this feature does not import it, and the test reads a real
// report of the hook on this repo. The meter counts a search for a reported name after the report: the report did not
// save that search.

/** The names in a report that an agent can search for, and the tests of the report. */
export interface ImpactReportNames {
  /** The names of the reported functions, each one time, in the order of the report. */
  functionNames: string[];
  /** The names of the callers of the reported functions, each one time, in the order of the report. */
  callerNames: string[];
  /** True when the report names the test files of a function: a block `tests N:`. */
  hasTests: boolean;
}

/** A line of a function or of a caller: `<name> — <file>:<line> · <feature>`. The group is the name. */
const FUNCTION_LINE = /^(\S.*?) — .+:\d+ · /;

/** The caller of a function is the code of a file, not a function: the line has no name to search. */
const TOP_LEVEL_CODE = 'top-level code';

/** The indent of a line of a block of a function (`  called by N:`), and of an item of its lists (4 spaces). */
const BLOCK_INDENT = '  ';
const LIST_ITEM_INDENT = '    ';

const CALLER_LIST_TITLE = /^ {2}called by \d+:$/;
const TEST_LIST_TITLE = /^ {2}tests \d+:$/;

/**
 * The names of a report. A function line starts at the start of a line; a caller line comes after `called by N:`,
 * with 4 spaces. A name to search is the last part after a `.` (`Store.save` → `save`). The first line of the report
 * (`The impact of the edit of …`) and the lines of the new code have no name.
 */
export function readImpactReport(text: string): ImpactReportNames {
  const functionNames = new Set<string>();
  const callerNames = new Set<string>();
  let hasTests = false;
  let isCallerList = false;
  for (const line of text.split('\n').slice(1)) {
    if (line.startsWith(LIST_ITEM_INDENT)) {
      if (isCallerList) addSearchName(callerNames, line.slice(LIST_ITEM_INDENT.length));
    } else if (line.startsWith(BLOCK_INDENT)) {
      isCallerList = CALLER_LIST_TITLE.test(line);
      hasTests ||= TEST_LIST_TITLE.test(line);
    } else {
      isCallerList = false;
      addSearchName(functionNames, line);
    }
  }
  return { functionNames: [...functionNames], callerNames: [...callerNames], hasTests };
}

/** Adds the name of a function line or of a caller line to `names`; another line adds nothing. */
function addSearchName(names: Set<string>, line: string): void {
  const name = FUNCTION_LINE.exec(line)?.[1];
  if (name === undefined || name === TOP_LEVEL_CODE) return;
  const searchName = name.split('.').at(-1);
  if (searchName) names.add(searchName);
}
