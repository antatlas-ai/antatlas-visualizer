import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MAP_FILE_PATH, readMapFile, type StoredCodeMap, writeMapFile } from '../src/analysed-repo/map-file.ts';

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function makeRepo(mapText?: string): string {
  const repo = mkdtempSync(join(tmpdir(), 'antatlas-map-file-'));
  folders.push(repo);
  if (mapText !== undefined) {
    mkdirSync(join(repo, '.antatlas'));
    writeFileSync(join(repo, MAP_FILE_PATH), mapText);
  }
  return repo;
}

const MAP: StoredCodeMap = {
  repo: 'my-repo',
  language: 'typescript',
  entry: 'index.ts',
  branch: 'main',
  commit: 'a'.repeat(40),
  root: { id: 'n0', name: 'index.ts', kind: 'file', file: 'index.ts', line: 1, children: [] },
  features: [],
};

describe('the map file', () => {
  it('gives no map for a repo without the file', () => {
    expect(readMapFile(makeRepo())).toBeUndefined();
  });

  it('reads the map that it wrote, and makes the folder .antatlas', () => {
    const repo = makeRepo();
    writeMapFile(repo, MAP);
    expect(readMapFile(repo)).toEqual(MAP);
    expect(readFileSync(join(repo, MAP_FILE_PATH), 'utf8')).toMatch(/^\{\n {2}"repo": "my-repo",/);
  });

  it('refuses a file that is not JSON', () => {
    expect(() => readMapFile(makeRepo('{ not json'))).toThrow(/\.antatlas\/map\.json is not valid JSON/);
  });

  it('refuses a map that does not agree with the contract of the map', () => {
    expect(() => readMapFile(makeRepo(JSON.stringify({ ...MAP, root: { id: 'n0' } })))).toThrow(
      /\.antatlas\/map\.json is not correct/,
    );
  });

  it('refuses a map without the branch or the commit: the tool cannot compare it with the branch', () => {
    const { commit: _commit, ...mapWithoutCommit } = MAP;
    expect(() => readMapFile(makeRepo(JSON.stringify(mapWithoutCommit)))).toThrow(
      '.antatlas/map.json has no "branch" or no "commit"',
    );
  });
});
