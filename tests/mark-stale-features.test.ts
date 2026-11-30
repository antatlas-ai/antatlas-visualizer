import { describe, expect, it } from 'vitest';
import type { CodeMap, TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import { CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import { findFeatureAnchors, markStaleFeatures } from '../src/code-map-contract/mark-stale-features.ts';

// Two features below the entry: `login` (src/user.ts, it uses src/db.ts) and `report` (src/report.ts).
// A build gives new ids to the nodes: `idPrefix` makes the ids of another build.
function buildTestMap(
  descriptions: { login?: string; report?: string },
  options: { idPrefix?: string; isLoginStale?: boolean } = {},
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
  const root: TreeNode = {
    id: id('root'),
    name: 'src/index.ts',
    kind: 'file',
    file: 'src/index.ts',
    line: 1,
    children: [login, report],
  };
  const feature = (node: TreeNode, modules: string[], description: string | undefined) => ({
    id: node.id,
    name: node.name,
    source: 'file' as const,
    ...(description !== undefined && { description }),
    nodes: [node.id],
    modules,
  });
  const loginFeature = feature(login, ['src/db.ts', 'src/user.ts'], descriptions.login);
  return {
    repo: 'app',
    language: 'typescript',
    entry: 'src/index.ts',
    root,
    features: [
      options.isLoginStale ? { ...loginFeature, isStale: true } : loginFeature,
      feature(report, ['src/report.ts'], descriptions.report),
    ],
  };
}

const staleNames = (map: CodeMap): string[] =>
  map.features.filter((feature) => feature.isStale).map((feature) => feature.name);

const DESCRIBED = { login: 'Starts a session.', report: 'Makes a report.' };

describe('the marks of the old descriptions', () => {
  it('marks each description without an earlier map: the tool does not know the code of it', () => {
    expect(staleNames(markStaleFeatures(buildTestMap(DESCRIBED), undefined, new Set()))).toEqual(['login', 'report']);
  });

  it('marks a feature with a changed module, also a module of the shared code that it runs', () => {
    const earlierMap = buildTestMap(DESCRIBED);
    const map = buildTestMap(DESCRIBED, { idPrefix: 'b' });
    expect(staleNames(markStaleFeatures(map, earlierMap, new Set(['src/db.ts'])))).toEqual(['login']);
    expect(staleNames(markStaleFeatures(map, earlierMap, new Set(['README.md'])))).toEqual([]);
  });

  it('marks a feature that lost a changed module: the modules of the earlier map count too', () => {
    const earlierMap = buildTestMap(DESCRIBED);
    const map = buildTestMap(DESCRIBED, { idPrefix: 'b' });
    const loginWithoutDb = {
      ...map,
      features: map.features.map((feature) => ({
        ...feature,
        modules: feature.modules.filter((file) => file !== 'src/db.ts'),
      })),
    };
    expect(staleNames(markStaleFeatures(loginWithoutDb, earlierMap, new Set(['src/db.ts'])))).toEqual(['login']);
  });

  it('keeps the mark of the earlier map when the description is the same, with new ids of the nodes', () => {
    const earlierMap = buildTestMap(DESCRIBED, { isLoginStale: true });
    const map = buildTestMap(DESCRIBED, { idPrefix: 'b' });
    expect(staleNames(markStaleFeatures(map, earlierMap, new Set()))).toEqual(['login']);
  });

  it('removes the mark when the feature has a new description: someone wrote it for the code of now', () => {
    const earlierMap = buildTestMap(DESCRIBED, { isLoginStale: true });
    const map = buildTestMap({ ...DESCRIBED, login: 'Starts a session for a user.' }, { idPrefix: 'b' });
    expect(staleNames(markStaleFeatures(map, earlierMap, new Set(['src/user.ts'])))).toEqual([]);
  });

  it('marks each description with the same text when git does not know the earlier commit', () => {
    const earlierMap = buildTestMap(DESCRIBED);
    const map = buildTestMap({ ...DESCRIBED, report: 'Makes a monthly report.' }, { idPrefix: 'b' });
    expect(staleNames(markStaleFeatures(map, earlierMap, undefined))).toEqual(['login']);
  });

  it('never marks a feature without a description: it has no text to be old', () => {
    const map = buildTestMap({ report: 'Makes a report.' });
    const marked = markStaleFeatures(map, undefined, undefined);
    expect(staleNames(marked)).toEqual(['report']);
    expect(CodeMapSchema.parse(marked)).toEqual(marked);
  });

  it('removes the mark of a feature that the namer described now, also when the text is the same', () => {
    const earlierMap = buildTestMap(DESCRIBED, { isLoginStale: true });
    const map = buildTestMap(DESCRIBED, { idPrefix: 'b' });
    const loginAnchor = findFeatureAnchors(map).get('b-login') ?? '';
    expect(staleNames(markStaleFeatures(map, earlierMap, new Set(), new Set([loginAnchor])))).toEqual([]);
    // Without an earlier map, only the described features are current.
    expect(staleNames(markStaleFeatures(map, undefined, undefined, new Set([loginAnchor])))).toEqual(['report']);
  });

  it('refuses a map with a mark on a feature without a description', () => {
    const map = buildTestMap({});
    const [login] = map.features;
    const broken = { ...map, features: [{ ...login, isStale: true }] };
    expect(() => CodeMapSchema.parse(broken)).toThrow(/feature a-login: \\"isStale\\" without a description/);
  });
});

// Two features with the same name in one file: `handler` of src/routes.ts at the lines 3 and 9.
function buildSameNameMap(idPrefix: string, isFirstStale: boolean): CodeMap {
  const handler = (line: number): TreeNode => ({
    id: `${idPrefix}-handler-${line}`,
    name: 'handler',
    kind: 'function',
    file: 'src/routes.ts',
    line,
    children: [],
  });
  const [first, second] = [handler(3), handler(9)];
  const feature = (node: TreeNode, description: string) => ({
    id: node.id,
    name: `handler at ${node.line}`,
    source: 'file' as const,
    description,
    nodes: [node.id],
    modules: ['src/routes.ts'],
  });
  return {
    repo: 'app',
    language: 'typescript',
    entry: 'src/index.ts',
    root: {
      id: `${idPrefix}-root`,
      name: 'src/index.ts',
      kind: 'file',
      file: 'src/index.ts',
      line: 1,
      children: [first, second],
    },
    features: [
      { ...feature(first, 'Opens a session.'), ...(isFirstStale && { isStale: true }) },
      feature(second, 'Ends the session.'),
    ],
  };
}

describe('the anchors of the features', () => {
  it('gives the line only to a feature that has the same file and name as another node', () => {
    const anchors = findFeatureAnchors(buildSameNameMap('a', false));
    expect([...anchors.values()]).toEqual(['src/routes.ts\nhandler\n3', 'src/routes.ts\nhandler\n9']);
    expect([...findFeatureAnchors(buildTestMap(DESCRIBED)).values()]).toEqual([
      'src/user.ts\nlogin',
      'src/report.ts\nreport',
    ]);
  });

  it('keeps the mark of each of two features with the same name in one file', () => {
    const earlierMap = buildSameNameMap('a', true);
    const map = buildSameNameMap('b', false);
    expect(staleNames(markStaleFeatures(map, earlierMap, new Set()))).toEqual(['handler at 3']);
  });
});
