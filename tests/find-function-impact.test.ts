import { describe, expect, it } from 'vitest';
import { CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import { findFunctionImpact } from '../src/report-function-impact/index.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

// The impact of a function (S57a): its callers, their features and its tests.
//
// `App` («Page») calls `panel` («Panel»), which calls `tags`; `tags` calls `walk`, and `walk` calls itself. `App`
// also calls `label`. `report` («Report») calls `tags` (a `repeat` node), `summary` and `chart`; the last two call
// `label` (`repeat` nodes). The top-level code of `config.ts` calls `tags`. The entry loads `cli.ts` («CLI»), whose
// top-level code calls `runCli`; then the entry calls `runCli` again: a `repeat` node, a part of «CLI». In
// `unreached`, `migrate` calls `tags` and `seed`.

function node(
  id: string,
  name: string,
  file: string,
  children: FeatureTreeNode[] = [],
  extra: Partial<FeatureTreeNode> = {},
): FeatureTreeNode {
  return { id, name, kind: 'function', file, line: 1, endLine: 9, children, ...extra };
}

const repeat = (id: string, name: string, file: string, ref: string, line = 1): FeatureTreeNode =>
  node(id, name, file, [], { line, mark: 'repeat', ref });

const feature = (name: string, parts?: string[]): Partial<FeatureTreeNode> => ({
  feature: { name, source: 'file', ...(parts && { parts }) },
});

const ROOT = node(
  'n0',
  'index.ts',
  'index.ts',
  [
    node(
      'n1',
      'App',
      'app.ts',
      [
        node(
          'n2',
          'panel',
          'panel.ts',
          [
            node('n3', 'tags', 'tags.ts', [
              node(
                'n4',
                'walk',
                'tags.ts',
                [node('n5', 'walk', 'tags.ts', [], { line: 20, endLine: 29, mark: 'recursion', ref: 'n4' })],
                { line: 20, endLine: 29 },
              ),
            ]),
          ],
          feature('Panel'),
        ),
        node('n13', 'label', 'label.ts'),
      ],
      feature('Page'),
    ),
    node(
      'n6',
      'report',
      'report.ts',
      [
        repeat('n7', 'tags', 'tags.ts', 'n3'),
        node('n14', 'summary', 'report.ts', [repeat('n15', 'label', 'label.ts', 'n13')], { line: 12, endLine: 20 }),
        node('n16', 'chart', 'report.ts', [repeat('n17', 'label', 'label.ts', 'n13')], { line: 30, endLine: 40 }),
      ],
      feature('Report'),
    ),
    node('n8', 'config.ts', 'config.ts', [repeat('n9', 'tags', 'tags.ts', 'n3')], { kind: 'file' }),
    node('n10', 'cli.ts', 'cli.ts', [node('n12', 'runCli', 'cli.ts', [], { line: 5 })], {
      kind: 'file',
      ...feature('CLI', ['n11']),
    }),
    repeat('n11', 'runCli', 'cli.ts', 'n12', 5),
  ],
  { kind: 'file' },
);

/** The map of the tree: the schema of the map checks it. */
const MAP = CodeMapSchema.parse({
  repo: 'sample',
  language: 'typescript',
  entry: 'index.ts',
  root: ROOT,
  features: collectTestFeatures(ROOT),
  unreached: [
    {
      file: 'migrations.ts',
      nodes: [
        node('m1', 'migrate', 'migrations.ts', [
          repeat('m2', 'tags', 'tags.ts', 'n3'),
          node('m3', 'seed', 'migrations.ts', [], { line: 12, endLine: 20 }),
        ]),
      ],
    },
  ],
  tests: [
    { file: 'tests/app.e2e.ts', type: 'e2e', nodes: ['n1', 'n2', 'n3'] },
    { file: 'tests/cli.test.ts', type: 'integration', nodes: [] },
    { file: 'tests/seed.test.ts', type: 'unit', nodes: ['m3'] },
    { file: 'tests/tags.test.ts', type: 'unit', nodes: ['n3'] },
  ],
});

const PAGE = { id: 'n1', name: 'Page' };
const PANEL = { id: 'n2', name: 'Panel' };
const REPORT = { id: 'n6', name: 'Report' };
const CLI = { id: 'n10', name: 'CLI' };

const TAGS = 'tags.ts:1:tags';
const WALK = 'tags.ts:20:walk';
const LABEL = 'label.ts:1:label';
const RUN_CLI = 'cli.ts:5:runCli';
const MIGRATE = 'migrations.ts:1:migrate';
const SEED = 'migrations.ts:12:seed';

const findImpact = (functionKey: string) => findFunctionImpact(MAP, new Set([functionKey]));

describe('findFunctionImpact', () => {
  it('gives the callers in two features, one of them the feature of the function, and the callers in no feature', () => {
    expect(findImpact(TAGS)).toEqual([
      {
        functionKey: TAGS,
        name: 'tags',
        file: 'tags.ts',
        line: 1,
        feature: PANEL,
        callers: [
          { name: 'panel', file: 'panel.ts', line: 1, feature: PANEL },
          { name: 'report', file: 'report.ts', line: 1, feature: REPORT },
          { name: 'config.ts', file: 'config.ts', line: 1, isTopLevelCode: true },
          { name: 'migrate', file: 'migrations.ts', line: 1 },
        ],
        callingFeatures: [REPORT],
        tests: [
          { file: 'tests/app.e2e.ts', type: 'e2e' },
          { file: 'tests/tags.test.ts', type: 'unit' },
        ],
        callerTests: [],
      },
    ]);
  });

  it('gives a feature with two callers one time in `callingFeatures`', () => {
    const [impact] = findImpact(LABEL);
    expect(impact?.feature).toEqual(PAGE);
    expect(impact?.callers).toEqual([
      { name: 'App', file: 'app.ts', line: 1, feature: PAGE },
      { name: 'summary', file: 'report.ts', line: 12, feature: REPORT },
      { name: 'chart', file: 'report.ts', line: 30, feature: REPORT },
    ]);
    expect(impact?.callingFeatures).toEqual([REPORT]);
  });

  it('gives the items in the order of the map, not in the order of the query', () => {
    const impacts = findFunctionImpact(MAP, new Set([SEED, WALK, TAGS]));
    expect(impacts.map(({ functionKey }) => functionKey)).toEqual([TAGS, WALK, SEED]);
  });

  it('gives a `repeat` call the feature of the `repeat` node, not the feature of its caller node', () => {
    // The entry `index.ts` is in no feature, but its `repeat` call of `runCli` is a part of «CLI».
    const [impact] = findImpact(RUN_CLI);
    expect(impact?.feature).toEqual(CLI);
    expect(impact?.callers).toEqual([
      { name: 'cli.ts', file: 'cli.ts', line: 1, feature: CLI, isTopLevelCode: true },
      { name: 'index.ts', file: 'index.ts', line: 1, feature: CLI, isTopLevelCode: true },
    ]);
    expect(impact?.callingFeatures).toEqual([]);
  });

  it('gives a function without a caller, and a function that no test calls', () => {
    // A function in no feature has no field `feature`, and a caller in no feature has none too.
    expect(findImpact(MIGRATE)).toStrictEqual([
      {
        functionKey: MIGRATE,
        name: 'migrate',
        file: 'migrations.ts',
        line: 1,
        callers: [],
        callingFeatures: [],
        tests: [],
        callerTests: [],
      },
    ]);
    expect(findImpact(WALK)[0]?.tests).toEqual([]);
  });

  it('gives a caller in `unreached`, and a function only in `unreached` that a test calls', () => {
    expect(findImpact(TAGS)[0]?.callers.at(-1)).toEqual({ name: 'migrate', file: 'migrations.ts', line: 1 });
    expect(findImpact(SEED)).toStrictEqual([
      {
        functionKey: SEED,
        name: 'seed',
        file: 'migrations.ts',
        line: 12,
        callers: [{ name: 'migrate', file: 'migrations.ts', line: 1 }],
        callingFeatures: [],
        tests: [{ file: 'tests/seed.test.ts', type: 'unit' }],
        callerTests: [],
      },
    ]);
  });

  it('does not give the function as its own caller in a direct recursion', () => {
    const [impact] = findImpact(WALK);
    expect(impact?.feature).toEqual(PANEL);
    expect(impact?.callers).toEqual([{ name: 'tags', file: 'tags.ts', line: 1, feature: PANEL }]);
    expect(impact?.callingFeatures).toEqual([]);
  });

  it('gives two functions with one key two items, each with its own callers and tests (qa of S57a)', () => {
    // A getter and a setter on one line (`get value() {…} set value(v) {…}`) have the same file, line and name.
    // `read` («Read») calls the getter. `write` («Write») calls the setter, and the setter calls the getter.
    const root = node(
      'k0',
      'index.ts',
      'index.ts',
      [
        node('k1', 'read', 'read.ts', [node('k2', 'Store.value', 'store.ts', [], { kind: 'method', line: 3 })], {
          ...feature('Read'),
        }),
        node(
          'k3',
          'write',
          'write.ts',
          [
            node('k4', 'Store.value', 'store.ts', [repeat('k5', 'Store.value', 'store.ts', 'k2', 3)], {
              kind: 'method',
              line: 3,
            }),
          ],
          feature('Write'),
        ),
      ],
      { kind: 'file' },
    );
    const map = CodeMapSchema.parse({
      repo: 'sample',
      language: 'typescript',
      entry: 'index.ts',
      root,
      features: collectTestFeatures(root),
      tests: [
        { file: 'tests/read.test.ts', type: 'unit', nodes: ['k2'] },
        { file: 'tests/write.test.ts', type: 'unit', nodes: ['k4'] },
      ],
    });
    const read = { id: 'k1', name: 'Read' };
    const write = { id: 'k3', name: 'Write' };
    const value = { functionKey: 'store.ts:3:Store.value', name: 'Store.value', file: 'store.ts', line: 3 };
    expect(findFunctionImpact(map, new Set([value.functionKey]))).toEqual([
      {
        ...value,
        feature: read,
        callers: [
          { name: 'read', file: 'read.ts', line: 1, feature: read },
          { name: 'Store.value', file: 'store.ts', line: 3, feature: write },
        ],
        callingFeatures: [write],
        tests: [{ file: 'tests/read.test.ts', type: 'unit' }],
        callerTests: [],
      },
      {
        ...value,
        feature: write,
        callers: [{ name: 'write', file: 'write.ts', line: 1, feature: write }],
        callingFeatures: [],
        tests: [{ file: 'tests/write.test.ts', type: 'unit' }],
        callerTests: [],
      },
    ]);
  });

  it('gives the test files of the callers, one level up, only to a function without a test file of its own (S64)', () => {
    // `walk` has no test file: `tags` calls it, and two test files call `tags`.
    expect(findImpact(WALK)[0]?.callerTests).toEqual([
      { file: 'tests/app.e2e.ts', type: 'e2e', caller: { name: 'tags', file: 'tags.ts', line: 1, feature: PANEL } },
      { file: 'tests/tags.test.ts', type: 'unit', caller: { name: 'tags', file: 'tags.ts', line: 1, feature: PANEL } },
    ]);
    // `label`: only the test file of `App`; `summary` and `chart` have none. Not two levels up.
    expect(findImpact(LABEL)[0]?.callerTests).toEqual([
      { file: 'tests/app.e2e.ts', type: 'e2e', caller: { name: 'App', file: 'app.ts', line: 1, feature: PAGE } },
    ]);
    // `tags` has test files of its own: the tests of `panel` and of `report` do not count.
    expect(findImpact(TAGS)[0]?.callerTests).toEqual([]);
    // No test file calls `runCli` or its callers.
    expect(findImpact(RUN_CLI)[0]?.callerTests).toEqual([]);
  });

  it('gives the test files of the top-level code of a file and of a caller in `unreached`, each file one time (S64)', () => {
    const map = {
      ...MAP,
      tests: [
        { file: 'tests/index.test.ts', type: 'integration' as const, nodes: ['n0', 'n10'] },
        { file: 'tests/cli.test.ts', type: 'integration' as const, nodes: ['n10'] },
        { file: 'tests/migrate.test.ts', type: 'unit' as const, nodes: ['m1'] },
      ],
    };
    const cliCode = { name: 'cli.ts', file: 'cli.ts', line: 1, feature: CLI, isTopLevelCode: true };
    expect(findFunctionImpact(map, new Set([RUN_CLI]))[0]?.callerTests).toEqual([
      { file: 'tests/index.test.ts', type: 'integration', caller: cliCode },
      { file: 'tests/cli.test.ts', type: 'integration', caller: cliCode },
    ]);
    expect(findFunctionImpact(map, new Set([SEED]))[0]?.callerTests).toEqual([
      { file: 'tests/migrate.test.ts', type: 'unit', caller: { name: 'migrate', file: 'migrations.ts', line: 1 } },
    ]);
  });

  it('gives no item for a key that is not on the map, or for the key of a node of a file', () => {
    expect(
      findFunctionImpact(MAP, new Set(['tags.ts:5:tags', 'config.ts:1:config.ts', 'index.ts:1:index.ts'])),
    ).toEqual([]);
  });
});
