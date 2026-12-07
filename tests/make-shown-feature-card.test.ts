import { describe, expect, it } from 'vitest';
import { CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import type { DiffPartRange } from '../src/code-map-contract/shift-function-ranges.ts';
import {
  type FeatureCardReaders,
  makeFeatureCard,
  makeShownFeatureCard,
  type ShownCardMap,
} from '../src/make-feature-card/index.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

// The card of the feature that the page shows in its panel (S62d). The map has two entry files: `src/cli.ts`
// («CLI»: `runCli` calls `buildMap` of «Build») and `web/main.tsx`.

const COMMIT = 'abcdef0123456789abcdef0123456789abcdef01';
const ENTRIES = ['src/cli.ts', 'web/main.tsx'];

function node(id: string, name: string, file: string, line: number, extra: Partial<FeatureTreeNode> = {}) {
  return { id, name, kind: 'function' as const, file, line, endLine: line + 9, children: [], ...extra };
}

const ROOT: FeatureTreeNode = {
  id: 'repo',
  name: 'repo',
  kind: 'repo',
  file: '.',
  line: 1,
  children: [
    node('cli', 'runCli', 'src/cli.ts', 1, {
      feature: { name: 'CLI', source: 'file' },
      children: [node('build', 'buildMap', 'src/build.ts', 5, { feature: { name: 'Build', source: 'file' } })],
    }),
    node('page', 'App', 'web/main.tsx', 1),
  ],
};

function makeMap(): ShownCardMap {
  const map = CodeMapSchema.parse({
    repo: 'sample',
    language: 'typescript',
    entry: 'src/cli.ts',
    entries: ENTRIES,
    root: ROOT,
    features: collectTestFeatures(ROOT),
  });
  return { ...map, commit: COMMIT };
}

/** An uncommitted edit adds 2 lines at the start of `src/build.ts`. */
const readDiffParts = (_commit: string, file: string): DiffPartRange[] =>
  file === 'src/build.ts' ? [{ oldFirst: 0, oldCount: 0, newFirst: 1, newCount: 2 }] : [];

/** The readers of the card: the edit above, no commit, no uncommitted file and no test command. */
const readers: FeatureCardReaders = {
  readDiffParts,
  readLastCommits: () => [],
  readUncommittedFiles: () => [],
  findTestCommand: () => undefined,
};

function findFeatureId(map: ShownCardMap, name: string): string {
  const feature = map.features.find((item) => item.name === name);
  if (feature === undefined) throw new Error(`The test map has no feature «${name}».`);
  return feature.id;
}

describe('makeShownFeatureCard', () => {
  it('gives the text of makeFeatureCard for a feature of the shown map, with the lines of the working tree', () => {
    const map = makeMap();
    const featureId = findFeatureId(map, 'Build');
    const result = makeShownFeatureCard({ map, commit: COMMIT, entries: ENTRIES, featureId, readers });
    expect(result).toEqual({ text: makeFeatureCard(map, featureId, readers) });
    expect('text' in result && result.text.split('\n')).toEqual(
      expect.arrayContaining(['AntAtlas card of the feature «Build»', '  buildMap src/build.ts:7-16']),
    );
  });

  it('tells that the map changed without a stored map, at another commit or with other entry files', () => {
    const map = makeMap();
    const featureId = findFeatureId(map, 'Build');
    const changed = {
      problem: 'The stored map changed after the page loaded it. Reload the page.',
      isMapChanged: true,
    };
    const request = { map, commit: COMMIT, entries: ENTRIES, featureId, readers };
    expect(makeShownFeatureCard({ ...request, map: undefined })).toEqual(changed);
    expect(makeShownFeatureCard({ ...request, commit: 'b'.repeat(40) })).toEqual(changed);
    expect(makeShownFeatureCard({ ...request, entries: ['src/cli.ts'] })).toEqual(changed);
    expect(makeShownFeatureCard({ ...request, entries: ['web/main.tsx', 'src/cli.ts'] })).toEqual(changed);
  });

  it('tells an unknown feature of the shown map: the page does not load the map again', () => {
    const result = makeShownFeatureCard({
      map: makeMap(),
      commit: COMMIT,
      entries: ENTRIES,
      featureId: 'n999',
      readers,
    });
    expect(result).toEqual({ problem: 'The stored map has no feature with the id n999.', isMapChanged: false });
  });
});
