import { describe, expect, it, vi } from 'vitest';
import type { CodeMap, Feature, FeatureChange, TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import { CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import { markChangedFeatures } from '../src/update-code-map/mark-changed-features.ts';

// The features below the entry: `login` (src/user.ts, it uses src/db.ts), `report` (src/report.ts)
// and, when `hasAudit`, `audit` (src/audit.ts). A build gives new ids to the nodes: `idPrefix`
// makes the ids of another build. Each function has the lines 1-5, unless `hasNoEndLines`.
function buildTestMap(
  options: {
    idPrefix?: string;
    hasAudit?: boolean;
    hasNoEndLines?: boolean;
    changes?: Record<string, FeatureChange>;
    changedModules?: Record<string, string[]>;
    newModules?: Record<string, string[]>;
  } = {},
): CodeMap {
  const id = (name: string) => `${options.idPrefix ?? 'a'}-${name}`;
  const leaf = (name: string, file: string, children: TreeNode[] = []): TreeNode => ({
    id: id(name),
    name,
    kind: 'function',
    file,
    line: 1,
    ...(!options.hasNoEndLines && { endLine: 5 }),
    children,
  });
  const login = leaf('login', 'src/user.ts', [leaf('save', 'src/db.ts')]);
  const report = leaf('report', 'src/report.ts');
  const audit = leaf('audit', 'src/audit.ts');
  const children = options.hasAudit ? [login, report, audit] : [login, report];
  const root: TreeNode = {
    id: id('root'),
    name: 'src/index.ts',
    kind: 'file',
    file: 'src/index.ts',
    line: 1,
    children,
  };
  const feature = (node: TreeNode, modules: string[]): Feature => {
    const change = options.changes?.[node.name];
    const changedModules = options.changedModules?.[node.name];
    const newModules = options.newModules?.[node.name];
    return {
      id: node.id,
      name: node.name,
      source: 'file',
      nodes: [node.id],
      modules,
      ...(change && { change }),
      ...(changedModules && { changedModules }),
      ...(newModules && { newModules }),
    };
  };
  const features = [feature(login, ['src/db.ts', 'src/user.ts']), feature(report, ['src/report.ts'])];
  if (options.hasAudit) features.push(feature(audit, ['src/audit.ts']));
  return { repo: 'app', language: 'typescript', entry: 'src/index.ts', root, features };
}

/** The marks of the map by the name of the feature. */
const readChanges = (map: CodeMap): Record<string, FeatureChange> =>
  Object.fromEntries(map.features.flatMap((feature) => (feature.change ? [[feature.name, feature.change]] : [])));

describe('the marks of the new and the changed features', () => {
  it('gives no mark without an earlier map: the tool cannot compare', () => {
    const map = buildTestMap({ hasAudit: true, changes: { login: 'changed' } });
    expect(readChanges(markChangedFeatures(map, undefined, undefined))).toEqual({});
  });

  it('marks a feature that is not in the earlier map as new, with new ids of the nodes', () => {
    const earlierMap = buildTestMap();
    const map = buildTestMap({ idPrefix: 'b', hasAudit: true });
    expect(readChanges(markChangedFeatures(map, earlierMap, new Set(['src/audit.ts'])))).toEqual({ audit: 'new' });
  });

  it('marks a feature with a changed module, also a module of the shared code that it runs', () => {
    const earlierMap = buildTestMap();
    const map = buildTestMap({ idPrefix: 'b' });
    expect(readChanges(markChangedFeatures(map, earlierMap, new Set(['src/db.ts'])))).toEqual({ login: 'changed' });
    expect(readChanges(markChangedFeatures(map, earlierMap, new Set(['README.md'])))).toEqual({});
  });

  it('keeps the mark of the earlier map until the user reviews the feature', () => {
    const earlierMap = buildTestMap({ hasAudit: true, changes: { audit: 'new', login: 'changed' } });
    const map = buildTestMap({ idPrefix: 'b', hasAudit: true });
    // `audit` stays new also after a change of its code: the user did not see it yet.
    const changes = readChanges(markChangedFeatures(map, earlierMap, new Set(['src/audit.ts'])));
    expect(changes).toEqual({ audit: 'new', login: 'changed' });
  });

  it('marks each feature as changed when git does not know the earlier commit', () => {
    const earlierMap = buildTestMap();
    const map = buildTestMap({ idPrefix: 'b' });
    expect(readChanges(markChangedFeatures(map, earlierMap, undefined))).toEqual({
      login: 'changed',
      report: 'changed',
    });
  });

  it('marks a feature that lost a changed module: the modules of the earlier map count too', () => {
    const earlierMap = buildTestMap();
    const map = buildTestMap({ idPrefix: 'b' });
    const loginWithoutDb = {
      ...map,
      features: map.features.map((feature) => ({ ...feature, modules: [feature.modules.at(-1) ?? ''] })),
    };
    expect(loginWithoutDb.features[0]?.modules).toEqual(['src/user.ts']);
    expect(readChanges(markChangedFeatures(loginWithoutDb, earlierMap, new Set(['src/db.ts'])))).toEqual({
      login: 'changed',
    });
  });

  it('finds the feature of the earlier map when a second function with the same name comes into its file', () => {
    // The earlier map: `run` in src/job.ts:3. The new map: the same `run` at line 3, and a new `run` at line 20.
    const run = (id: string, line: number): TreeNode => ({
      id,
      name: 'run',
      kind: 'function',
      file: 'src/job.ts',
      line,
      children: [],
    });
    const buildJobMap = (nodes: TreeNode[]): CodeMap => ({
      repo: 'app',
      language: 'typescript',
      entry: 'src/index.ts',
      root: { id: 'root', name: 'src/index.ts', kind: 'file', file: 'src/index.ts', line: 1, children: nodes },
      features: nodes.map((node) => ({
        id: node.id,
        name: `run ${node.line}`,
        source: 'file',
        nodes: [node.id],
        modules: ['src/job.ts'],
      })),
    });
    const earlierMap = buildJobMap([run('a-run', 3)]);
    const map = buildJobMap([run('b-run', 3), run('b-other-run', 20)]);
    expect(readChanges(markChangedFeatures(map, earlierMap, new Set(['src/job.ts'])))).toEqual({
      'run 3': 'changed',
      'run 20': 'new',
    });
  });

  it('gives a map that agrees with the schema, and the schema keeps the changed modules', () => {
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b', hasAudit: true }),
      buildTestMap(),
      new Set(['src/db.ts']),
    );
    expect(map.features[0]?.changedModules).toEqual(['src/db.ts']);
    expect(CodeMapSchema.parse(map)).toEqual(map);
  });
});

/** The changed modules of the marked features by the name of the feature. `undefined`: no list. */
const readChangedModules = (map: CodeMap): Record<string, string[] | undefined> =>
  Object.fromEntries(
    map.features.flatMap((feature) => (feature.change ? [[feature.name, feature.changedModules]] : [])),
  );

describe('the changed modules of a new or changed feature (S24, S25)', () => {
  it('gives only the changed files of the feature', () => {
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b' }),
      buildTestMap(),
      new Set(['src/db.ts', 'README.md']),
    );
    expect(readChangedModules(map)).toEqual({ login: ['src/db.ts'] });
  });

  it('keeps the file of a module that the feature lost: the modules of the earlier map count too', () => {
    const map = buildTestMap({ idPrefix: 'b' });
    const loginWithoutDb = {
      ...map,
      features: map.features.map((feature) => ({ ...feature, modules: [feature.modules.at(-1) ?? ''] })),
    };
    const marked = markChangedFeatures(loginWithoutDb, buildTestMap(), new Set(['src/db.ts']));
    expect(readChangedModules(marked)).toEqual({ login: ['src/db.ts'] });
  });

  it('adds the files of the earlier mark that the user did not review, and keeps an empty list', () => {
    const earlierMap = buildTestMap({
      hasAudit: true,
      changes: { login: 'changed', report: 'changed' },
      changedModules: { login: ['src/user.ts'], report: [] },
    });
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b', hasAudit: true }),
      earlierMap,
      new Set(['src/db.ts']),
    );
    expect(readChangedModules(map)).toEqual({ login: ['src/db.ts', 'src/user.ts'], report: [] });
  });

  it('keeps no list when the earlier mark has no list, also after a diff that git knows', () => {
    const earlierMap = buildTestMap({ changes: { login: 'changed' } });
    const map = markChangedFeatures(buildTestMap({ idPrefix: 'b' }), earlierMap, new Set(['src/db.ts']));
    expect(readChangedModules(map)).toEqual({ login: undefined });
    expect(map.features[0]).not.toHaveProperty('changedModules');
  });

  it('gives no list when git does not know the earlier commit: each module counts', () => {
    const map = markChangedFeatures(buildTestMap({ idPrefix: 'b' }), buildTestMap(), undefined);
    expect(readChangedModules(map)).toEqual({ login: undefined, report: undefined });
  });

  it('gives a list to a new feature too, and keeps no list of an earlier new mark without a list', () => {
    const earlierMap = buildTestMap({ changes: { report: 'new' } });
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b', hasAudit: true }),
      earlierMap,
      new Set(['src/audit.ts', 'src/report.ts']),
    );
    expect(readChangedModules(map)).toEqual({ audit: ['src/audit.ts'], report: undefined });
  });

  it('removes the list of a feature without a mark: a new build has no earlier list', () => {
    const map = buildTestMap({ idPrefix: 'b', changedModules: { report: ['src/report.ts'] } });
    const marked = markChangedFeatures(map, buildTestMap(), new Set());
    expect(marked.features.some((feature) => 'changedModules' in feature)).toBe(false);
  });
});

