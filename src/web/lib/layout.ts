import type { Edge, Node } from '@xyflow/react';
import ELK from 'elkjs/lib/elk.bundled.js';
import type { CodeMap } from '../../shared/map.ts';

const NODE_WIDTH = 180;
const NODE_HEIGHT = 40;
const elk = new ELK();

// ELK computes the positions of a top-down tree; React Flow draws it.
export async function layoutMap(map: CodeMap): Promise<{ nodes: Node[]; edges: Edge[] }> {
  const graph = await elk.layout({
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'DOWN',
      'elk.spacing.nodeNode': '40',
      'elk.layered.spacing.nodeNodeBetweenLayers': '60',
    },
    children: map.nodes.map((node) => ({ id: node.id, width: NODE_WIDTH, height: NODE_HEIGHT })),
    edges: map.links.map((link, index) => ({ id: `e${index}`, sources: [link.source], targets: [link.target] })),
  });
  const positions = new Map((graph.children ?? []).map((child) => [child.id, { x: child.x ?? 0, y: child.y ?? 0 }]));
  return {
    nodes: map.nodes.map((node) => ({
      id: node.id,
      position: positions.get(node.id) ?? { x: 0, y: 0 },
      data: { label: node.label },
      style: { width: NODE_WIDTH },
    })),
    edges: map.links.map((link, index) => ({ id: `e${index}`, source: link.source, target: link.target })),
  };
}
