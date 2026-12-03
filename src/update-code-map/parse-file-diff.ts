import type { DiffLine, DiffPart, FileChange } from '../code-map-contract/feature-changes-schema.ts';

/** The head of a part: `@@ -<old line>[,<count>] +<new line>[,<count>] @@ [heading]`. */
const PART_HEAD = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@ ?(.*)$/;

const LINE_KINDS: Readonly<Record<string, DiffLine['kind']>> = { '+': 'added', '-': 'removed', ' ': 'context' };

/**
 * The change of one file from the output of `git diff` for this file only (S50). An empty output:
 * the file is the same at the two commits. The lines before the first part tell a new or a removed
 * file. The line «\ No newline at end of file» is not a line of the code.
 */
export function parseFileDiff(file: string, output: string): FileChange {
  if (output.trim() === '') return { file, state: 'unchanged' };
  const parts: DiffPart[] = [];
  let state: FileChange['state'] = 'modified';
  let part: DiffPart | undefined;
  let addedLineCount = 0;
  let removedLineCount = 0;
  for (const line of output.replace(/\n$/, '').split('\n')) {
    const head = PART_HEAD.exec(line);
    if (head) {
      const heading = head[3]?.trim();
      part = { oldLine: Number(head[1]), newLine: Number(head[2]), ...(heading && { heading }), lines: [] };
      parts.push(part);
      continue;
    }
    if (!part) {
      if (line.startsWith('new file mode')) state = 'added';
      if (line.startsWith('deleted file mode')) state = 'removed';
      continue;
    }
    // Git can write an empty line of context without its space (`diff.suppressBlankEmpty`).
    const kind = line === '' ? 'context' : LINE_KINDS[line[0] as string];
    if (!kind) continue;
    if (kind === 'added') addedLineCount += 1;
    if (kind === 'removed') removedLineCount += 1;
    part.lines.push({ kind, text: line.slice(1) });
  }
  return { file, state, diff: { addedLineCount, removedLineCount, parts } };
}

/** The changed lines of a file at the new commit (S52). */
export interface FileLineChanges {
  /** The lines that a commit added or changed. */
  addedLines: number[];
  /** For each place of removed lines: the line before them at the new commit (0: the start of the file). */
  removalPoints: number[];
}

/**
 * The changed lines from the output of `git diff -U0` for one file (S52): only the heads of the parts.
 * `+c,d` with `d` > 0 gives the lines from `c` to `c + d - 1`; `+c,0` is a removal after the line `c`.
 */
export function parseChangedLines(output: string): FileLineChanges {
  const changes: FileLineChanges = { addedLines: [], removalPoints: [] };
  for (const head of output.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
    const first = Number(head[1]);
    const count = head[2] === undefined ? 1 : Number(head[2]);
    if (count === 0) changes.removalPoints.push(first);
    for (let line = first; line < first + count; line += 1) changes.addedLines.push(line);
  }
  return changes;
}
