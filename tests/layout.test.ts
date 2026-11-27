import { describe, expect, it } from 'vitest';
import type { TreeNode } from '../src/map/code-map.ts';
import { layoutTree } from '../src/web/map-view/layout.ts';

const node = (id: string, extra: Partial<TreeNode> = {}): TreeNode => ({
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
  const { nodes } = await layoutTree(root);
  const y = (id: string) => nodes.find((item) => item.id === id)?.position.y ?? 0;
  return y('n2') - y('n1');
}

describe('the layout of the page', () => {
  it('keeps more space below a node whose long name takes two lines', async () => {
    // `◆ Suggest characters from saved interests` has 41 characters: it does not fit on one line.
    expect(await measureSpaceBelow('Suggest characters from saved interests')).toBeGreaterThan(
      await measureSpaceBelow('User'),
    );
  });
});