/** The new modules of the marked features by the name of the feature. `undefined`: no new file. */
const readNewModules = (map: CodeMap): Record<string, string[] | undefined> =>
  Object.fromEntries(map.features.flatMap((feature) => (feature.change ? [[feature.name, feature.newModules]] : [])));

describe('the new modules of a new or changed feature (S25)', () => {
  it('gives the added files of a changed feature, and not its other changed files', () => {
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b' }),
      buildTestMap(),
      new Set(['src/db.ts', 'src/user.ts']),
      new Set(['src/db.ts', 'src/other.ts']),
    );
    expect(readChangedModules(map)).toEqual({ login: ['src/db.ts', 'src/user.ts'] });
    expect(readNewModules(map)).toEqual({ login: ['src/db.ts'] });
    expect(CodeMapSchema.parse(map)).toEqual(map);
  });

  it('gives the added files of a new feature, and not the old files that it runs', () => {
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b', hasAudit: true }),
      buildTestMap(),
      new Set(['src/audit.ts']),
      new Set(['src/audit.ts']),
    );
    expect(readNewModules(map)).toEqual({ audit: ['src/audit.ts'] });
    expect(map.features.find((feature) => feature.name === 'login')).not.toHaveProperty('newModules');
  });

  it('keeps a new file of the earlier mark new after a change of it: the user did not see it', () => {
    const earlierMap = buildTestMap({
      changes: { login: 'changed' },
      changedModules: { login: ['src/db.ts'] },
      newModules: { login: ['src/db.ts'] },
    });
    const map = markChangedFeatures(buildTestMap({ idPrefix: 'b' }), earlierMap, new Set(['src/db.ts', 'src/user.ts']));
    expect(readChangedModules(map)).toEqual({ login: ['src/db.ts', 'src/user.ts'] });
    expect(readNewModules(map)).toEqual({ login: ['src/db.ts'] });
  });

  it('keeps a file blue when a commit removed it and the next commit adds it again (qa of S25)', () => {
    // The earlier mark: a commit removed src/db.ts, which existed at the last review.
    const earlierMap = buildTestMap({ changes: { login: 'changed' }, changedModules: { login: ['src/db.ts'] } });
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b' }),
      earlierMap,
      new Set(['src/db.ts']),
      new Set(['src/db.ts']),
    );
    expect(readChangedModules(map)).toEqual({ login: ['src/db.ts'] });
    expect(readNewModules(map)).toEqual({ login: undefined });
  });

  it('gives no new modules without a list: the full branch has one color', () => {
    const map = markChangedFeatures(buildTestMap({ idPrefix: 'b' }), buildTestMap(), undefined, new Set(['src/db.ts']));
    expect(readNewModules(map)).toEqual({ login: undefined, report: undefined });
  });

  it('removes the new modules of a feature without a mark', () => {
    const map = buildTestMap({
      idPrefix: 'b',
      changedModules: { report: ['src/report.ts'] },
      newModules: { report: ['src/report.ts'] },
    });
    const marked = markChangedFeatures(map, buildTestMap(), new Set());
    expect(marked.features.some((feature) => 'newModules' in feature)).toBe(false);
  });
});

