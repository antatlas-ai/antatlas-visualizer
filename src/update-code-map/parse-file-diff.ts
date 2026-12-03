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
