import { describe, expect, it } from 'vitest';
import { isEditInFile, readClaudeCodeEdit, writeClaudeCodeHookOutput } from '../src/report-function-impact/index.ts';
import {
  CREATE_WRITE_PAYLOAD,
  EDIT_PAYLOAD,
  RECORDED_PROJECT_FOLDER,
  REPLACE_ALL_EDIT_PAYLOAD,
  UPDATE_WRITE_PAYLOAD,
} from './support/claude-code-hook-payloads.ts';

// The adapter on the hook `PostToolUse` of Claude Code (S60a). The recorded inputs are real: Claude Code 2.1.332 gave
// them to a hook. The other inputs change one field of a recorded input.

const GREETING_FILE = `${RECORDED_PROJECT_FOLDER}/src/greeting.ts`;

/** The recorded `Edit` of `src/greeting.ts` with other parts of the patch. */
function withPatch(structuredPatch: unknown[]): unknown {
  return {
    ...REPLACE_ALL_EDIT_PAYLOAD,
    tool_response: { ...REPLACE_ALL_EDIT_PAYLOAD.tool_response, structuredPatch },
  };
}

describe('readClaudeCodeEdit: the recorded inputs', () => {
  it('gives the lines 40-41 of an `Edit` of `findChangedFunctions`', () => {
    expect(readClaudeCodeEdit(EDIT_PAYLOAD)).toMatchObject({
      filePath: `${RECORDED_PROJECT_FOLDER}/src/update-code-map/find-changed-functions.ts`,
      lineRanges: [{ first: 40, last: 41 }],
      removalPoints: [],
    });
  });

  it('gives one range for each part of an `Edit` with `replace_all`', () => {
    expect(readClaudeCodeEdit(REPLACE_ALL_EDIT_PAYLOAD)).toMatchObject({
      filePath: GREETING_FILE,
      lineRanges: [
        { first: 5, last: 5 },
        { first: 15, last: 15 },
      ],
    });
  });

  it('gives only the changed lines of a `Write` of an existing file, not each line of the file', () => {
    expect(readClaudeCodeEdit(UPDATE_WRITE_PAYLOAD)).toMatchObject({
      filePath: GREETING_FILE,
      lineRanges: [{ first: 14, last: 14 }],
      removalPoints: [],
    });
  });

  it('gives nothing for a `Write` of a new file: its patch is empty', () => {
    expect(readClaudeCodeEdit(CREATE_WRITE_PAYLOAD)).toBeUndefined();
  });
});

describe('readClaudeCodeEdit: the lines of the patch', () => {
  it('gives each group of changed lines of one part: one part that changes two functions gives the two functions', () => {
    const edit = readClaudeCodeEdit(
      withPatch([
        {
          oldStart: 3,
          oldLines: 5,
          newStart: 3,
          newLines: 6,
          lines: [
            ' export function greet(name: string): string {',
            '-  const text = makeText("Hello", name);',
            '+  const text = makeText("Hi", name);',
            '   return text;',
            ' }',
            ' ',
            '-export function farewell(name: string): string {',
            '+export function farewell(name: string, isShort: boolean): string {',
            '+  if (isShort) return makeText("Bye", name);',
          ],
        },
      ]),
    );
    expect(edit?.lineRanges).toEqual([
      { first: 4, last: 4 },
      { first: 8, last: 9 },
    ]);
  });

  it('gives the line before each removal as a removal point, 0 at the start of the file (qa of S60a)', () => {
    const edit = readClaudeCodeEdit(
      withPatch([
        {
          oldStart: 1,
          oldLines: 3,
          newStart: 1,
          newLines: 2,
          lines: ['-// The texts of a greeting.', ' ', ' export function greet(name: string): string {'],
        },
        {
          oldStart: 3,
          oldLines: 4,
          newStart: 2,
          newLines: 3,
          lines: [
            ' export function greet(name: string): string {',
            '   const text = makeText("Hello", name);',
            '-  const unused = 1;',
            '   return text;',
          ],
        },
      ]),
    );
    expect(edit).toMatchObject({ lineRanges: [], removalPoints: [0, 3] });
  });

  it('gives a removal point for a function that the edit removes, not the last line of the function above it', () => {
    // `greet` has the lines 3-6. The edit removes the empty line 7 and `farewell` below it: the point is the line 6.
    const edit = readClaudeCodeEdit(
      withPatch([
        {
          oldStart: 4,
          oldLines: 7,
          newStart: 4,
          newLines: 3,
          lines: [
            '   const text = makeText("Hello", name);',
            '   return text;',
            ' }',
            '-',
            '-export function farewell(name: string): string {',
            '-  return makeText("Bye", name);',
            '-}',
          ],
        },
      ]),
    );
    expect(edit).toMatchObject({ lineRanges: [], removalPoints: [6] });
  });

  it('skips the note of a missing line break at the end of the file', () => {
    const edit = readClaudeCodeEdit(
      withPatch([
        {
          oldStart: 1,
          oldLines: 1,
          newStart: 1,
          newLines: 1,
          lines: ['-export const value = 1;', '\\ No newline at end of file', '+export const value = 2;'],
        },
      ]),
    );
    expect(edit?.lineRanges).toEqual([{ first: 1, last: 1 }]);
  });
});

