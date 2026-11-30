import { describe, expect, it } from 'vitest';
import { layoutTree } from '../src/show-code-map/web-page/map-view/layout-tree.ts';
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

  it('keeps more space below a node whose long name takes two lines', async () => {
    // `◆ Suggest characters from saved interests` has 41 characters: it does not fit on one line.
    expect(await measureSpaceBelow('Suggest characters from saved interests')).toBeGreaterThan(
      await measureSpaceBelow('User'),
    );
  });
});
