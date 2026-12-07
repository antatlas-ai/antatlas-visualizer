import { describe, expect, it } from 'vitest';
import { readImpactReport } from '../src/measure-agent-work/read-impact-report.ts';
import { EDIT_HOOK_REPORTS } from './support/agent-log-lines.ts';

describe('readImpactReport', () => {
  it('gives the names of the reported functions and of their callers, and tells the tests', () => {
    expect(readImpactReport(EDIT_HOOK_REPORTS.twoFunctions)).toEqual({
      functionNames: ['formatWorkReport', 'tokenCost'],
      callerNames: ['runWorkMeter', 'formatWorkReport'],
      hasTests: true,
    });
  });

  it('gives no name for the top-level code and for the lines of new code, and no tests for «tests: none»', () => {
    expect(readImpactReport(EDIT_HOOK_REPORTS.topLevelCaller)).toEqual({
      functionNames: ['runWorkMeter'],
      callerNames: [],
      hasTests: false,
    });
  });

  it('gives the last part of a name after a dot', () => {
    expect(readImpactReport(EDIT_HOOK_REPORTS.classMethods)).toEqual({
      functionNames: ['toCodeFunction'],
      callerNames: ['findReferencedFunction', 'findNamedFunctions', 'findFunctionsOfName', 'listFunctions'],
      hasTests: false,
    });
  });

  it('gives no name for «and N more» and for the line of the other features', () => {
    expect(readImpactReport(EDIT_HOOK_REPORTS.manyCallers)).toEqual({
      functionNames: ['readRepoFile'],
      callerNames: ['readPackageEntryFiles', 'findPageEntryFiles', 'readMapFile', 'runEditHook', 'readFeatureFile'],
      hasTests: false,
    });
  });

  it('reads a report that the limit of 2048 bytes cut, and a text without a function line', () => {
    const cutReport = [
      'The impact of the edit of src/a.ts 1-90 (the map at 1234567):',
      'saveDraft — src/a.ts:3 · «Drafts»',
      '  called by 1:',
      '    Editor.onSave — src/editor.ts:40 · «Editor»',
      '  tests 2:',
      'and 12 more lines (the limit of 2048 bytes)',
    ].join('\n');
    expect(readImpactReport(cutReport)).toEqual({
      functionNames: ['saveDraft'],
      callerNames: ['onSave'],
      hasTests: true,
    });
    expect(readImpactReport('The impact of the edit of src/a.ts 1-2 (the map at 1234567):')).toEqual({
      functionNames: [],
      callerNames: [],
      hasTests: false,
    });
  });
});
