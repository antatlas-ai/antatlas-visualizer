import { describe, expect, it } from 'vitest';
import { readClaudeCodeSearch } from '../src/report-function-impact/index.ts';
import {
  BASH_GIT_LOG_PAYLOAD,
  BASH_GREP_SEARCH_PAYLOAD,
  EDIT_PAYLOAD,
  GREP_TOOL_SEARCH_PAYLOAD,
  RECORDED_PROJECT_FOLDER,
} from './support/claude-code-hook-payloads.ts';

// The adapter on the hook `PostToolUse` of Claude Code after a search (S63a), on the real inputs of the record.

/** A fake check of the repo: a path is in the repo when it starts with the folder of the project of the record. */
const isInProject = (path: string): boolean =>
  path === RECORDED_PROJECT_FOLDER || path.startsWith(`${RECORDED_PROJECT_FOLDER}/`);

/** The recorded `Bash` input with another command. */
function bashInput(command: string, cwd = RECORDED_PROJECT_FOLDER): unknown {
  return { ...BASH_GREP_SEARCH_PAYLOAD, cwd, tool_input: { ...BASH_GREP_SEARCH_PAYLOAD.tool_input, command } };
}

/** The recorded `Grep` input with other fields of `tool_input`. */
function grepInput(toolInput: Record<string, unknown>): unknown {
  return { ...GREP_TOOL_SEARCH_PAYLOAD, tool_input: { ...GREP_TOOL_SEARCH_PAYLOAD.tool_input, ...toolInput } };
}

describe('readClaudeCodeSearch', () => {
  it('reads the name of the recorded Bash grep and of the recorded Grep', () => {
    expect(readClaudeCodeSearch(BASH_GREP_SEARCH_PAYLOAD, isInProject)).toEqual({ names: ['findChangedFunctions'] });
    expect(readClaudeCodeSearch(GREP_TOOL_SEARCH_PAYLOAD, isInProject)).toEqual({ names: ['findChangedFunctions'] });
  });

  it('gives no name for the recorded git log', () => {
    expect(readClaudeCodeSearch(BASH_GIT_LOG_PAYLOAD, isInProject)).toBeUndefined();
  });

  it('reads each search of a command one time, after a cd in the repo', () => {
    expect(
      readClaudeCodeSearch(bashInput('cd src && rg -n save . | head; grep -rn load lib; rg save'), isInProject),
    ).toEqual({
      names: ['save', 'load'],
    });
    expect(readClaudeCodeSearch(grepInput({ pattern: 'Store_$1', path: 'src' }), isInProject)).toEqual({
      names: ['Store_$1'],
    });
  });

  it.each([
    ['a read', bashInput('cat src/a.ts')],
    ['git diff', bashInput('git diff src/a.ts')],
    ['a text with a space', bashInput('grep -rn "export function" src')],
    ['a regular expression', bashInput('rg "find.*Functions" src')],
    ['a name with a dot', bashInput('grep -rn Store.load src')],
    ['a search in a folder outside the repo', bashInput('grep -rn save .', '/work/other')],
    ['a path outside the repo', bashInput('grep -rn save /work/other')],
    ['a path that the shell expands', bashInput('grep -rn save $HOME/src')],
    ['a cd to a folder outside the repo', bashInput('cd /work/other && grep -rn save .')],
    ['a Grep outside the repo', grepInput({ path: '/work/other' })],
    ['a Grep with a regular expression', grepInput({ pattern: 'find\\w+' })],
    ['a failed call', { ...BASH_GREP_SEARCH_PAYLOAD, tool_response: 'Exit code 1' }],
    ['another tool', EDIT_PAYLOAD],
    ['another event', { ...BASH_GREP_SEARCH_PAYLOAD, hook_event_name: 'PreToolUse' }],
    ['an input without a command', { ...BASH_GREP_SEARCH_PAYLOAD, tool_input: {} }],
    ['a text', 'grep -rn save src'],
  ])('gives no name for %s', (_name, payload) => {
    expect(readClaudeCodeSearch(payload, isInProject)).toBeUndefined();
  });
});
