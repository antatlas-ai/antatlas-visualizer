import { z } from 'zod';
import type { EditedLineRange } from './report-edit-impact.ts';

// The adapter on the hook `PostToolUse` of Claude Code (S60a): the input of the hook after an edit of a file, and the
// output that gives the report to the agent. The format of the input is not a contract of this feature: the schema
// checks it, and the tests use real inputs (`tests/support/claude-code-hook-payloads.ts`).

/** The file and the lines of one edit of Claude Code. */
export interface ClaudeCodeEdit {
  /** `tool_input.file_path`: an absolute path in the real inputs. */
  filePath: string;
  /** The added lines of the file after the edit, in the order of the patch. */
  lineRanges: EditedLineRange[];
  /**
   * The places where the edit removed lines and added no line, in the order of the patch: the line before each removal
   * in the file after the edit, 0 at the start of the file (qa of S60a).
   */
  removalPoints: number[];
  /**
   * The lines of the file after the edit that the patch shows: the lines without a change and the added lines. The file
   * on disk must still have them at their places: else another edit moved the lines of this edit (qa of S60a).
   */
  linesAfterEdit: LineAfterEdit[];
}

/** A line of the file after the edit: its number and its text. */
export interface LineAfterEdit {
  line: number;
  text: string;
}

/**
 * A line of a part of the patch: ` ` (the same line), `-` (a removed line), `+` (an added line), or `\` (the note of
 * git or of the library of the diff: no line break at the end of the file).
 */
const PatchLineSchema = z.string().regex(/^[ +\\-]/);

/** A part of `structuredPatch`: the first line and the number of the lines before and after the edit. */
const PatchPartSchema = z.object({
  oldStart: z.number().int().nonnegative(),
  oldLines: z.number().int().nonnegative(),
  newStart: z.number().int().nonnegative(),
  newLines: z.number().int().nonnegative(),
  lines: z.array(PatchLineSchema),
});

type PatchPart = z.infer<typeof PatchPartSchema>;

/**
 * The fields of the input that the hook uses. `tool_response.structuredPatch` is not in the documentation of the
 * hooks: Claude Code gives it for each `Edit` and `Write` (the record of S60a). A failed call has a text as
 * `tool_response`: the schema refuses it.
 */
const EditHookInputSchema = z.object({
  hook_event_name: z.literal('PostToolUse'),
  tool_name: z.enum(['Edit', 'MultiEdit', 'Write']),
  tool_input: z.object({ file_path: z.string().min(1) }),
  tool_response: z.object({ structuredPatch: z.array(PatchPartSchema) }),
});

/**
 * The file and the edited lines of the input of the hook `PostToolUse`. The lines come from the patch of this edit
 * only, also for a `Write`: not from a search of the new text in the file. `undefined`: another event or tool, a failed
 * call, an input without a patch, or a patch without an edited line (a `Write` that makes a new file).
 */
export function readClaudeCodeEdit(payload: unknown): ClaudeCodeEdit | undefined {
  const parsed = EditHookInputSchema.safeParse(payload);
  if (!parsed.success) return undefined;
  const parts = parsed.data.tool_response.structuredPatch.map(readPatchPart);
  const lineRanges = parts.flatMap((part) => part.lineRanges);
  const removalPoints = parts.flatMap((part) => part.removalPoints);
  if (lineRanges.length === 0 && removalPoints.length === 0) return undefined;
  const linesAfterEdit = parts.flatMap((part) => part.linesAfterEdit);
  return { filePath: parsed.data.tool_input.file_path, lineRanges, removalPoints, linesAfterEdit };
}

/**
 * The edited lines of one part of the patch. Each group of adjacent changed lines with `+` lines gives the lines of
 * its `+` lines after the edit. Thus one part that changes two functions gives the two functions. A group with only
 * removed lines gives the line before the removal: a function that is next to a removed function did not change (qa of
 * S60a).
 */
function readPatchPart({ newStart, lines }: PatchPart): Omit<ClaudeCodeEdit, 'filePath'> {
  const lineRanges: EditedLineRange[] = [];
  const removalPoints: number[] = [];
  const linesAfterEdit: LineAfterEdit[] = [];
  /** The line after the edit that the next ` ` or `+` line gets. */
  let newLine = newStart;
  /** The current group of changed lines: its first line after the edit, and its `+` lines. */
  let group: { startLine: number; addedLines: number[] } | undefined;
  const closeGroup = (): void => {
    if (group === undefined) return;
    const { startLine, addedLines } = group;
    const first = addedLines[0];
    const last = addedLines.at(-1);
    // A part without new lines can start at the line 0: a removal of each line of the file.
    if (first !== undefined && last !== undefined) lineRanges.push({ first, last });
    else removalPoints.push(Math.max(0, startLine - 1));
    group = undefined;
  };
  for (const line of lines) {
    const sign = line[0];
    if (sign === '\\') continue;
    if (sign === ' ' || sign === '+') linesAfterEdit.push({ line: newLine, text: line.slice(1) });
    if (sign === ' ') {
      closeGroup();
      newLine += 1;
      continue;
    }
    group ??= { startLine: newLine, addedLines: [] };
    if (sign === '+') {
      group.addedLines.push(newLine);
      newLine += 1;
    }
  }
  closeGroup();
  return { lineRanges, removalPoints, linesAfterEdit };
}

/**
 * True when the text of the file has each line of the patch after the edit at its place (qa of S60a). Another edit of
 * the file between this edit and the hook (a subagent, an editor) can move the lines: the lines of this edit then point
 * to other code. The check ignores a byte order mark at the start of the file and `\r` at the end of a line.
 */
export function isEditInFile({ linesAfterEdit }: Pick<ClaudeCodeEdit, 'linesAfterEdit'>, fileText: string): boolean {
  const fileLines = fileText.replace(/^\uFEFF/, '').split('\n');
  const withoutCarriageReturn = (text: string | undefined): string | undefined => text?.replace(/\r$/, '');
  return linesAfterEdit.every(
    ({ line, text }) => withoutCarriageReturn(fileLines[line - 1]) === withoutCarriageReturn(text),
  );
}

/**
 * The output of the hook: one JSON object on stdout with the exit code 0. Claude Code gives `additionalContext` to the
 * agent after the result of the tool.
 */
export function writeClaudeCodeHookOutput(text: string): string {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: text } });
}
