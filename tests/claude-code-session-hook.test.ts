import { describe, expect, it } from 'vitest';
import { readClaudeCodeSessionStart, writeSessionStartOutput } from '../src/make-repo-card/index.ts';
import { EDIT_PAYLOAD, SESSION_START_PAYLOAD } from './support/claude-code-hook-payloads.ts';

// The adapter on the hook `SessionStart` of Claude Code (S67a), with a real input.

describe('readClaudeCodeSessionStart (S67a)', () => {
  it('reads the real input of a new session', () => {
    expect(readClaudeCodeSessionStart(SESSION_START_PAYLOAD)).toEqual({ source: 'startup' });
  });

  it.each(['clear', 'compact'])('gives the card after %s', (source) => {
    expect(readClaudeCodeSessionStart({ ...SESSION_START_PAYLOAD, source })).toEqual({ source });
  });

  it('gives no card for resume: the session already has it', () => {
    expect(readClaudeCodeSessionStart({ ...SESSION_START_PAYLOAD, source: 'resume' })).toBeUndefined();
    expect(readClaudeCodeSessionStart({ ...SESSION_START_PAYLOAD, source: 'other' })).toBeUndefined();
  });

  it('gives no card for another event or a wrong input', () => {
    expect(readClaudeCodeSessionStart(EDIT_PAYLOAD)).toBeUndefined();
    expect(readClaudeCodeSessionStart({ ...SESSION_START_PAYLOAD, hook_event_name: 'Stop' })).toBeUndefined();
    expect(readClaudeCodeSessionStart({ hook_event_name: 'SessionStart' })).toBeUndefined();
    expect(readClaudeCodeSessionStart(null)).toBeUndefined();
    expect(readClaudeCodeSessionStart('startup')).toBeUndefined();
  });
});

describe('writeSessionStartOutput (S67a)', () => {
  it('gives the text as the additional context of SessionStart', () => {
    expect(JSON.parse(writeSessionStartOutput('AntAtlas card of the repo\nMap: x'))).toEqual({
      hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: 'AntAtlas card of the repo\nMap: x' },
    });
  });
});
