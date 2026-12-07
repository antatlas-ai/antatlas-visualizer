import { describe, expect, it } from 'vitest';
import { type CardContext, type FeatureCard, formatFeatureCard } from '../src/make-feature-card/index.ts';

// The short text of the card (S62b, S68a): at most 8,192 bytes in UTF-8, and each text of the map on one line.

const IN_WORKING_TREE: CardContext = {
  currentLines: { place: 'working-tree', linesByKey: new Map() },
  testCommand: undefined,
  uncommittedFiles: [],
  lastCommits: [],
};
const RIGHT_TO_LEFT_OVERRIDE = String.fromCodePoint(0x202e);

function makeCard(card: Partial<FeatureCard> = {}): FeatureCard {
  return {
    id: 'n1',
    name: 'Build',
    path: ['CLI', 'Build'],
    ownFunctions: [{ name: 'buildMap', file: 'src/build.ts', line: 5, endLine: 15 }],
    subFeatures: [],
    files: { ownFiles: [], usedFiles: [] },
    calledFeatures: [],
    callers: [],
    sharedCode: [],
    tests: [],
    ...card,
  };
}

/** `count` functions with a long file, to fill the budget of the card. */
function makeFunctions(count: number, prefix: string): { name: string; file: string; line: number; endLine: number }[] {
  return Array.from({ length: count }, (_, index) => ({
    name: `${prefix}${index}`,
    file: `src/a-long-folder-of-the-feature/a-long-file-name-${index}.ts`,
    line: index + 1,
    endLine: index + 2,
  }));
}

function measureBytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

