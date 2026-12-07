import { describe, expect, it } from 'vitest';
import {
  readClaudeCodePromptSubmit,
  readEarlierPromptContexts,
  writePromptSubmitOutput,
} from '../src/make-task-card/index.ts';
import { claudeCodeCompactBoundary, claudeCodeHookContext, claudeCodePrompt } from './support/agent-log-lines.ts';
import { PROMPT_SUBMIT_PAYLOAD, SESSION_START_PAYLOAD } from './support/claude-code-hook-payloads.ts';

// The adapter on the hook `UserPromptSubmit` of Claude Code (S68c), with a real input and real lines of a session log.

describe('readClaudeCodePromptSubmit (S68c)', () => {
  it('reads the prompt, the session and the session log of the real input', () => {
    expect(readClaudeCodePromptSubmit(PROMPT_SUBMIT_PAYLOAD)).toEqual({
      prompt: PROMPT_SUBMIT_PAYLOAD.prompt,
      sessionId: '00000000-0000-4000-8000-000000000006',
      transcriptPath: '/home/user/.claude/projects/-work-project/00000000-0000-4000-8000-000000000006.jsonl',
    });
  });

  it('gives nothing for another event or a wrong input', () => {
    expect(readClaudeCodePromptSubmit(SESSION_START_PAYLOAD)).toBeUndefined();
    expect(readClaudeCodePromptSubmit({ ...PROMPT_SUBMIT_PAYLOAD, prompt: 7 })).toBeUndefined();
    const { transcript_path: _path, ...withoutLog } = PROMPT_SUBMIT_PAYLOAD;
    expect(readClaudeCodePromptSubmit(withoutLog)).toBeUndefined();
    expect(readClaudeCodePromptSubmit(null)).toBeUndefined();
  });
});

describe('writePromptSubmitOutput (S68c)', () => {
  it('gives the text as the additional context of UserPromptSubmit', () => {
    expect(JSON.parse(writePromptSubmitOutput('AntAtlas card of the task\nMap: x'))).toEqual({
      hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: 'AntAtlas card of the task\nMap: x' },
    });
  });
});

describe('readEarlierPromptContexts (S68c)', () => {
  const promptContext = (text: string, at: string) =>
    claudeCodeHookContext({ toolUseId: 'hook-1', text, at, hookName: 'UserPromptSubmit' });

  it('gives the texts of the hooks before a prompt, not of the other hooks or the prompts', () => {
    const log = [
      claudeCodePrompt({ text: 'first task', at: '2026-12-07T10:00:00Z' }),
      promptContext('AntAtlas card of the task\nfirst', '2026-12-07T10:00:01Z'),
      claudeCodeHookContext({ toolUseId: 'tool-1', text: 'The impact of the edit', at: '2026-12-07T10:00:02Z' }),
      promptContext('AntAtlas card of the task\nsecond', '2026-12-07T10:00:03Z'),
    ].join('\n');
    expect(readEarlierPromptContexts(log)).toEqual([
      'AntAtlas card of the task\nfirst',
      'AntAtlas card of the task\nsecond',
    ]);
  });

  it('keeps only the texts after the last compaction', () => {
    const log = [
      promptContext('before the first compaction', '2026-12-07T10:00:00Z'),
      claudeCodeCompactBoundary('2026-12-07T10:01:00Z'),
      promptContext('between the compactions', '2026-12-07T10:02:00Z'),
      claudeCodeCompactBoundary('2026-12-07T10:03:00Z'),
      promptContext('after the last compaction', '2026-12-07T10:04:00Z'),
    ].join('\n');
    expect(readEarlierPromptContexts(log)).toEqual(['after the last compaction']);
    expect(readEarlierPromptContexts(log.split('\n').slice(0, 4).join('\n'))).toEqual([]);
  });

  it('skips a line that is not JSON, for example a line that Claude Code writes now', () => {
    const line = promptContext('a card', '2026-12-07T10:00:00Z');
    const partLine = line.slice(0, -20);
    expect(partLine).toContain('UserPromptSubmit');
    expect(readEarlierPromptContexts(`${line}\n${partLine}`)).toEqual(['a card']);
    expect(readEarlierPromptContexts('')).toEqual([]);
  });
});
