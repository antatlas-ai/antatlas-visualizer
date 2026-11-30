import { describe, expect, it } from 'vitest';
import type { CodeMap, Feature, FeatureChange, TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import { CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import { markChangedFeatures } from '../src/update-code-map/mark-changed-features.ts';

// The features below the entry: `login` (src/user.ts, it uses src/db.ts), `report` (src/report.ts)
// and, when `hasAudit`, `audit` (src/audit.ts). A build gives new ids to the nodes: `idPrefix`
// makes the ids of another build.
function buildTestMap(
  options: { idPrefix?: string; hasAudit?: boolean; changes?: Record<string, FeatureChange> } = {},
): CodeMap {
  const id = (name: string) => `${options.idPrefix ?? 'a'}-${name}`;
  const leaf = (name: string, file: string, children: TreeNode[] = []): TreeNode => ({
    id: id(name),
    name,
    kind: 'function',
    file,
    line: 1,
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
    return { id: node.id, name: node.name, source: 'file', nodes: [node.id], modules, ...(change && { change }) };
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

  it('gives a map that agrees with the schema', () => {
    const map = markChangedFeatures(buildTestMap({ idPrefix: 'b', hasAudit: true }), buildTestMap(), new Set());
    expect(CodeMapSchema.parse(map)).toEqual(map);
  });
});