describe('formatFeatureCard', () => {
  it('gives each text of the map on one line: a line break and U+202E become a space', () => {
    const name = `Build${RIGHT_TO_LEFT_OVERRIDE}\nmap`;
    const text = formatFeatureCard(
      makeCard({
        name,
        path: ['CLI\r\nInjected', name],
        description: `Builds\nthe map.${RIGHT_TO_LEFT_OVERRIDE}`,
        ownFunctions: [{ name: `run\nCli${RIGHT_TO_LEFT_OVERRIDE}`, file: 'src/cli\n.ts', line: 1, endLine: 9 }],
        subFeatures: ['Write\nfiles'],
        callers: [
          {
            calledFunction: { name: `run\nCli${RIGHT_TO_LEFT_OVERRIDE}`, file: 'src/cli\n.ts', line: 1 },
            caller: { name: 'main', file: `src/main${RIGHT_TO_LEFT_OVERRIDE}.ts`, line: 3 },
            featureName: 'Entry\npoint',
          },
        ],
        tests: [{ file: 'tests/cli\n.test.ts', type: 'unit' }],
        files: { ownFiles: ['src/cli\n.ts'], usedFiles: [`src/log${RIGHT_TO_LEFT_OVERRIDE}.ts`] },
        calledFeatures: [
          {
            ownFunction: { name: `run\nCli${RIGHT_TO_LEFT_OVERRIDE}`, file: 'src/cli\n.ts', line: 1 },
            calledFunction: { name: 'log\nline', file: 'src/log\n.ts', line: 4, endLine: 8 },
            featureName: 'Log\nfeature',
          },
        ],
        sharedCode: [{ name: 'trim', file: 'src/util\n.ts', line: 2 }],
      }),
      {
        ...IN_WORKING_TREE,
        testCommand: 'npx vitest run tests/cli\n.test.ts',
        uncommittedFiles: ['src/cli\n.ts'],
        lastCommits: [
          { commit: 'abc1234', date: '2026-12-07', subject: `stage(S68a):\nThe card${RIGHT_TO_LEFT_OVERRIDE}` },
        ],
      },
    );
    expect(text.split('\n')).toEqual([
      'AntAtlas card of the feature «Build  map»',
      'Path: CLI  Injected › Build  map',
      'Description: Builds the map. ',
      'Lines: in the working tree',
      'Own functions 1:',
      '  run Cli  src/cli .ts:1-9',
      'Sub-features 1:',
      '  Write files',
      'Files 2:',
      '  src/cli .ts (own)',
      '  src/log .ts (used)',
      'Called by other features 1:',
      '  main src/main .ts:3 → run Cli  (feature «Entry point»)',
      'Calls other features 1:',
      '  run Cli  → log line src/log .ts:4-8 (feature «Log feature»)',
      'Shared code 1 function in 1 file:',
      '  src/util .ts (1 function)',
      'Tests 1:',
      '  tests/cli .test.ts (unit)',
      'Run: npx vitest run tests/cli .test.ts',
      'Uncommitted files 1:',
      '  src/cli .ts',
      'Last commits 1:',
      '  abc1234 2026-12-07 stage(S68a): The card ',
    ]);
  });

  it('tells the shared code by file, at most 10 files, and the facts that git or the package file cannot give', () => {
    const sharedCode = [
      ...makeFunctions(12, 'shared'),
      { name: 'more', file: 'src/a-long-folder-of-the-feature/a-long-file-name-0.ts', line: 50 },
    ];
    const lines = formatFeatureCard(makeCard({ sharedCode }), {
      ...IN_WORKING_TREE,
      uncommittedFiles: undefined,
      lastCommits: undefined,
    }).split('\n');
    const sharedHead = lines.indexOf('Shared code 13 functions in 12 files:');
    expect(lines.slice(sharedHead + 1, sharedHead + 3)).toEqual([
      '  src/a-long-folder-of-the-feature/a-long-file-name-0.ts (2 functions)',
      '  src/a-long-folder-of-the-feature/a-long-file-name-1.ts (1 function)',
    ]);
    expect(lines[sharedHead + 11]).toBe('  and 2 more');
    expect(lines.slice(-4)).toEqual([
      'Tests 0:',
      'Run: (no test command)',
      'Uncommitted files: (git cannot list them)',
      'Last commits: (git cannot read the history)',
    ]);
  });

  it('cuts a description of more than 600 characters, and tells a description that is older than the code', () => {
    const description = 'a'.repeat(700);
    const lines = formatFeatureCard(makeCard({ description, isStale: true }), IN_WORKING_TREE).split('\n');
    expect(lines[2]).toBe(`Description: ${'a'.repeat(599)}… (older than the code)`);
    expect(formatFeatureCard(makeCard(), IN_WORKING_TREE).split('\n')[2]).toBe('Description: (no description)');
  });

  it('gives no line of a mark to a feature without a change that a person did not review', () => {
    expect(formatFeatureCard(makeCard(), IN_WORKING_TREE)).not.toContain('Not reviewed');
  });

  it('shows the lists after the own functions by name only and with 20 items when the full card is too long', () => {
    const callers = makeFunctions(200, 'caller').map((caller) => ({
      calledFunction: { name: 'buildMap', file: 'src/build.ts', line: 5 },
      caller,
      featureName: 'Other',
    }));
    const text = formatFeatureCard(
      makeCard({ ownFunctions: makeFunctions(30, 'own'), callers, sharedCode: makeFunctions(200, 'shared') }),
      IN_WORKING_TREE,
    );
    const lines = text.split('\n');
    expect(measureBytes(text)).toBeLessThanOrEqual(8192);
    // The own functions keep their files and lines.
    expect(lines.filter((line) => line.startsWith('  own'))).toHaveLength(30);
    expect(lines).toContain('  own29 src/a-long-folder-of-the-feature/a-long-file-name-29.ts:30-31');
    const callerHead = lines.indexOf('Called by other features 200:');
    expect(lines.slice(callerHead + 1, callerHead + 3)).toEqual([
      '  caller0 → buildMap (feature «Other»)',
      '  caller1 → buildMap (feature «Other»)',
    ]);
    expect(lines[callerHead + 21]).toBe('  and 180 more');
    const sharedHead = lines.indexOf('Shared code 200 functions in 200 files:');
    expect(lines.slice(sharedHead + 10, sharedHead + 12)).toEqual([
      '  src/a-long-folder-of-the-feature/a-long-file-name-9.ts (1 function)',
      '  and 190 more',
    ]);
  });

  it('keeps a card of a feature with 400 functions in 8,192 bytes: the own functions first, then «and N more»', () => {
    const text = formatFeatureCard(
      makeCard({
        ownFunctions: makeFunctions(400, 'own'),
        subFeatures: makeFunctions(400, 'sub').map(({ name }) => name),
        sharedCode: makeFunctions(400, 'shared'),
        tests: makeFunctions(400, 'test').map(({ file }) => ({ file, type: 'unit' as const })),
        change: 'changed',
        changedFunctions: makeFunctions(400, 'own'),
      }),
      IN_WORKING_TREE,
    );
    const lines = text.split('\n');
    expect(measureBytes(text)).toBeLessThanOrEqual(8192);
    expect(lines.slice(4, 11)).toEqual([
      'Own functions 400:',
      '  own0 src/a-long-folder-of-the-feature/a-long-file-name-0.ts:1-2',
      '  own1 src/a-long-folder-of-the-feature/a-long-file-name-1.ts:2-3',
      '  own2 src/a-long-folder-of-the-feature/a-long-file-name-2.ts:3-4',
      '  own3 src/a-long-folder-of-the-feature/a-long-file-name-3.ts:4-5',
      '  own4 src/a-long-folder-of-the-feature/a-long-file-name-4.ts:5-6',
      '  and 395 more',
    ]);
    expect(lines.slice(-8)).toEqual([
      'Not reviewed: changed, 400 changed functions:',
      '  own0',
      '  own1',
      '  own2',
      '  own3',
      '  own4',
      '  and 395 more',
      'Last commits 0:',
    ]);
  });

  it('cuts the last lines of a card that is still too long, and keeps the mark as the first line', () => {
    // Each character of these texts has 4 bytes in UTF-8.
    const longName = '𝒜'.repeat(100);
    const text = formatFeatureCard(
      makeCard({
        path: Array.from({ length: 10 }, () => longName),
        description: '𝒜'.repeat(600),
        ownFunctions: makeFunctions(5, longName),
      }),
      IN_WORKING_TREE,
    );
    const lines = text.split('\n');
    expect(measureBytes(text)).toBeLessThanOrEqual(8192);
    expect(lines[0]).toBe('AntAtlas card of the feature «Build»');
    expect(lines.at(-1)).toMatch(/^and \d+ more lines \(the limit of 8192 bytes\)$/);
  });
});
