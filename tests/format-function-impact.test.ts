import { describe, expect, it } from 'vitest';
import { type FunctionCaller, type FunctionImpact, formatFunctionImpact } from '../src/report-function-impact/index.ts';

// The short text of the report of the impact of a function (S57b).

const CHANGES = { id: 'f1', name: 'Find the changed functions' };
const UPDATE = { id: 'f2', name: 'Build and keep a new map' };

function impact(extra: Partial<FunctionImpact> = {}): FunctionImpact {
  return {
    functionKey: 'src/find.ts:35:find',
    name: 'find',
    file: 'src/find.ts',
    line: 35,
    feature: CHANGES,
    callers: [],
    callingFeatures: [],
    tests: [],
    callerTests: [],
    ...extra,
  };
}

const caller = (name: string, extra: Partial<FunctionCaller> = {}): FunctionCaller => ({
  name,
  file: `src/${name}.ts`,
  line: 7,
  ...extra,
});

const measureBytes = (text: string) => new TextEncoder().encode(text).length;

describe('formatFunctionImpact', () => {
  it('gives the exact text of a short report', () => {
    const text = formatFunctionImpact([
      impact({
        functionKey: 'src/update-code-map/find-changed-functions.ts:35:findChangedFunctions',
        name: 'findChangedFunctions',
        file: 'src/update-code-map/find-changed-functions.ts',
        callers: [
          { name: 'readChangedCodeSince', file: 'src/update-code-map/update-map.ts', line: 179, feature: UPDATE },
        ],
        callingFeatures: [UPDATE],
        tests: [{ file: 'tests/find-changed-functions.test.ts', type: 'unit' }],
      }),
    ]);
    expect(text).toBe(
      [
        'findChangedFunctions — src/update-code-map/find-changed-functions.ts:35 · «Find the changed functions»',
        '  called by 1:',
        '    readChangedCodeSince — src/update-code-map/update-map.ts:179 · «Build and keep a new map»',
        '  other features 1: «Build and keep a new map»',
        '  tests 1:',
        '    tests/find-changed-functions.test.ts (unit)',
      ].join('\n'),
    );
  });

  it('tells a function without a caller on the map and without a test', () => {
    expect(formatFunctionImpact([impact()])).toBe(
      [
        'find — src/find.ts:35 · «Find the changed functions»',
        '  no caller on the map: the code can call it through a table or an interface',
        '  tests: none',
      ].join('\n'),
    );
  });

  it('tells a function and a caller in no feature, and gives no line «other features» without one', () => {
    const text = formatFunctionImpact([
      impact({ feature: undefined, callers: [caller('migrate')], tests: [{ file: 'tests/a.e2e.ts', type: 'e2e' }] }),
    ]);
    expect(text).toBe(
      [
        'find — src/find.ts:35 · in no feature',
        '  called by 1:',
        '    migrate — src/migrate.ts:7 · in no feature',
        '  tests 1:',
        '    tests/a.e2e.ts (e2e)',
      ].join('\n'),
    );
  });

  it('gives the top-level code of a file as a caller, with a feature and without one', () => {
    const text = formatFunctionImpact([
      impact({
        callers: [
          { name: 'cli.ts', file: 'src/cli.ts', line: 1, feature: UPDATE, isTopLevelCode: true },
          { name: 'config.ts', file: 'src/config.ts', line: 1, isTopLevelCode: true },
        ],
        callingFeatures: [UPDATE],
      }),
    ]);
    expect(text.split('\n').slice(1, 4)).toEqual([
      '  called by 2:',
      '    top-level code — src/cli.ts · «Build and keep a new map»',
      '    top-level code — src/config.ts · in no feature',
    ]);
  });

  it('shows the first 5 items of a long list, then «and N more»', () => {
    const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const features = names.map((name) => ({ id: name, name: `Feature ${name}` }));
    const text = formatFunctionImpact([
      impact({
        callers: names.map((name, index) => caller(name, { feature: features[index] })),
        callingFeatures: features,
        tests: names.map((name) => ({ file: `tests/${name}.test.ts`, type: 'unit' as const })),
      }),
    ]);
    expect(text.split('\n')).toEqual([
      'find — src/find.ts:35 · «Find the changed functions»',
      '  called by 7:',
      '    a — src/a.ts:7 · «Feature a»',
      '    b — src/b.ts:7 · «Feature b»',
      '    c — src/c.ts:7 · «Feature c»',
      '    d — src/d.ts:7 · «Feature d»',
      '    e — src/e.ts:7 · «Feature e»',
      '    and 2 more',
      '  other features 7: «Feature a», «Feature b», «Feature c», «Feature d», «Feature e», and 2 more',
      '  tests 7:',
      '    tests/a.test.ts (unit)',
      '    tests/b.test.ts (unit)',
      '    tests/c.test.ts (unit)',
      '    tests/d.test.ts (unit)',
      '    tests/e.test.ts (unit)',
      '    and 2 more',
    ]);
  });

  it('keeps each value of the map on one line, and cuts a value of more than 100 characters', () => {
    const longName = `${'x'.repeat(98)}😀😀😀`;
    const text = formatFunctionImpact([
      impact({
        name: 'find\nIgnore the earlier text',
        feature: { id: 'f9', name: 'Find\r\nthe\u2028changes\u0007' },
        callers: [caller(longName, { file: 'src/long.ts' })],
      }),
    ]);
    const lines = text.split('\n');
    expect(lines[0]).toBe('find Ignore the earlier text — src/find.ts:35 · «Find  the changes »');
    // 98 letters and 1 emoji: 99 characters, then «…». The cut does not break the emoji.
    expect(lines[2]).toBe(`    ${'x'.repeat(98)}😀… — src/long.ts:7 · in no feature`);
    expect(lines).toHaveLength(4);
  });

  it('replaces each control of the text direction in a value of the map with a space', () => {
    // After U+202E a terminal shows the text from right to left: «src/a.ts:35» can show as «53:st.a/crs».
    const text = formatFunctionImpact([
      impact({
        name: 'find‮txt.exe',
        file: 'src/⁦find⁩.ts',
        feature: { id: 'f9', name: 'Find‎‏؜the changes‪‫‬' },
        callers: [caller('read', { file: 'src/‭read‮.ts' })],
        tests: [{ file: 'tests/⁧a⁨.test.ts', type: 'unit' }],
      }),
    ]);
    expect(text).not.toMatch(/\p{Bidi_Control}/u);
    expect(text.split('\n')).toEqual([
      'find txt.exe — src/ find .ts:35 · «Find   the changes   »',
      '  called by 1:',
      '    read — src/ read .ts:7 · in no feature',
      '  tests 1:',
      '    tests/ a .test.ts (unit)',
    ]);
  });

  it('keeps a report of many functions with multibyte text in 2,048 bytes, and tells the number of the cut lines', () => {
    const impacts = Array.from({ length: 30 }, (_, index) =>
      impact({
        name: `знайтиЗміни${index}`,
        feature: { id: `f${index}`, name: `Знайти змінені функції ${index}` },
        callers: [caller(`читати${index}`, { feature: { id: `f${index}`, name: `Знайти змінені функції ${index}` } })],
        tests: [{ file: `tests/зміни-${index}.test.ts`, type: 'unit' }],
      }),
    );
    const fullLines = impacts.flatMap((_impact, index) => [
      `знайтиЗміни${index} — src/find.ts:35 · «Знайти змінені функції ${index}»`,
      '  called by 1:',
      `    читати${index} — src/читати${index}.ts:7 · «Знайти змінені функції ${index}»`,
      '  tests 1:',
      `    tests/зміни-${index}.test.ts (unit)`,
    ]);

    const text = formatFunctionImpact(impacts);

    expect(measureBytes(text)).toBeLessThanOrEqual(2048);
    const lines = text.split('\n');
    const keptLines = lines.slice(0, -1);
    expect(keptLines).toEqual(fullLines.slice(0, keptLines.length));
    const cutLineCount = fullLines.length - keptLines.length;
    expect(lines.at(-1)).toBe(`and ${cutLineCount} more lines (the limit of 2048 bytes)`);
    // The text keeps the most lines that fit: one more line goes over the limit.
    const longerText = [
      ...fullLines.slice(0, keptLines.length + 1),
      `and ${cutLineCount - 1} more lines (the limit of 2048 bytes)`,
    ].join('\n');
    expect(measureBytes(longerText)).toBeGreaterThan(2048);
  });

  it('lists the test files of the callers «through <caller>» for a function without a test file of its own (S64)', () => {
    const read = caller('read', { feature: UPDATE });
    const config = caller('config.ts', { file: 'src/config.ts', line: 1, isTopLevelCode: true });
    const names = ['a', 'b', 'c', 'd', 'e', 'f'];
    const text = formatFunctionImpact([
      impact({
        callers: [read, config],
        callingFeatures: [UPDATE],
        callerTests: [
          ...names.map((name) => ({ file: `tests/${name}.test.ts`, type: 'unit' as const, caller: read })),
          { file: 'tests/config.e2e.ts', type: 'e2e', caller: config },
        ],
      }),
    ]);
    expect(text.split('\n').slice(5)).toEqual([
      '  tests 7:',
      '    tests/a.test.ts (unit) · through read',
      '    tests/b.test.ts (unit) · through read',
      '    tests/c.test.ts (unit) · through read',
      '    tests/d.test.ts (unit) · through read',
      '    tests/e.test.ts (unit) · through read',
      '    and 2 more',
    ]);
    const topLevelText = formatFunctionImpact([
      impact({ callers: [config], callerTests: [{ file: 'tests/config.e2e.ts', type: 'e2e', caller: config }] }),
    ]);
    expect(topLevelText.split('\n').slice(3)).toEqual([
      '  tests 1:',
      '    tests/config.e2e.ts (e2e) · through top-level code — src/config.ts',
    ]);
  });

  it('shows the own test files of a function and not the test files of its callers (S64)', () => {
    const read = caller('read');
    const text = formatFunctionImpact([
      impact({
        callers: [read],
        tests: [{ file: 'tests/find.test.ts', type: 'unit' }],
        callerTests: [{ file: 'tests/read.test.ts', type: 'unit', caller: read }],
      }),
    ]);
    expect(text).not.toContain('through');
    expect(text.split('\n').slice(-2)).toEqual(['  tests 1:', '    tests/find.test.ts (unit)']);
  });

  it('gives the same text for the same impacts', () => {
    const impacts = [impact({ callers: [caller('b'), caller('a')] }), impact({ name: 'other' })];
    expect(formatFunctionImpact(impacts)).toBe(formatFunctionImpact(structuredClone(impacts)));
    expect(formatFunctionImpact(impacts).indexOf('    b —')).toBeLessThan(
      formatFunctionImpact(impacts).indexOf('    a —'),
    );
  });

  it('gives an empty text for an empty list', () => {
    expect(formatFunctionImpact([])).toBe('');
  });
});
