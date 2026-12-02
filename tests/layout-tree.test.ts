import { describe, expect, it } from 'vitest';
import { findReadableNodes, hideEditedMarks, layoutTree } from '../src/show-code-map/web-page/map-view/layout-tree.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

const node = (id: string, extra: Partial<FeatureTreeNode> = {}): FeatureTreeNode => ({
  id,
  name: id,
  kind: 'function',
  file: 'a.js',
  line: 1,
  children: [],
  ...extra,
});

/** The space from the top of a feature node to the top of its child. */
async function measureSpaceBelow(feature: string): Promise<number> {
  const root = node('n0', {
    children: [node('n1', { feature: { name: feature, source: 'file' }, children: [node('n2')] })],
  });
  const { nodes } = await layoutTree(root, collectTestFeatures(root));
  const y = (id: string) => nodes.find((item) => item.id === id)?.position.y ?? 0;
  return y('n2') - y('n1');
}

describe('the layout of the page', () => {
  it('marks the node of a feature whose description is older than its code', async () => {
    const login = node('n1', { feature: { name: 'Log in', source: 'file', description: 'Starts a session.' } });
    const root = node('n0', { children: [login, node('n2', { feature: { name: 'Report', source: 'guessed' } })] });
    const features = collectTestFeatures(root).map((feature) =>
      feature.id === 'n1' ? { ...feature, isStale: true } : feature,
    );
    const { nodes } = await layoutTree(root, features);
    const loginNode = nodes.find((item) => item.id === 'n1');
    const reportNode = nodes.find((item) => item.id === 'n2');
    expect(loginNode?.data.label).toBe('◆ Log in ⚠\nn1\na.js:1');
    expect(loginNode?.className).toContain('tree-node--stale');
    expect(reportNode?.data.label).toBe('◆ Report\nn2\na.js:1');
    expect(reportNode?.className).not.toContain('tree-node--stale');
  });

  it('marks the node of a new or changed feature that the user did not review', async () => {
    const root = node('n0', {
      children: [
        node('n1', { feature: { name: 'Log in', source: 'file' } }),
        node('n2', { feature: { name: 'Report', source: 'file' } }),
        node('n3', { feature: { name: 'Audit', source: 'file' } }),
      ],
    });
    const changes = { n1: 'new', n2: 'changed' } as const;
    const features = collectTestFeatures(root).map((feature) => {
      const change = changes[feature.id as keyof typeof changes];
      return change ? { ...feature, change } : feature;
    });
    const { nodes } = await layoutTree(root, features);
    const findNode = (id: string) => nodes.find((item) => item.id === id);
    expect(findNode('n1')?.data.label).toBe('◆ Log in ● new\nn1\na.js:1');
    expect(findNode('n1')?.className).toContain('tree-node--new');
    expect(findNode('n2')?.data.label).toBe('◆ Report ● changed\nn2\na.js:1');
    expect(findNode('n2')?.className).toContain('tree-node--changed');
    expect(findNode('n3')?.data.label).toBe('◆ Audit\nn3\na.js:1');
    expect(findNode('n3')?.className).not.toMatch(/tree-node--(new|changed)/);
  });

  it('marks the node of a feature whose modules have uncommitted changes', async () => {
    const root = node('n0', {
      children: [
        node('n1', { feature: { name: 'Log in', source: 'file' } }),
        node('n2', { feature: { name: 'Report', source: 'file' } }),
      ],
    });
    const features = collectTestFeatures(root).map((feature) =>
      feature.id === 'n1' ? { ...feature, change: 'changed' as const, editedFiles: ['a.js'] } : feature,
    );
    const { nodes } = await layoutTree(root, features);
    const findNode = (id: string) => nodes.find((item) => item.id === id);
    expect(findNode('n1')?.data.label).toBe('◆ Log in ● changed ✎ edited\nn1\na.js:1');
    expect(findNode('n1')?.className).toContain('tree-node--edited');
    expect(findNode('n2')?.data.label).toBe('◆ Report\nn2\na.js:1');
    expect(findNode('n2')?.className).not.toContain('tree-node--edited');
  });

  it('names the test files on the box of a function, and the number of the tests on the box of a feature', async () => {
    const root = node('n0', {
      children: [node('n1', { feature: { name: 'Log in', source: 'file' }, children: [node('n2'), node('n3')] })],
    });
    const testNames = new Map([
      ['n2', ['a.test.ts', 'b.test.ts', 'c.test.ts', 'd.test.ts', 'e.test.ts']],
      ['n3', ['a.test.ts']],
    ]);
    const features = collectTestFeatures(root).map((feature) => ({
      ...feature,
      tests: [{ file: 't/a.test.ts', name: 'a.test.ts', type: 'unit' as const, functions: [] }],
      testCountBelow: 4,
    }));
    const findLabels = async (hiddenCounts: ReadonlyMap<string, number>) => {
      const { nodes } = await layoutTree(root, features, hiddenCounts, undefined, testNames);
      return Object.fromEntries(nodes.map(({ id, data }) => [id, data.label]));
    };
    const labels = await findLabels(new Map());
    expect(labels.n1).toBe('◆ Log in\n🧪 1 test\nn1\na.js:1');
    expect(labels.n2).toBe('n2\na.js:1\n🧪 a.test.ts\n🧪 b.test.ts\n🧪 c.test.ts\nand 2 more');
    expect(labels.n3).toBe('n3\na.js:1\n🧪 a.test.ts');
    expect((await findLabels(new Map([['n1', 2]]))).n1).toBe('◆ Log in\n🧪 1 test · 4 below\nn1\na.js:1\n▸ +2');
  });

  it('shows all of the nodes of a test that fit at a readable zoom, else the first one', async () => {
    const root = node('n0', { children: ['n1', 'n2', 'n3', 'n4', 'n5', 'n6'].map((id) => node(id)) });
    const { nodes } = await layoutTree(root, []);
    const view = { width: 800, height: 600 };
    expect(findReadableNodes(nodes, ['n2', 'n1'], view)).toEqual(['n2', 'n1']);
    expect(findReadableNodes(nodes, ['n6', 'n1'], { width: 300, height: 600 })).toEqual(['n6']);
    expect(findReadableNodes(nodes, ['absent'], view)).toEqual(['absent']);
  });

  it('removes the marks of the uncommitted changes from a layout at once, without ELK', async () => {
    const root = node('n0', {
      children: [
        node('n1', { feature: { name: 'Log in', source: 'file' }, children: [node('n3')] }),
        node('n2', { feature: { name: 'Report', source: 'file' } }),
      ],
    });
    const features = collectTestFeatures(root).map((feature) =>
      feature.id === 'n1' ? { ...feature, change: 'new' as const, editedFiles: ['a.js'] } : feature,
    );
    const layout = { ...(await layoutTree(root, features)), anchor: 'n1' };
    const hidden = hideEditedMarks(layout);
    const findNode = (id: string) => hidden.nodes.find((item) => item.id === id);
    expect(findNode('n1')?.data.label).toBe('◆ Log in ● new\nn1\na.js:1');
    expect(findNode('n1')?.data.baseClassName).not.toContain('tree-node--edited');
    expect(findNode('n1')?.data.baseClassName).toContain('tree-node--new');
    expect(findNode('n1')?.className).toBe(findNode('n1')?.data.baseClassName);
    expect(findNode('n1')?.ariaLabel).toBe('◆ Log in ● new, n1, a.js:1. Enter opens or closes the steps below.');
    expect(findNode('n1')?.position).toEqual(layout.nodes.find((item) => item.id === 'n1')?.position);
    expect(findNode('n2')).toBe(layout.nodes.find((item) => item.id === 'n2'));
    expect(hidden.anchor).toBe('n1');
    expect(hideEditedMarks(hidden)).toBe(hidden);
  });

  it('tells the new and the changed code with a word next to its color, and a changed node is not new', async () => {
    const root = node('n0', {
      children: [node('n1', { mark: 'repeat' }), node('n2', { kind: 'file', name: 'b.js', file: 'b.js' }), node('n3')],
    });
    const changedCode = { newNodes: new Set(['n1', 'n2']), changedNodes: new Set(['n2']) };
    const { nodes } = await layoutTree(root, [], new Map(), changedCode);
    const findNode = (id: string) => nodes.find((item) => item.id === id);
    expect(findNode('n1')?.data.label).toBe('n1\na.js:1 · repeat · new code');
    expect(findNode('n1')?.className).toContain('tree-node--new-code');
    expect(findNode('n2')?.data.label).toBe('b.js · changed code');
    expect(findNode('n2')?.className).toContain('tree-node--changed-code');
    expect(findNode('n2')?.className).not.toContain('tree-node--new-code');
    expect(findNode('n3')?.data.label).toBe('n3\na.js:1');
    expect(findNode('n3')?.className).not.toMatch(/-code\b/);
  });

  it('gives each box a text for a screen reader, and tells that Enter opens a branch', async () => {
    const root = node('n0', { children: [node('n1')] });
    const { nodes } = await layoutTree(root, []);
    expect(nodes.find((item) => item.id === 'n0')?.ariaLabel).toBe(
      'n0, a.js:1. Enter opens or closes the steps below.',
    );
    expect(nodes.find((item) => item.id === 'n1')?.ariaLabel).toBe('n1, a.js:1');
  });

  it('keeps more space below a node whose long name takes two lines', async () => {
    // `◆ Suggest characters from saved interests` has 41 characters: it does not fit on one line.
    expect(await measureSpaceBelow('Suggest characters from saved interests')).toBeGreaterThan(
      await measureSpaceBelow('User'),
    );
  });
});
