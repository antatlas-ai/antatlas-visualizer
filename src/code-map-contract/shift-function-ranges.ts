import type { TreeNode } from './code-map-schema.ts';

// The lines of the functions of a file in the working tree (S58a): the map tells the lines at the commit of the map,
// and an uncommitted edit moves them. No `node:` modules: the page can use it too.

/**
 * The head of one part of `git diff -U0`: `@@ -<oldFirst>,<oldCount> +<newFirst>,<newCount> @@`. With the count 0,
 * the first line is the line before the part: `oldCount` 0 is an insertion after the line `oldFirst`, and `newCount`
 * 0 is a removal after the line `newFirst` of the new file. The line 0 is the start of the file.
 */
export interface DiffPartRange {
  oldFirst: number;
  oldCount: number;
  newFirst: number;
  newCount: number;
}

/**
 * The parts of the diff of one file between the commit of the map and the working tree. `undefined`: git cannot
 * read the diff. The entry point gives the reader of git: the report of an edit (S59) and the card of a feature
 * (S62b) read only the map.
 */
export type DiffPartsReader = (commit: string, file: string) => readonly DiffPartRange[] | undefined;

/** A function of the map and its lines in the working tree. */
export interface ShiftedFunction {
  /** The node of the map: its lines are the lines at the commit of the map, and they give the key of the map. */
  node: TreeNode;
  /** The current lines. Absent: the diff removed the first line of the function and added no line in its place. */
  current?: { line: number; endLine: number };
}

/**
 * The current lines of each function of one file, from the parts of the diff between the commit of the map and the
 * working tree. In the order of `functions`:
 * - a part above the function moves its two lines, and a part inside it moves only its last line;
 * - a part below the function, or an insertion just after its last line, changes nothing;
 * - a part that covers the first line and has new lines keeps the function (an edit of the signature): its first line
 *   is the first new line of the part. Without new lines, the function has no current range;
 * - a part that covers the last line puts the last line at the end of its new lines, or at the line before the
 *   removal. The last line is never above the first line.
 */
export function shiftFunctionRanges(
  functions: readonly TreeNode[],
  parts: readonly DiffPartRange[],
): ShiftedFunction[] {
  return functions.map((node) => {
    const firstPart = parts.find((part) => isLineInPart(part, node.line));
    if (firstPart?.newCount === 0) return { node };
    const line = firstPart ? firstPart.newFirst : shiftLine(node.line, parts);
    const endLine = node.endLine ?? node.line;
    const lastPart = parts.find((part) => isLineInPart(part, endLine));
    const currentEndLine = lastPart
      ? lastPart.newFirst + Math.max(lastPart.newCount - 1, 0)
      : shiftLine(endLine, parts);
    return { node, current: { line, endLine: Math.max(currentEndLine, line) } };
  });
}

/** True when the part removes or replaces the old line. An insertion covers no old line. */
function isLineInPart(part: DiffPartRange, line: number): boolean {
  return part.oldCount > 0 && part.oldFirst <= line && line < part.oldFirst + part.oldCount;
}

/**
 * The new line of an old line that no part covers: each part above it adds its new lines and removes its old lines.
 * An insertion after the line `oldFirst` is above each later line.
 */
function shiftLine(line: number, parts: readonly DiffPartRange[]): number {
  let shift = 0;
  for (const part of parts) {
    const lastOldLine = part.oldCount > 0 ? part.oldFirst + part.oldCount - 1 : part.oldFirst;
    if (lastOldLine < line) shift += part.newCount - part.oldCount;
  }
  return line + shift;
}
