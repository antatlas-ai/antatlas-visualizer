import { describe, expect, it } from 'vitest';
import {
  findSearchCommands,
  summarizeRead,
  summarizeSearch,
} from '../src/watch-agent-searches/find-search-commands.ts';

const FOLDER = '/work/repo';

/** The program, the pattern, the paths and the folder of each search. */
function readSearches(command: string) {
  return findSearchCommands(command, FOLDER)
    .filter(({ isRead }) => !isRead)
    .map(({ program, pattern, paths, folder }) => ({ program, pattern, paths, folder }));
}

/** The program and the paths of each read (S39b). */
function listReads(command: string): string[] {
  return findSearchCommands(command, FOLDER)
    .filter(({ isRead }) => isRead)
    .map(({ program, paths, folder }) => [program, ...paths, ...(folder === FOLDER ? [] : [`in ${folder}`])].join(' '));
}

describe('findSearchCommands', () => {
  it('finds the pattern and the paths of grep and rg', () => {
    expect(readSearches('grep -rn findFeature src docs')).toEqual([
      { program: 'grep', pattern: 'findFeature', paths: ['src', 'docs'], folder: FOLDER },
    ]);
    expect(readSearches("rg -n -g '*.ts' -t ts --max-count 3 findFeature src")).toEqual([
      { program: 'rg', pattern: 'findFeature', paths: ['src'], folder: FOLDER },
    ]);
  });

  it('does not split the command at a separator inside the quotes', () => {
    expect(readSearches('rg -n "a|b && c; d" src/lib')).toEqual([
      { program: 'rg', pattern: 'a|b && c; d', paths: ['src/lib'], folder: FOLDER },
    ]);
    expect(readSearches("grep -n 'x|y' a.ts | head -5")).toEqual([
      { program: 'grep', pattern: 'x|y', paths: ['a.ts'], folder: FOLDER },
    ]);
  });

  it('reads an escaped space as a part of the word', () => {
    expect(readSearches('grep foo\\ bar src')).toEqual([
      { program: 'grep', pattern: 'foo bar', paths: ['src'], folder: FOLDER },
    ]);
  });

  it('takes each pattern of -e, and then each other word is a path', () => {
    expect(readSearches('grep -rn -e foo -e bar src')).toEqual([
      { program: 'grep', pattern: 'foo', paths: ['src'], folder: FOLDER },
    ]);
    expect(readSearches('rg -efoo lib')[0]).toMatchObject({ pattern: 'foo', paths: ['lib'] });
  });

  it('changes the folder of the next parts after a cd', () => {
    expect(readSearches('cd src && grep -rn foo . && cd /other && rg bar')).toEqual([
      { program: 'grep', pattern: 'foo', paths: ['.'], folder: `${FOLDER}/src` },
      { program: 'rg', pattern: 'bar', paths: [], folder: '/other' },
    ]);
  });

  it('stops at a cd to a folder that the shell expands: the next parts run in an unknown folder', () => {
    expect(readSearches('rg a src; cd "$other" && rg b src')).toEqual([
      { program: 'rg', pattern: 'a', paths: ['src'], folder: FOLDER },
    ]);
    expect(readSearches('cd ~/dev && grep -rn x .')).toEqual([]);
    expect(readSearches('cd - && grep -rn x .')).toEqual([]);
  });

  it('keeps the folder of a cd in its subshell: the parts after the subshell run in the outer folder', () => {
    expect(readSearches('(cd /tmp && ls) ; rg foo src')).toEqual([
      { program: 'rg', pattern: 'foo', paths: ['src'], folder: FOLDER },
    ]);
    expect(readSearches('(cd sub && rg a .) && (rg b .)')).toEqual([
      { program: 'rg', pattern: 'a', paths: ['.'], folder: `${FOLDER}/sub` },
      { program: 'rg', pattern: 'b', paths: ['.'], folder: FOLDER },
    ]);
    expect(readSearches('(cd "$other" && rg a src); rg b src')).toEqual([
      { program: 'rg', pattern: 'b', paths: ['src'], folder: FOLDER },
    ]);
  });

  it('finds each search of a pipeline, also after xargs', () => {
    expect(readSearches("find src -name '*.ts' -type f | xargs -0 grep -l foo")).toEqual([
      { program: 'find', pattern: '*.ts', paths: ['src'], folder: FOLDER },
      { program: 'grep', pattern: 'foo', paths: [], folder: FOLDER },
    ]);
  });

  it('reads a listing of files without a pattern', () => {
    expect(readSearches('rg --files src')).toEqual([
      { program: 'rg', pattern: undefined, paths: ['src'], folder: FOLDER },
    ]);
  });

  it('finds no search in a filter of a pipe without a path: it reads a text, not the files', () => {
    expect(readSearches('cat out.txt | grep -v "^ *$"')).toEqual([]);
    expect(readSearches('git log --oneline | rg fix | head')).toEqual([]);
    expect(readSearches('rg --files src | rg test')).toEqual([
      { program: 'rg', pattern: undefined, paths: ['src'], folder: FOLDER },
    ]);
    expect(readSearches('cat list.txt | grep foo src')).toEqual([
      { program: 'grep', pattern: 'foo', paths: ['src'], folder: FOLDER },
    ]);
  });

  it('reads git grep, with the folder of -C', () => {
    expect(readSearches('git -C sub grep -n foo -- lib')).toEqual([
      { program: 'git grep', pattern: 'foo', paths: ['lib'], folder: `${FOLDER}/sub` },
    ]);
    expect(readSearches('git log --grep foo')).toEqual([]);
  });

  it('skips the redirections and their targets', () => {
    expect(readSearches('grep -rn foo src 2>/dev/null > out.txt 2>&1')).toEqual([
      { program: 'grep', pattern: 'foo', paths: ['src'], folder: FOLDER },
    ]);
  });

  it('skips the assignments and the prefixes before the program', () => {
    expect(readSearches('LC_ALL=C env time /usr/bin/grep -n foo a.ts')).toEqual([
      { program: 'grep', pattern: 'foo', paths: ['a.ts'], folder: FOLDER },
    ]);
  });

  it('finds no search in a read, a here-document or a comment', () => {
    expect(readSearches('sed -n 1,20p a.ts; cat b.ts')).toEqual([]);
    expect(readSearches("python3 - <<'EOF'\ngrep foo src\nEOF\necho done")).toEqual([]);
    expect(readSearches('cat << END && echo ok\ngrep foo src\nEND\nrg bar lib')).toEqual([
      { program: 'rg', pattern: 'bar', paths: ['lib'], folder: FOLDER },
    ]);
    expect(readSearches('echo start # grep foo src')).toEqual([]);
  });

  it('starts no here-document at a << inside the quotes or after an escape', () => {
    expect(readSearches("rg '<<EOF' src\nrg foo lib").map((search) => search.paths)).toEqual([['src'], ['lib']]);
    expect(readSearches('grep "a<<b" src\nrg c lib').map((search) => search.paths)).toEqual([['src'], ['lib']]);
    expect(readSearches('echo \\<<x\nrg c lib').map((search) => search.paths)).toEqual([['lib']]);
  });
});

