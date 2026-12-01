import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { findSearchCommands } from '../src/watch-agent-searches/find-search-commands.ts';
import {
  findNamedPaths,
  findOutputFiles,
  findRepoPath,
  isSearchInRepo,
} from '../src/watch-agent-searches/find-searched-files.ts';

/** A folder with two repos that have the same files: `repo` is the analysed one. */
const FOLDER = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-searched-')));
const REPO = join(FOLDER, 'repo');
const OTHER_REPO = join(FOLDER, 'other');
for (const repo of [REPO, OTHER_REPO]) {
  for (const file of ['src/log.ts', 'src/store/save.ts', 'docs/notes.md']) {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), 'findFeature\n');
  }
}

afterAll(() => rmSync(FOLDER, { recursive: true, force: true }));

describe('findRepoPath', () => {
  it('gives the path from the repo root, the empty path for the root, and nothing outside', () => {
    expect(findRepoPath(REPO, join(REPO, 'src/log.ts'))).toBe('src/log.ts');
    expect(findRepoPath(REPO, REPO)).toBe('');
    expect(findRepoPath(REPO, join(OTHER_REPO, 'src/log.ts'))).toBeUndefined();
    expect(findRepoPath(REPO, `${REPO}-copy/src/log.ts`)).toBeUndefined();
  });
});

describe('findNamedPaths', () => {
  it('gives the named files and folders of the repo, without the root and the paths outside', () => {
    const commands = findSearchCommands(`rg foo src/log.ts src/store . ${OTHER_REPO}/docs missing.ts`, REPO);
    expect(findNamedPaths(commands, REPO)).toEqual({ files: ['src/log.ts'], folders: ['src/store'] });
  });

  it('starts a relative path from the folder of the command', () => {
    const commands = findSearchCommands('cd src && grep -rn foo store log.ts', REPO);
    expect(findNamedPaths(commands, REPO)).toEqual({ files: ['src/log.ts'], folders: ['src/store'] });
  });
});

describe('findOutputFiles', () => {
  it('finds the files of the lines of grep, rg and find, from the folder of the command', () => {
    const commands = findSearchCommands('grep -rn findFeature .', join(REPO, 'src'));
    const output = ['./log.ts:1:findFeature', 'store/save.ts:1:findFeature', 'Binary file x matches', ''].join('\n');
    expect(findOutputFiles(output, commands, REPO)).toEqual(['src/log.ts', 'src/store/save.ts']);
  });

  it('finds the absolute paths of the Grep and Glob tools, and a path alone on a line', () => {
    const commands = [{ program: 'Grep', pattern: 'findFeature', paths: [], folder: REPO }];
    const output = ['Found 2 files', join(REPO, 'docs/notes.md'), `${join(REPO, 'src/log.ts')}:1:findFeature`].join(
      '\n',
    );
    expect(findOutputFiles(output, commands, REPO)).toEqual(['docs/notes.md', 'src/log.ts']);
  });

  it('finds no file of the repo in the output of a search in another repo with the same paths', () => {
    const commands = findSearchCommands('rg -n findFeature src', OTHER_REPO);
    expect(findOutputFiles('src/log.ts:1:findFeature', commands, REPO)).toEqual([]);
  });
});

describe('isSearchInRepo', () => {
  it('uses the named paths, else the folder of the command', () => {
    expect(isSearchInRepo(findSearchCommands('rg foo', REPO), REPO)).toBe(true);
    expect(isSearchInRepo(findSearchCommands(`rg foo ${REPO}/src`, OTHER_REPO), REPO)).toBe(true);
    expect(isSearchInRepo(findSearchCommands(`rg foo ${OTHER_REPO}/src`, REPO), REPO)).toBe(false);
    expect(isSearchInRepo(findSearchCommands('rg foo', OTHER_REPO), REPO)).toBe(false);
    // The value of a variable or of `~` is not known: the path can be outside the repo.
    expect(isSearchInRepo(findSearchCommands('rg foo "$dir" ~/src', REPO), REPO)).toBe(false);
  });
});
