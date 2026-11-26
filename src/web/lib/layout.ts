import type { Edge, Node } from '@xyflow/react';
import ElkModule from 'elkjs/lib/elk.bundled.js';
import type { ELK } from 'elkjs/lib/elk-api.js';
import type { TreeNode } from '../../shared/map.ts';

/** Below this zoom, the text on a node is too small to read. */
export const READABLE_ZOOM = 0.5;

const NODE_WIDTH = 220;
/** The height of a node with 2 lines of text, and the height of one more line. */
const NODE_HEIGHT = 52;
const LINE_HEIGHT = 18;
// The default import is the ELK class in the bundle of the page. In Node (the tests), it is the
// CommonJS module object. The module object of `elk.bundled.js` keeps the class in `default` too.
const ElkClass = ((ElkModule as unknown as { default?: unknown }).default ?? ElkModule) as new () => ELK;
const elk = new ElkClass();

/** The data of a node of the page. */
export interface NodeData extends Record<string, unknown> {
  label: string;
  /** The classes of the node without the highlight of a feature. */
  baseClass: string;
  /** The node has children: a click collapses or expands it. */
  branch: boolean;
}

/** The nodes and the links that React Flow draws, and the size of the tree. */
export interface TreeLayout {
  nodes: Node<NodeData>[];
  edges: Edge[];
  width: number;
  height: number;
}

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

/**
 * ELK computes the positions of a top-down tree: the entry point is at the top. React Flow draws it.
 * `hidden` gives the number of the nodes below each collapsed node (see `visibleTree`).
 */
export async function layoutTree(root: TreeNode, hidden: ReadonlyMap<string, number> = new Map()): Promise<TreeLayout> {
  const { nodes, links } = flattenTree(root);
  const labels = new Map(nodes.map((node) => [node.id, labelOf(node, hidden.get(node.id))]));
  const graph = await elk.layout({
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'mrtree',
      'elk.direction': 'DOWN',
      'elk.spacing.nodeNode': '24',
    },
    children: nodes.map((node) => ({ id: node.id, width: NODE_WIDTH, height: heightOf(labels.get(node.id) ?? '') })),
    edges: links.map((link) => ({ id: edgeId(link), sources: [link.source], targets: [link.target] })),
  });
  const positions = new Map((graph.children ?? []).map((child) => [child.id, { x: child.x ?? 0, y: child.y ?? 0 }]));
  return {
    nodes: nodes.map((node) => {
      const collapsed = hidden.has(node.id);
      const branch = collapsed || node.children.length > 0;
      const baseClass = classOf(node, branch, collapsed);
      return {
        id: node.id,
        position: positions.get(node.id) ?? { x: 0, y: 0 },
        data: { label: labels.get(node.id) ?? node.name, baseClass, branch },
        className: baseClass,
        style: { width: NODE_WIDTH },
        // A screen reader tells if a branch is expanded.
        ...(branch ? { domAttributes: { 'aria-expanded': !collapsed } } : {}),
      };
    }),
    // The id of a link does not change when the user collapses or expands other branches.
    edges: links.map((link) => ({ id: edgeId(link), source: link.source, target: link.target })),
    // The size of the tree: from the origin to the right edge and to the bottom edge of the nodes.
    width: Math.max(0, ...(graph.children ?? []).map((child) => (child.x ?? 0) + child.width)),
    height: Math.max(0, ...(graph.children ?? []).map((child) => (child.y ?? 0) + child.height)),
  };
}

/** The space that React Flow keeps on each side of the tree when it fits the view: 5 % (its default). */
const FIT_PADDING = 0.05;

/** The zoom at which all of the layout fits into the view, as React Flow fits it. */
export function fitZoom(layout: Pick<TreeLayout, 'width' | 'height'>, view: { width: number; height: number }): number {
  if (layout.width === 0 || layout.height === 0) return 1;
  const space = 1 - 2 * FIT_PADDING;
  return Math.min((view.width * space) / layout.width, (view.height * space) / layout.height);
}

function edgeId(link: { source: string; target: string }): string {
  return `${link.source}-${link.target}`;
}

// The text of a node is 198 px wide, a character is about 6 px. A line breaks at a word, thus the
// limit is less than 33 characters. A long line takes more than one line of the node: without them,
// ELK puts a node into the bottom of the node above it.
const LINE_CHARS = 28;

function heightOf(label: string): number {
  const lines = label.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / LINE_CHARS)), 0);
  return Math.max(NODE_HEIGHT, NODE_HEIGHT + (lines - 2) * LINE_HEIGHT);
}

function classOf(node: TreeNode, branch: boolean, collapsed: boolean): string {
  const classes = ['tree-node', node.mark ? `tree-node--${node.mark}` : `tree-node--${node.kind}`];
  if (node.feature) classes.push('tree-node--feature');
  if (branch) classes.push('tree-node--branch');
  if (collapsed) classes.push('tree-node--collapsed');
  return classes.join(' ');
}

// A marked node is not expanded here: `repeat` — another branch expands it; `recursion` — a node above it does.
// A file node shows its path one time: the name of a file node is its path.
// The top node of a feature shows the name of the feature on the first line.
// A collapsed node shows the number of the nodes below it on the last line.
function labelOf(node: TreeNode, hidden: number | undefined): string {
  const feature = node.feature ? `◆ ${node.feature.name}\n` : '';
  const where = node.kind === 'file' ? '' : `\n${node.file}:${node.line}`;
  const below = hidden === undefined ? '' : `\n▸ +${hidden}`;
  return `${feature}${node.name}${where}${node.mark ? ` · ${node.mark}` : ''}${below}`;
}
