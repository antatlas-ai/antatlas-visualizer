import type { Edge, Node } from '@xyflow/react';
import ELK from 'elkjs/lib/elk.bundled.js';
import type { CodeMap, TreeNode } from '../../shared/map.ts';

const NODE_WIDTH = 220;
const NODE_HEIGHT = 52;
const elk = new ELK();

/** The tree as a flat list of nodes and parent → child links. */
export function flattenTree(root: TreeNode): { nodes: TreeNode[]; links: { source: string; target: string }[] } {
  const nodes: TreeNode[] = [];
  const links: { source: string; target: string }[] = [];
  const visit = (node: TreeNode): void => {
    nodes.push(node);
    for (const child of node.children) {
      links.push({ source: node.id, target: child.id });
      visit(child);
    }
  };
  visit(root);
  return { nodes, links };
}

// ELK computes the positions of a top-down tree: the entry point is at the top. React Flow draws it.
export async function layoutMap(map: CodeMap): Promise<{ nodes: Node[]; edges: Edge[] }> {
  const { nodes, links } = flattenTree(map.root);
  const graph = await elk.layout({
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'mrtree',
      'elk.direction': 'DOWN',
      'elk.spacing.nodeNode': '24',
    },
    children: nodes.map((node) => ({ id: node.id, width: NODE_WIDTH, height: NODE_HEIGHT })),
    edges: links.map((link, index) => ({ id: `e${index}`, sources: [link.source], targets: [link.target] })),
  });
  const positions = new Map((graph.children ?? []).map((child) => [child.id, { x: child.x ?? 0, y: child.y ?? 0 }]));
  return {
    nodes: nodes.map((node) => ({
      id: node.id,
      position: positions.get(node.id) ?? { x: 0, y: 0 },
      data: { label: labelOf(node) },
      className: node.mark ? `tree-node tree-node--${node.mark}` : `tree-node tree-node--${node.kind}`,
      style: { width: NODE_WIDTH },
    })),
    edges: links.map((link, index) => ({ id: `e${index}`, source: link.source, target: link.target })),
  };
}

// A marked node is not expanded here: `repeat` — another branch expands it; `recursion` — a node above it does.
// A file node shows its path one time: the name of a file node is its path.
function labelOf(node: TreeNode): string {
  const where = node.kind === 'file' ? '' : `\n${node.file}:${node.line}`;
  return `${node.name}${where}${node.mark ? ` · ${node.mark}` : ''}`;
}
