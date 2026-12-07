import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PACKAGE_FILE_PATH, readPackageFile } from '../src/analysed-repo/package-file.ts';

// The package file of the analysed repo (S65): only the parts that tell the test runner.

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function makeRepo(packageText?: string): string {
  const repo = mkdtempSync(join(tmpdir(), 'antatlas-package-file-'));
  folders.push(repo);
  if (packageText !== undefined) writeFileSync(join(repo, PACKAGE_FILE_PATH), packageText);
  return repo;
}

describe('readPackageFile', () => {
  it('reads the script `test` and the dependencies, and ignores the other fields', () => {
    const repo = makeRepo(
      JSON.stringify({
        name: 'x',
        workspaces: 3,
        scripts: { test: 'vitest run', build: 'vite' },
        devDependencies: { vitest: '5.1.2' },
      }),
    );
    expect(readPackageFile(repo)).toEqual({ scripts: { test: 'vitest run' }, devDependencies: { vitest: '5.1.2' } });
  });

  it('gives undefined without a package file, also for a symbolic link to a file outside the repo', () => {
    expect(readPackageFile(makeRepo())).toBeUndefined();
    const outside = makeRepo('{}');
    const repo = makeRepo();
    symlinkSync(join(outside, PACKAGE_FILE_PATH), join(repo, PACKAGE_FILE_PATH));
    expect(readPackageFile(repo)).toBeUndefined();
  });

  it('throws for a file that is not JSON or has a wrong shape', () => {
    expect(() => readPackageFile(makeRepo('{ no'))).toThrow(/package.json is not valid JSON/);
    expect(() => readPackageFile(makeRepo(JSON.stringify({ scripts: { test: 7 } })))).toThrow(
      /package.json is not correct/,
    );
  });
});