/** The commit of the last view of the marked features by the name of the feature. */
const readChangedSince = (map: CodeMap): Record<string, string | undefined> =>
  Object.fromEntries(map.features.flatMap((feature) => (feature.change ? [[feature.name, feature.changedSince]] : [])));

describe('the commit of the last view of a new or changed feature (S50)', () => {
  const FIRST = '1'.repeat(40);
  const SECOND = '2'.repeat(40);

  it('gives a new mark the commit of the earlier map: the user saw the code of the feature there', () => {
    const earlierMap = { ...buildTestMap(), commit: FIRST };
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b', hasAudit: true }),
      earlierMap,
      new Set(['src/audit.ts', 'src/db.ts']),
      new Set(['src/audit.ts']),
    );
    expect(readChangedSince(map)).toEqual({ audit: FIRST, login: FIRST });
    expect(CodeMapSchema.parse(map)).toEqual(map);
  });

  it('keeps the commit of an earlier mark that the user did not review, and a mark from before S50 stays without one', () => {
    const earlierMap = {
      ...buildTestMap({ changes: { login: 'changed', report: 'changed' }, changedModules: { login: [], report: [] } }),
      commit: SECOND,
    };
    earlierMap.features = earlierMap.features.map((feature) =>
      feature.name === 'login' ? { ...feature, changedSince: FIRST } : feature,
    );
    const map = markChangedFeatures(buildTestMap({ idPrefix: 'b' }), earlierMap, new Set(['src/db.ts']));
    expect(readChangedSince(map)).toEqual({ login: FIRST, report: undefined });
    expect(map.features[1]).not.toHaveProperty('changedSince');
  });

  it('gives no commit without the list of the changed files, and removes the commit of a feature without a mark', () => {
    const unknownDiff = markChangedFeatures(
      buildTestMap({ idPrefix: 'b' }),
      { ...buildTestMap(), commit: FIRST },
      undefined,
    );
    expect(readChangedSince(unknownDiff)).toEqual({ login: undefined, report: undefined });
    const earlierMap = { ...buildTestMap(), commit: FIRST };
    const withOldCommit = buildTestMap({ idPrefix: 'b', changedModules: { report: [] } });
    withOldCommit.features = withOldCommit.features.map((feature) => ({ ...feature, changedSince: FIRST }));
    const marked = markChangedFeatures(withOldCommit, earlierMap, new Set());
    expect(marked.features.some((feature) => 'changedSince' in feature)).toBe(false);
  });

  it('refuses a commit of the last view without the list of the changed files', () => {
    const map = buildTestMap({ changes: { login: 'changed' } });
    map.features = map.features.map((feature) => ({ ...feature, changedSince: FIRST }));
    expect(CodeMapSchema.safeParse(map).success).toBe(false);
  });
});

