import { z } from 'zod';
import type { EditedLineRange } from './report-edit-impact.ts';

// The adapter on the hook `PostToolUse` of Claude Code (S60a): the input of the hook after an edit of a file, and the
// output that gives the report to the agent. The format of the input is not a contract of this feature: the schema
// checks it, and the tests use real inputs (`tests/support/claude-code-hook-payloads.ts`).

/** The file and the lines of one edit of Claude Code. */
export interface ClaudeCodeEdit {
  /** `tool_input.file_path`: an absolute path in the real inputs. */
  filePath: string;
  /** The edited lines of the file after the edit, in the order of the patch. */
  lineRanges: EditedLineRange[];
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
  const lineRanges = parsed.data.tool_response.structuredPatch.flatMap(findEditedLineRanges);
  if (lineRanges.length === 0) return undefined;
  return { filePath: parsed.data.tool_input.file_path, lineRanges };
}

/**
 * The edited lines of one part of the patch. Each group of adjacent changed lines gives the lines of its `+` lines
 * after the edit. A group with only removed lines gives the line before the removal, at least 1. Thus one part that
 * changes two functions gives the two functions.
 */
function findEditedLineRanges({ newStart, lines }: PatchPart): EditedLineRange[] {
  const ranges: EditedLineRange[] = [];
  /** The line after the edit that the next ` ` or `+` line gets. */
  let newLine = newStart;
  /** The current group of changed lines: its first line after the edit, and its `+` lines. */
  let group: { startLine: number; addedLines: number[] } | undefined;
  const closeGroup = (): void => {
    if (group === undefined) return;
    const { startLine, addedLines } = group;
    const first = addedLines[0];
    const last = addedLines.at(-1);
    if (first !== undefined && last !== undefined) ranges.push({ first, last });
    else ranges.push({ first: Math.max(1, startLine - 1), last: Math.max(1, startLine - 1) });
    group = undefined;
  };
  for (const line of lines) {
    const sign = line[0];
    if (sign === '\\') continue;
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
  return ranges;
}

/**
 * The output of the hook: one JSON object on stdout with the exit code 0. Claude Code gives `additionalContext` to the
 * agent after the result of the tool.
 */
export function writeClaudeCodeHookOutput(text: string): string {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: text } });
}
