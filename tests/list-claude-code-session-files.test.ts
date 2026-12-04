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

  it('lists the session logs at the top of the project folder, without the logs of the subagents', () => {
    const projectFolder = join(logFolder, '-work-my-repo-v2');
    mkdirSync(join(projectFolder, 'session-b', 'subagents'), { recursive: true });
    mkdirSync(join(projectFolder, 'folder.jsonl'));
    writeFileSync(join(projectFolder, 'session-b.jsonl'), '');
    writeFileSync(join(projectFolder, 'session-a.jsonl'), '');
    writeFileSync(join(projectFolder, 'session-b', 'subagents', 'agent-1.jsonl'), '');
    writeFileSync(join(projectFolder, 'notes.txt'), '');
    writeFileSync(join(logFolder, '-work-other-repo.jsonl'), '');
    expect(listClaudeCodeSessionFiles(logFolder, '/work/my_repo.v2')).toEqual([
      join(projectFolder, 'session-a.jsonl'),
      join(projectFolder, 'session-b.jsonl'),
    ]);
  });

  it('gives an empty list for a repo without a project folder', () => {
    expect(listClaudeCodeSessionFiles(logFolder, '/work/my-repo')).toEqual([]);
    expect(listClaudeCodeSessionFiles(join(logFolder, 'absent'), '/work/my-repo')).toEqual([]);
  });
});
