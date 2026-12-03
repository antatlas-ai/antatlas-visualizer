import { describe, expect, it } from 'vitest';
import { FileChangeSchema } from '../src/code-map-contract/feature-changes-schema.ts';
import { parseFileDiff } from '../src/update-code-map/parse-file-diff.ts';

// The output of `git diff -U3 --no-renames` for one file (S50).

const MODIFIED = [
  'diff --git a/src/card.ts b/src/card.ts',
  'index 1111111..2222222 100644',
  '--- a/src/card.ts',
  '+++ b/src/card.ts',
  '@@ -198,4 +198,5 @@ function FeatureCard({ data }: Props) {',
  '   const name = data.name;',
  '-  return name;',
  '+  const tag = data.tag;',
  '+  return name + tag;',
  '',
  ' }',
  '@@ -230 +231 @@',
  '-old',
  '\\ No newline at end of file',
  '+new',
  '\\ No newline at end of file',
  '',
].join('\n');

describe('parseFileDiff', () => {
  it('gives the parts of a changed file: the first lines, the line of git above them, the lines and the counts', () => {
    const change = parseFileDiff('src/card.ts', MODIFIED);
    expect(change).toEqual({
      file: 'src/card.ts',
      state: 'modified',
      diff: {
        addedLineCount: 3,
        removedLineCount: 2,
        parts: [
          {
            oldLine: 198,
            newLine: 198,
            heading: 'function FeatureCard({ data }: Props) {',
            lines: [
              { kind: 'context', text: '  const name = data.name;' },
              { kind: 'removed', text: '  return name;' },
              { kind: 'added', text: '  const tag = data.tag;' },
              { kind: 'added', text: '  return name + tag;' },
              { kind: 'context', text: '' },
              { kind: 'context', text: '}' },
            ],
          },
          {
            oldLine: 230,
            newLine: 231,
            lines: [
              { kind: 'removed', text: 'old' },
              { kind: 'added', text: 'new' },
            ],
          },
        ],
      },
    });
    expect(FileChangeSchema.parse(change)).toEqual(change);
  });

  it('tells a new file, a removed file, and a file that is the same as at the last view', () => {
    const added = [
      'diff --git a/x.ts b/x.ts',
      'new file mode 100644',
      '--- /dev/null',
      '+++ b/x.ts',
      '@@ -0,0 +1 @@',
      '+a',
    ];
    expect(parseFileDiff('x.ts', added.join('\n'))).toMatchObject({ state: 'added', diff: { addedLineCount: 1 } });
    const removed = [
      'diff --git a/x.ts b/x.ts',
      'deleted file mode 100644',
      '--- a/x.ts',
      '+++ /dev/null',
      '@@ -1 +0,0 @@',
      '-a',
    ];
    expect(parseFileDiff('x.ts', removed.join('\n'))).toMatchObject({
      state: 'removed',
      diff: { removedLineCount: 1 },
    });
    expect(parseFileDiff('x.ts', '')).toEqual({ file: 'x.ts', state: 'unchanged' });
  });

  it('reads a line of the code that looks like a head of git as a line of the code', () => {
    const output = ['--- a/x.ts', '+++ b/x.ts', '@@ -1,2 +1,2 @@', '---- a/y.ts', '++++ b/y.ts', ' new file mode'].join(
      '\n',
    );
    expect(parseFileDiff('x.ts', output).diff?.parts[0]?.lines).toEqual([
      { kind: 'removed', text: '--- a/y.ts' },
      { kind: 'added', text: '+++ b/y.ts' },
      { kind: 'context', text: 'new file mode' },
    ]);
  });
});
