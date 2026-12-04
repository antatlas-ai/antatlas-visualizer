import type { CodeMap, TreeNode } from '../code-map-contract/code-map-schema.ts';
import { CommitIdSchema } from '../code-map-contract/feature-changes-schema.ts';
import type { DiffPartRange } from '../code-map-contract/shift-function-ranges.ts';
import { findEditedFunctions } from './find-edited-functions.ts';
import { findFunctionImpact } from './find-function-impact.ts';
import { formatFunctionImpact, listFirstItems, toOneLineValue } from './format-function-impact.ts';

// The report for the edited lines of a file (S59): the command `impact` and the hook of Claude Code (S60a) use it.
// The map tells the functions at the commit of the map; the diff from that commit to the working tree tells how the
// uncommitted edits moved them.

/**
 * The parts of the diff of one file between the commit of the map and the working tree. `undefined`: git cannot
 * read the diff. The entry point gives the reader of git: this feature reads only the map.
 */
export type DiffPartsReader = (commit: string, file: string) => readonly DiffPartRange[] | undefined;

/** The edited lines of the file in the working tree: `first` ≤ `last`. */
export interface EditedLineRange {
  first: number;
  last: number;
}

/**
 * The text of the report and the number of the edited functions of the map, or the problem that stops it. The hook of
 * Claude Code (S60a) gives the report to the agent only when the edit changed a function of the map.
 */
export type EditImpactReport = { text: string; editedFunctionCount: number } | { problem: string };

/** The stored map: the code that calls it reads `.antatlas/map.json`. */
export type EditImpactMap = Pick<CodeMap, 'root' | 'unreached' | 'features' | 'tests'> & { commit: string };

/**
 * The impact of the edit of the lines of a file: the first line, the report of each edited function of the map
 * (`formatFunctionImpact`), and one line for each continuous range of the lines in no function of the map. A file
 * that is not on the map gives one line, and the diff is not read. `file` is the path from the root of the repo.
 * `lines` has one range for the command `impact`, and one range for each part of an edit of Claude Code: an `Edit`
 * with `replace_all` changes more than one place (S60a). `removalPoints` are the lines before the removals of an edit
 * of Claude Code (`findEditedFunctions`, qa of S60a). The first line and the lines of the new code show their first 5
 * items, then «and N more», as the lists of `formatFunctionImpact`: an `Edit` with `replace_all` can change thousands
 * of places (qa of S60a). A commit of the map that is not a full commit id is a problem: the report does not show it
 * (qa of S59).
 */
export function reportEditImpact({
  map,
  file,
  lines,
  removalPoints = [],
  readDiffParts,
}: {
  map: EditImpactMap;
  file: string;
  lines: readonly EditedLineRange[];
  removalPoints?: readonly number[];
  readDiffParts: DiffPartsReader;
}): EditImpactReport {
  // The map is a file of the repo: a line break in its commit can add a false line to the report.
  if (!CommitIdSchema.safeParse(map.commit).success) {
    return { problem: 'the commit of the stored map is not a full commit id' };
  }
  const fileText = toOneLineValue(file);
  if (!isFileOnMap(map, file)) {
    return { text: `${fileText} is not on the map at ${map.commit}`, editedFunctionCount: 0 };
  }
  const parts = readDiffParts(map.commit, file);
  if (parts === undefined) {
    return { problem: `git cannot read the diff of ${fileText} from the commit of the map ${map.commit}` };
  }
  const editedLines = lines.flatMap(({ first, last }) =>
    Array.from({ length: last - first + 1 }, (_, index) => first + index),
  );
  const { functionKeys, newCodeLines } = findEditedFunctions(map, file, editedLines, parts, removalPoints);
  const impactText = formatFunctionImpact(findFunctionImpact(map, functionKeys));
  const newCodeTexts = listFirstItems(
    findContinuousRanges(newCodeLines),
    ({ first, last }) =>
      `lines ${first}-${last} of ${fileText} are in no function of the map: new code or top-level code`,
  );
  const places: EditPlace[] = [...lines, ...removalPoints.map((point) => ({ removalAfter: point }))];
  const placesText = listFirstItems(places, formatEditPlace).join(', ');
  const firstLine = `The impact of the edit of ${fileText} ${placesText} (the map at ${map.commit.slice(0, 7)}):`;
  return {
    text: [firstLine, ...(impactText === '' ? [] : [impactText]), ...newCodeTexts].join('\n'),
    editedFunctionCount: functionKeys.size,
  };
}

/** A place of the edit: a range of the edited lines, or a removal after a line. */
type EditPlace = EditedLineRange | { removalAfter: number };

/** `12-14` for the lines, `removal after 20` for a removal, `removal at the start` for a removal before the line 1. */
function formatEditPlace(place: EditPlace): string {
  if (!('removalAfter' in place)) return `${place.first}-${place.last}`;
  return place.removalAfter === 0 ? 'removal at the start' : `removal after ${place.removalAfter}`;
}

/** True when a node of the tree or of `unreached` is in the file. */
function isFileOnMap({ root, unreached = [] }: Pick<CodeMap, 'root' | 'unreached'>, file: string): boolean {
  const hasFileNode = (node: TreeNode): boolean => node.file === file || node.children.some(hasFileNode);
  return hasFileNode(root) || unreached.some((unreachedFile) => unreachedFile.nodes.some(hasFileNode));
}

/** The continuous ranges of the lines. The lines are in order, each line one time. */
function findContinuousRanges(sortedLines: readonly number[]): EditedLineRange[] {
  const ranges: EditedLineRange[] = [];
  for (const line of sortedLines) {
    const lastRange = ranges.at(-1);
    if (lastRange !== undefined && lastRange.last === line - 1) lastRange.last = line;
    else ranges.push({ first: line, last: line });
  }
  return ranges;
}
