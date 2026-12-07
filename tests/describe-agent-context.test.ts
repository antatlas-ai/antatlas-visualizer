import { describe, expect, it } from 'vitest';
import type { AgentContext } from '../src/code-map-contract/agent-context-schema.ts';
import { makeAgentHookGroup } from '../src/install-agent-hooks/index.ts';
import {
  AGENT_HOOK_KINDS,
  countHooksOn,
  describeHookTime,
  describeRepoCardDelivery,
  describeSettingsFile,
  describeTextLimit,
  describeTextSize,
  findHookStatus,
  measureTextBytes,
  SETUP_MATCHERS,
} from '../src/show-code-map/web-page/map-view/describe-agent-context.ts';

const CONTEXT: AgentContext = {
  repoCard: { text: 'AntAtlas card of the repo' },
  hooks: [],
  settingsProblems: [],
  setupCommand: "node '/tool.ts' setup --repo '/repo'",
  buildCommand: "node '/tool.ts' build --repo '/repo'",
};

describe('describeHookTime (S67b)', () => {
  it('tells the sources of the start of a session', () => {
    expect(describeHookTime('session-hook', 'startup|clear|compact')).toBe(
      'At the start of a session, after /clear and after a compaction. Not on resume.',
    );
    expect(describeHookTime('session-hook', 'compact|startup')).toBe(
      'At the start of a session and after a compaction. Not on resume.',
    );
    expect(describeHookTime('session-hook', 'startup|resume')).toBe('At the start of a session and on resume.');
    expect(describeHookTime('session-hook', undefined)).toBe('At each start of a session, also on resume.');
    expect(describeHookTime('session-hook', 'start.*')).toBe('At a start of a session that matches "start.*".');
  });

  it('tells the tools after which a report goes, with its condition', () => {
    expect(describeHookTime('edit-hook', 'Edit|MultiEdit|Write')).toBe(
      'After Edit, MultiEdit or Write, when the edit changes a function of the map.',
    );
    expect(describeHookTime('search-hook', 'Bash|Grep')).toBe(
      'After Bash or Grep, when the agent searches for the name of a function of the map.',
    );
    expect(describeHookTime('edit-hook', 'Write')).toBe('After Write, when the edit changes a function of the map.');
    expect(describeHookTime('edit-hook', '*')).toBe(
      'After each tool call, when the edit changes a function of the map.',
    );
    expect(describeHookTime('search-hook', 'Bash|Glob')).toBe('After a tool call that matches "Bash|Glob".');
  });

  it('uses the same matchers as setup for a hook that is off', () => {
    for (const kind of AGENT_HOOK_KINDS) {
      expect(SETUP_MATCHERS[kind]).toBe(makeAgentHookGroup(kind, '/tool.ts').matcher);
    }
  });
});

describe('the size of a text (S67b)', () => {
  it('counts the bytes in UTF-8 and about 4 bytes for each token', () => {
    expect(measureTextBytes('a «b»')).toBe(7);
    expect(describeTextSize(1108, 4096)).toBe('1,108 of 4,096 bytes · ≈ 277 tokens');
    expect(describeTextSize(0, 8192)).toBe('0 of 8,192 bytes · ≈ 0 tokens');
    expect(describeTextLimit(2048)).toBe('at most 2,048 bytes · ≈ 512 tokens');
  });
});

describe('findHookStatus (S67b)', () => {
  it('tells on, off, and unknown for a settings file that the server cannot read', () => {
    const local = { kind: 'edit-hook', event: 'PostToolUse', settingsFile: '.claude/settings.local.json' } as const;
    const context = { ...CONTEXT, hooks: [local] };
    expect(findHookStatus(context, 'edit-hook')).toEqual({ state: 'on', hooks: [local] });
    expect(findHookStatus(context, 'search-hook')).toEqual({ state: 'off' });
    expect(countHooksOn(context)).toBe(1);
    expect(countHooksOn(CONTEXT)).toBe(0);
    const problems = [{ settingsFile: '.claude/settings.json', problem: 'the file cannot be read' }];
    expect(findHookStatus({ ...context, settingsProblems: problems }, 'search-hook')).toEqual({
      state: 'unknown',
      problems,
    });
    expect(findHookStatus({ ...context, settingsProblems: problems }, 'edit-hook').state).toBe('on');
  });

  it('tells where each settings file applies', () => {
    expect(describeSettingsFile('.claude/settings.json')).toBe('.claude/settings.json (shared through git)');
    expect(describeSettingsFile('.claude/settings.local.json')).toBe(
      '.claude/settings.local.json (only on this computer)',
    );
  });
});

describe('describeRepoCardDelivery (qa of S67b)', () => {
  it('tells that a new session gets the card only when the session hook is on', () => {
    expect(describeRepoCardDelivery('on')).toBe(
      'A new session gets this text now. A running session keeps the card of its start.',
    );
    expect(describeRepoCardDelivery('off')).toBe(
      'A preview: the hook is off, so a new session does not get this text.',
    );
    expect(describeRepoCardDelivery('unknown')).toMatch(/^A preview: AntAtlas does not know if the hook is on/);
  });
});
