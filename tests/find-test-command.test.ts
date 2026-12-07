import { describe, expect, it } from 'vitest';
import { type FunctionImpact, findTestCommand, listImpactTestFiles } from '../src/report-function-impact/index.ts';

// The command that runs only the test files of a report (S65).

describe('findTestCommand', () => {
  it('finds the runner in the script `test` first', () => {
    const files = ['tests/a.test.ts'];
    expect(findTestCommand({ scripts: { test: 'vitest run' } }, files)).toBe('npx vitest run tests/a.test.ts');
    expect(findTestCommand({ scripts: { test: 'jest --coverage' }, devDependencies: { vitest: '1' } }, files)).toBe(
      'npx jest tests/a.test.ts',
    );
    expect(findTestCommand({ scripts: { test: 'node --experimental-strip-types --test' } }, files)).toBe(
      'node --test tests/a.test.ts',
    );
    expect(findTestCommand({ scripts: { test: 'cross-env CI=1 npx vitest' } }, files)).toBe(
      'npx vitest run tests/a.test.ts',
    );
  });

  it('finds the runner in the names of the dependencies when the script does not tell it', () => {
    const files = ['tests/a.test.ts'];
    expect(findTestCommand({ scripts: { test: 'npm run check' }, devDependencies: { vitest: '5' } }, files)).toBe(
      'npx vitest run tests/a.test.ts',
    );
    expect(findTestCommand({ dependencies: { jest: '30' } }, files)).toBe('npx jest tests/a.test.ts');
  });

  it('gives no command for another runner, no package file, no test file or more than 20 test files', () => {
    const files = ['tests/a.test.ts'];
    expect(findTestCommand({ scripts: { test: 'mocha' } }, files)).toBeUndefined();
    expect(findTestCommand({ scripts: { test: 'vitest-like-tool' } }, files)).toBeUndefined();
    expect(findTestCommand({ devDependencies: { 'jest-extended': '1' } }, files)).toBeUndefined();
    expect(findTestCommand(undefined, files)).toBeUndefined();
    expect(findTestCommand({ scripts: { test: 'vitest' } }, [])).toBeUndefined();
    const manyFiles = Array.from({ length: 21 }, (_, index) => `tests/t${index}.test.ts`);
    expect(findTestCommand({ scripts: { test: 'vitest' } }, manyFiles)).toBeUndefined();
    expect(findTestCommand({ scripts: { test: 'vitest' } }, manyFiles.slice(1))).toMatch(/^npx vitest run /);
  });

  it('puts a file with another character in single quotes, and refuses a control character', () => {
    const vitest = { scripts: { test: 'vitest' } };
    expect(findTestCommand(vitest, ['tests/@scope/a_b-c.test.ts', "tests/it's here.test.ts", 'tests/$x.test.ts'])).toBe(
      `npx vitest run tests/@scope/a_b-c.test.ts 'tests/it'\\''s here.test.ts' 'tests/$x.test.ts'`,
    );
    expect(findTestCommand(vitest, ['tests/a\nrm -rf.test.ts'])).toBeUndefined();
    expect(findTestCommand(vitest, ['tests/a‮.test.ts'])).toBeUndefined();
  });
});

describe('listImpactTestFiles', () => {
  it('lists the test files and the test files of the callers, each file one time, in the order of the report', () => {
    const caller = { name: 'run', file: 'src/run.ts', line: 1 } as FunctionImpact['callers'][number];
    const impact = (tests: string[], callerTests: string[]) =>
      ({
        tests: tests.map((file) => ({ file, type: 'unit' })),
        callerTests: callerTests.map((file) => ({ file, type: 'unit', caller })),
      }) as unknown as FunctionImpact;
    expect(
      listImpactTestFiles([
        impact(['tests/b.test.ts', 'tests/a.test.ts'], []),
        impact([], ['tests/a.test.ts', 'tests/c.test.ts']),
      ]),
    ).toEqual(['tests/b.test.ts', 'tests/a.test.ts', 'tests/c.test.ts']);
  });
});