describe('the rule by function (S52)', () => {
  const FIRST = '1'.repeat(40);
  const SECOND = '2'.repeat(40);
  // The test map has `login` (src/user.ts) that calls `save` (src/db.ts), and `report` (src/report.ts). Each node
  // has the line 1: the key of a function is its file, the line 1 and its name.
  const codeOf = (functionKeys: string[], topLevelFiles: string[] = [], topLevelOnlyFiles: string[] = []) => ({
    functionKeys: new Set(functionKeys),
    topLevelFiles: new Set(topLevelFiles),
    topLevelOnlyFiles: new Set(topLevelOnlyFiles),
    addedFiles: new Set<string>(),
  });
  const readFunctions = (map: CodeMap) =>
    Object.fromEntries(
      map.features.flatMap((feature) =>
        feature.change ? [[feature.name, feature.changedFunctions?.map(({ name }) => name)]] : [],
      ),
    );

  it('marks only the feature whose own function changed, with the changed functions and the base commit', () => {
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b' }),
      { ...buildTestMap(), commit: FIRST },
      new Set(['src/db.ts']),
      new Set(),
      () => codeOf(['src/db.ts:1:save']),
    );
    expect(readFunctions(map)).toEqual({ login: ['save'] });
    expect(map.features[0]).toMatchObject({ change: 'changed', changedModules: ['src/db.ts'], changedSince: FIRST });
    expect(CodeMapSchema.parse(map)).toEqual(map);
  });

  it('gives no mark to a feature whose changed file has only other functions of it', () => {
    // A changed function of `src/report.ts` that is not `report`, for example `summarize` at the line 20.
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b' }),
      { ...buildTestMap(), commit: FIRST },
      new Set(['src/report.ts']),
      new Set(),
      () => codeOf(['src/report.ts:20:summarize']),
    );
    expect(readChanges(map)).toEqual({});
  });

  it('counts each function of a file when only its top-level code changed: a constant or a type', () => {
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b' }),
      { ...buildTestMap(), commit: FIRST },
      new Set(['src/report.ts']),
      new Set(),
      () => codeOf([], ['src/report.ts'], ['src/report.ts']),
    );
    expect(readFunctions(map)).toEqual({ report: ['report'] });
  });

  it('finds the changes again from the commit of the last view: a mark without a changed function goes away', () => {
    const earlierMap = {
      ...buildTestMap({
        changes: { login: 'changed', report: 'changed' },
        changedModules: { login: ['src/user.ts'], report: ['src/report.ts'] },
      }),
      commit: SECOND,
    };
    earlierMap.features = earlierMap.features.map((feature) => ({ ...feature, changedSince: FIRST }));
    const sinceCommits: string[] = [];
    const map = markChangedFeatures(buildTestMap({ idPrefix: 'b' }), earlierMap, new Set(), new Set(), (since) => {
      sinceCommits.push(since);
      return codeOf(['src/user.ts:1:login']);
    });
    expect(readFunctions(map)).toEqual({ login: ['login'] });
    expect(map.features[0]?.changedSince).toBe(FIRST);
    expect(new Set(sinceCommits)).toEqual(new Set([FIRST]));
  });

  it('keeps the rule by file for a mark without the commit of the last view, and when git does not know the commit', () => {
    const earlierMap = {
      ...buildTestMap({ changes: { report: 'changed' }, changedModules: { report: ['src/report.ts'] } }),
      commit: SECOND,
    };
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b' }),
      earlierMap,
      new Set(['src/db.ts']),
      new Set(),
      () => undefined,
    );
    expect(readChanges(map)).toEqual({ login: 'changed', report: 'changed' });
    expect(map.features.some((feature) => 'changedFunctions' in feature)).toBe(false);
  });

  it('keeps the rule by file for a map without the last lines of its functions: a language without them (qa of S53)', () => {
    const readChangedCode = vi.fn(() => codeOf(['src/report.ts:1:report']));
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b', hasNoEndLines: true }),
      { ...buildTestMap(), commit: FIRST },
      new Set(['src/db.ts']),
      new Set(),
      readChangedCode,
    );
    expect(readChanges(map)).toEqual({ login: 'changed' });
    expect(readChangedCode).not.toHaveBeenCalled();
  });

  it('keeps a new feature new, with its changed functions', () => {
    const map = markChangedFeatures(
      buildTestMap({ idPrefix: 'b', hasAudit: true }),
      { ...buildTestMap(), commit: FIRST },
      new Set(['src/audit.ts']),
      new Set(['src/audit.ts']),
      () => ({ ...codeOf(['src/audit.ts:1:audit']), addedFiles: new Set(['src/audit.ts']) }),
    );
    expect(readChanges(map)).toEqual({ audit: 'new' });
    expect(map.features[2]).toMatchObject({ changedModules: ['src/audit.ts'], newModules: ['src/audit.ts'] });
  });
});
