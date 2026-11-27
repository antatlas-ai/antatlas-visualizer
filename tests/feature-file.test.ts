import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFeatureFile, updateFeatureFile } from '../src/analysed-repo/feature-file.ts';
import type { NamedFeature } from '../src/analysed-repo/feature-file-schema.ts';

// A known name of the temporary file: a test puts a symbolic link at that path.
vi.mock('node:crypto', async (importOriginal) => ({
  ...(await importOriginal<typeof import('node:crypto')>()),
  randomUUID: () => 'known-id',
}));

const folders: string[] = [];

function makeTemporaryFolder(): string {
  const path = mkdtempSync(join(tmpdir(), 'antatlas-features-'));
  folders.push(path);
  return path;
}

function makeRepoWithFeatureFile(text?: string): string {
  const repo = makeTemporaryFolder();
  if (text !== undefined) {
    mkdirSync(join(repo, '.antatlas'));
    writeFileSync(join(repo, '.antatlas/features.json'), text);
  }
  return repo;
}

afterEach(() => {
  for (const path of folders.splice(0)) rmSync(path, { recursive: true, force: true });
});

describe('the feature file', () => {
  it('gives no features when the repo has no file', () => {
    expect(readFeatureFile(makeRepoWithFeatureFile())).toEqual([]);
  });

  it('reads the named features', () => {
    const features = [{ name: 'auth', file: 'controllers/user.js', function: 'UserController.login', line: 12 }];
    expect(readFeatureFile(makeRepoWithFeatureFile(JSON.stringify({ features })))).toEqual(features);
  });

  it('reads the description of a feature', () => {
    const features = [{ name: 'Chats', description: 'Keeps the chats of a person.', file: 'routes/chatRouter.js' }];
    expect(readFeatureFile(makeRepoWithFeatureFile(JSON.stringify({ features })))).toEqual(features);
  });

  it('tells the file and the problem when the JSON is not valid', () => {
    expect(() => readFeatureFile(makeRepoWithFeatureFile('{ features: '))).toThrow(
      /\.antatlas\/features\.json is not valid JSON/,
    );
  });

  it('tells the file and the field when the shape is not correct', () => {
    const text = JSON.stringify({ features: [{ name: '', file: 'a.js' }] });
    expect(() => readFeatureFile(makeRepoWithFeatureFile(text))).toThrow(
      /\.antatlas\/features\.json is not correct[\s\S]*name/,
    );
  });

  it('does not read a symbolic link to a file outside the repo', () => {
    const outside = join(makeTemporaryFolder(), 'secret.txt');
    writeFileSync(outside, '## not JSON');
    const repo = makeRepoWithFeatureFile();
    mkdirSync(join(repo, '.antatlas'));
    symlinkSync(outside, join(repo, '.antatlas/features.json'));
    expect(readFeatureFile(repo)).toEqual([]);
  });

  it('does not read a path that is not a regular file', () => {
    const repo = makeRepoWithFeatureFile();
    mkdirSync(join(repo, '.antatlas/features.json'), { recursive: true });
    expect(readFeatureFile(repo)).toEqual([]);
  });
});

describe('the write of the feature file', () => {
  const login = { name: 'Log in', file: 'controllers/user.js', function: 'UserController.login' };
  const user = { name: 'User accounts', file: 'routes/userRouter.js' };
  const add = (repo: string, entries: NamedFeature[]): void =>
    updateFeatureFile(repo, (features) => [...features, ...entries]);

  it('makes the folder and the file when the repo has none', () => {
    const repo = makeRepoWithFeatureFile();
    add(repo, [user, login]);
    expect(readFeatureFile(repo)).toEqual([user, login]);
    expect(readFileSync(join(repo, '.antatlas/features.json'), 'utf8')).toMatch(/^\{\n {2}"features": \[\n[\s\S]*\n$/);
    expect(readdirSync(join(repo, '.antatlas'))).toEqual(['features.json']);
  });

  it('keeps the entries that are in the file and adds the new ones at the end', () => {
    const person = { name: 'Chats', file: 'routes/chatRouter.js' };
    const repo = makeRepoWithFeatureFile(JSON.stringify({ features: [person] }));
    add(repo, [user]);
    expect(readFeatureFile(repo)).toEqual([person, user]);
  });

  it('gives the entries of the file to the update and writes the entries that it gives', () => {
    const repo = makeRepoWithFeatureFile(JSON.stringify({ features: [user, login] }));
    updateFeatureFile(repo, (features) =>
      features.map((entry) => (entry === features[1] ? { ...entry, description: 'Checks the password.' } : entry)),
    );
    expect(readFeatureFile(repo)).toEqual([user, { ...login, description: 'Checks the password.' }]);
  });

  it('does not write into a folder outside the repo', () => {
    const outside = makeTemporaryFolder();
    const repo = makeRepoWithFeatureFile();
    symlinkSync(outside, join(repo, '.antatlas'));
    expect(() => add(repo, [user])).toThrow(/\.antatlas is not a folder inside the repo/);
    expect(readdirSync(outside)).toEqual([]);
  });

  it('does not replace a symbolic link to a file outside the repo', () => {
    const outside = join(makeTemporaryFolder(), 'features.json');
    writeFileSync(outside, '{"features": []}');
    const repo = makeRepoWithFeatureFile();
    mkdirSync(join(repo, '.antatlas'));
    symlinkSync(outside, join(repo, '.antatlas/features.json'));
    expect(() => add(repo, [user])).toThrow(/is not a regular file inside the repo/);
    expect(readFileSync(outside, 'utf8')).toBe('{"features": []}');
  });

  it('does not write through a symbolic link at the path of the temporary file', () => {
    const outside = join(makeTemporaryFolder(), 'target.txt');
    writeFileSync(outside, 'keep');
    const repo = makeRepoWithFeatureFile(JSON.stringify({ features: [user] }));
    symlinkSync(outside, join(repo, '.antatlas/features.json.known-id.tmp'));
    expect(() => add(repo, [login])).toThrow(/EEXIST/);
    expect(readFileSync(outside, 'utf8')).toBe('keep');
    expect(readFeatureFile(repo)).toEqual([user]);
  });

  it('refuses an entry of a wrong shape and does not change the file', () => {
    const repo = makeRepoWithFeatureFile(JSON.stringify({ features: [user] }));
    expect(() => add(repo, [{ name: '', file: 'a.js' }])).toThrow();
    expect(readFeatureFile(repo)).toEqual([user]);
  });
});