describe('readClaudeCodeEdit: the refusals', () => {
  it.each([
    ['a failed call: the response is a text', { ...EDIT_PAYLOAD, tool_response: 'String to replace not found' }],
    ['another tool', { ...EDIT_PAYLOAD, tool_name: 'Read' }],
    ['another event', { ...EDIT_PAYLOAD, hook_event_name: 'PreToolUse' }],
    ['a response without a patch', { ...EDIT_PAYLOAD, tool_response: { filePath: 'src/greeting.ts' } }],
    ['an input without a file', { ...EDIT_PAYLOAD, tool_input: { old_string: 'a', new_string: 'b' } }],
    [
      'a line of the patch without its sign',
      withPatch([{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 1, lines: ['x'] }]),
    ],
    ['a part without its first line', withPatch([{ oldLines: 1, newLines: 1, lines: ['+x'] }])],
    ['not an object', 'Edit'],
    ['null', null],
  ])('gives nothing for %s', (_name, payload) => {
    expect(readClaudeCodeEdit(payload)).toBeUndefined();
  });
});

describe('isEditInFile (qa of S60a)', () => {
  /** The text of the file just after the recorded `Edit`. */
  const editedText = EDIT_PAYLOAD.tool_response.originalFile.replace(
    EDIT_PAYLOAD.tool_input.old_string,
    EDIT_PAYLOAD.tool_input.new_string,
  );
  const writtenText = UPDATE_WRITE_PAYLOAD.tool_input.content;

  /** The edit of a recorded input: each recorded `Edit` and `Write` has an edited line. */
  function readEdit(payload: unknown) {
    const edit = readClaudeCodeEdit(payload);
    if (edit === undefined) throw new Error('the recorded input has no edit');
    return edit;
  }

  it('is true for the file just after the recorded `Edit` and `Write`', () => {
    expect(readEdit(EDIT_PAYLOAD).linesAfterEdit[0]).toEqual({
      line: 37,
      text: '  linesByFile: ReadonlyMap<string, FileLineChanges>,',
    });
    expect(isEditInFile(readEdit(EDIT_PAYLOAD), editedText)).toBe(true);
    expect(isEditInFile(readEdit(UPDATE_WRITE_PAYLOAD), writtenText)).toBe(true);
  });

  it('ignores the line breaks of Windows and a byte order mark', () => {
    expect(isEditInFile(readEdit(UPDATE_WRITE_PAYLOAD), `\uFEFF${writtenText.replaceAll('\n', '\r\n')}`)).toBe(true);
  });

  it('is false for the file before the edit, and for a file with a new line above the edit', () => {
    expect(isEditInFile(readEdit(EDIT_PAYLOAD), EDIT_PAYLOAD.tool_response.originalFile)).toBe(false);
    expect(isEditInFile(readEdit(UPDATE_WRITE_PAYLOAD), `// A new line.\n${writtenText}`)).toBe(false);
    expect(isEditInFile(readEdit(UPDATE_WRITE_PAYLOAD), writtenText.split('\n').slice(0, 12).join('\n'))).toBe(false);
  });
});

describe('writeClaudeCodeHookOutput', () => {
  it('gives the JSON of the hook with the text as the additional context', () => {
    expect(writeClaudeCodeHookOutput('The impact of the edit\nsave — src/store.ts:10 · «Store»')).toBe(
      '{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"The impact of the edit\\nsave — src/store.ts:10 · «Store»"}}',
    );
  });
});