describe('the reads of findSearchCommands', () => {
  it('finds the files of cat, head, tail and sed -n', () => {
    expect(listReads('cat -n a.ts b.ts')).toEqual(['cat a.ts b.ts']);
    expect(listReads('head -20 a.ts; head -n 5 b.ts; head -c100 c.ts')).toEqual([
      'head a.ts',
      'head b.ts',
      'head c.ts',
    ]);
    expect(listReads('tail -n +5 a.ts && tail -f b.ts')).toEqual(['tail a.ts', 'tail b.ts']);
    expect(listReads("sed -n '1,20p' a.ts")).toEqual(['sed a.ts']);
    expect(listReads("sed -nE -e '1p' -e '2p' a.ts b.ts")).toEqual(['sed a.ts b.ts']);
  });

  it('starts a path from the folder of a cd', () => {
    expect(listReads('cd src && cat a.ts')).toEqual(['cat a.ts in /work/repo/src']);
  });

  it('finds no read in a filter of a pipe, a write or a here-document', () => {
    expect(listReads('rg foo src | head -5')).toEqual([]);
    expect(listReads('ls | cat')).toEqual([]);
    expect(listReads("cat > a.ts <<'EOF'\ntext\nEOF")).toEqual([]);
    expect(listReads("sed -i '' 's/a/b/' a.ts; sed -i.bak -n 1p a.ts; sed -n -i 1p a.ts")).toEqual([]);
    expect(listReads("sed 's/a/b/' a.ts")).toEqual([]);
    expect(listReads('echo cat a.ts; less a.ts')).toEqual([]);
  });

  it('finds no read in a command that writes its output into a file', () => {
    for (const command of [
      'cat a.ts > b.ts',
      'cat a.ts >> b.ts',
      'sed -n 1p a.ts >b.ts',
      'cat a.ts &> b.ts',
      'cat a.ts 1> b.ts',
    ]) {
      expect(listReads(command)).toEqual([]);
    }
    for (const command of ['cat a.ts 2>/dev/null', 'cat a.ts 2>&1', 'cat a.ts >&2', 'cat a.ts | grep x > out.txt']) {
      expect(listReads(command)).toEqual(['cat a.ts']);
    }
  });

  it('finds a search and a read in one command, in their order', () => {
    expect(findSearchCommands('rg foo src && cat a.ts', FOLDER)).toMatchObject([
      { program: 'rg', paths: ['src'] },
      { program: 'cat', paths: ['a.ts'], isRead: true },
    ]);
  });
});

describe('summarizeRead', () => {
  it('gives the files, 80 characters or fewer', () => {
    expect(summarizeRead(['src/a.ts', 'src/b.ts'])).toBe('src/a.ts, src/b.ts');
    expect(summarizeRead(['a'.repeat(200)])).toHaveLength(80);
  });
});

describe('summarizeSearch', () => {
  it('gives the program and the pattern, or the paths without a pattern', () => {
    expect(summarizeSearch(findSearchCommands('rg -n findFeature src', FOLDER))).toBe('rg findFeature');
    expect(summarizeSearch(findSearchCommands('rg --files src; grep -n x a.ts', FOLDER))).toBe('rg src · grep x');
  });

  it('cuts a long text to 80 characters', () => {
    const summary = summarizeSearch(findSearchCommands(`rg "${'a'.repeat(200)}"`, FOLDER));
    expect(summary).toHaveLength(80);
    expect(summary.endsWith('…')).toBe(true);
  });
});
