import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listClaudeCodeSessionFiles } from '../src/measure-agent-work/list-claude-code-session-files.ts';

describe('listClaudeCodeSessionFiles', () => {
  let logFolder: string;

  beforeEach(() => {
    logFolder = mkdtempSync(join(tmpdir(), 'antatlas-claude-logs-'));
  });

  afterEach(() => {
    rmSync(logFolder, { recursive: true, force: true });
  });

  it('lists the session logs at the top of the project folder, each one with the logs of its subagents after it', () => {
    const projectFolder = join(logFolder, '-work-my-repo-v2');
    const subagentFolder = join(projectFolder, 'session-b', 'subagents');
    mkdirSync(subagentFolder, { recursive: true });
    mkdirSync(join(projectFolder, 'folder.jsonl'));
    // The subagents of a session without its log, and a log in the session folder that is not a log of a subagent.
    mkdirSync(join(projectFolder, 'session-x', 'subagents'), { recursive: true });
    writeFileSync(join(projectFolder, 'session-x', 'subagents', 'agent-9.jsonl'), '');
    writeFileSync(join(projectFolder, 'session-b', 'notes.jsonl'), '');
    writeFileSync(join(projectFolder, 'session-b.jsonl'), '');
    writeFileSync(join(projectFolder, 'session-a.jsonl'), '');
    writeFileSync(join(subagentFolder, 'agent-2.jsonl'), '');
    writeFileSync(join(subagentFolder, 'agent-1.jsonl'), '');
    writeFileSync(join(subagentFolder, 'agent-1.meta.json'), '');
    writeFileSync(join(subagentFolder, 'summary.jsonl'), '');
    writeFileSync(join(projectFolder, 'notes.txt'), '');
    writeFileSync(join(logFolder, '-work-other-repo.jsonl'), '');
    expect(listClaudeCodeSessionFiles(logFolder, '/work/my_repo.v2')).toEqual([
      { path: join(projectFolder, 'session-a.jsonl'), isSubagent: false },
      { path: join(projectFolder, 'session-b.jsonl'), isSubagent: false },
      { path: join(subagentFolder, 'agent-1.jsonl'), isSubagent: true },
      { path: join(subagentFolder, 'agent-2.jsonl'), isSubagent: true },
    ]);
  });

  it('gives an empty list for a repo without a project folder', () => {
    expect(listClaudeCodeSessionFiles(logFolder, '/work/my-repo')).toEqual([]);
    expect(listClaudeCodeSessionFiles(join(logFolder, 'absent'), '/work/my-repo')).toEqual([]);
  });
});
