import type { Edge, Node } from '@xyflow/react';
import ElkModule from 'elkjs/lib/elk.bundled.js';
import type { ELK } from 'elkjs/lib/elk-api.js';
import type { TreeNode, TreeNodeFeature } from '../../map/code-map.ts';

/** Below this zoom, the text on a node is too small to read. */
export const MIN_READABLE_ZOOM = 0.5;

const NODE_WIDTH = 220;
/** The height of a node with 2 lines of text, and the height of one more line. */
const NODE_HEIGHT = 52;
const LINE_HEIGHT = 18;
// The default import is the ELK class in the bundle of the page. In Node (the tests), it is the
// CommonJS module object. The module object of `elk.bundled.js` keeps the class in `default` too.
const ElkClass = ((ElkModule as unknown as { default?: unknown }).default ?? ElkModule) as new () => ELK;
const elk = new ElkClass();

/** The data of a node of the page. */
export interface MapNodeData extends Record<string, unknown> {
  label: string;
  /** The classes of the node without the highlight of a feature. */
  baseClassName: string;
  /** The node has children: a click collapses or expands it. */
  isBranch: boolean;
}

/** The nodes and the links that React Flow draws, and the size of the tree. */
export interface TreeLayout {
  nodes: Node<MapNodeData>[];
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
 * `hiddenCounts` gives the number of the nodes below each collapsed node (see `buildVisibleTree`).
 */
export async function layoutTree(
  root: TreeNode,
  hiddenCounts: ReadonlyMap<string, number> = new Map(),
): Promise<TreeLayout> {
  const { nodes, links } = flattenTree(root);
  const featureByPartId = findFeatureOfEachPart(nodes);
  const labelById = new Map(
    nodes.map((node) => [
      node.id,
      formatNodeLabel(node, node.feature ?? featureByPartId.get(node.id), hiddenCounts.get(node.id)),
    ]),
  );
  const elkGraph = await elk.layout({
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'mrtree',
      'elk.direction': 'DOWN',
      'elk.spacing.nodeNode': '24',
    },
    children: nodes.map((node) => ({
      id: node.id,
      width: NODE_WIDTH,
      height: computeNodeHeight(labelById.get(node.id) ?? ''),
    })),
    edges: links.map((link) => ({ id: formatEdgeId(link), sources: [link.source], targets: [link.target] })),
  });
  const positionById = new Map(
    (elkGraph.children ?? []).map((child) => [child.id, { x: child.x ?? 0, y: child.y ?? 0 }]),
  );
  return {
    nodes: nodes.map((node) => {
      const isCollapsed = hiddenCounts.has(node.id);
      const isBranch = isCollapsed || node.children.length > 0;
      const isFeatureTop = node.feature !== undefined || featureByPartId.has(node.id);
      const baseClassName = buildNodeClassName(node, isFeatureTop, isBranch, isCollapsed);
      return {
        id: node.id,
        position: positionById.get(node.id) ?? { x: 0, y: 0 },
        data: { label: labelById.get(node.id) ?? node.name, baseClassName, isBranch },
        className: baseClassName,
        style: { width: NODE_WIDTH },
        // A screen reader tells if a branch is expanded.
        ...(isBranch ? { domAttributes: { 'aria-expanded': !isCollapsed } } : {}),
      };
    }),
    // The id of a link does not change when the user collapses or expands other branches.
    edges: links.map((link) => ({ id: formatEdgeId(link), source: link.source, target: link.target })),
    // The size of the tree: from the origin to the right edge and to the bottom edge of the nodes.
    width: Math.max(0, ...(elkGraph.children ?? []).map((child) => (child.x ?? 0) + child.width)),
    height: Math.max(0, ...(elkGraph.children ?? []).map((child) => (child.y ?? 0) + child.height)),
  };
}

/** The space that React Flow keeps on each side of the tree when it fits the view: 5 % (its default). */
const FIT_PADDING = 0.05;

/** The zoom at which all of the layout fits into the view, as React Flow fits it. */
export function computeFitZoom(
  layout: Pick<TreeLayout, 'width' | 'height'>,
  view: { width: number; height: number },
): number {
  if (layout.width === 0 || layout.height === 0) return 1;
  const usedShare = 1 - 2 * FIT_PADDING;
  return Math.min((view.width * usedShare) / layout.width, (view.height * usedShare) / layout.height);
}

function formatEdgeId(link: { source: string; target: string }): string {
  return `${link.source}-${link.target}`;
}

// The text of a node is 198 px wide, a character is about 6 px. A line breaks at a word, thus the
// limit is less than 33 characters. A long line takes more than one line of the node: without them,
// ELK puts a node into the bottom of the node above it.
const LINE_CHARACTERS = 28;

function computeNodeHeight(label: string): number {
  const lines = label.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / LINE_CHARACTERS)), 0);
  return Math.max(NODE_HEIGHT, NODE_HEIGHT + (lines - 2) * LINE_HEIGHT);
}

/** The feature of each part: the part shows the name of its feature, as the feature node does. */
function findFeatureOfEachPart(nodes: readonly TreeNode[]): Map<string, TreeNodeFeature> {
  const featureByPartId = new Map<string, TreeNodeFeature>();
  for (const { feature } of nodes) {
    for (const partId of feature?.parts ?? []) if (feature) featureByPartId.set(partId, feature);
  }
  return featureByPartId;
}

function buildNodeClassName(node: TreeNode, isFeatureTop: boolean, isBranch: boolean, isCollapsed: boolean): string {
  const classes = ['tree-node', node.mark ? `tree-node--${node.mark}` : `tree-node--${node.kind}`];
  if (isFeatureTop) classes.push('tree-node--feature');
  if (isBranch) classes.push('tree-node--branch');
  if (isCollapsed) classes.push('tree-node--collapsed');
  return classes.join(' ');
}

// A marked node is not expanded here: `repeat` — another branch expands it; `recursion` — a node above it does.
// A file node shows its path one time: the name of a file node is its path.
// The top node of a feature and each of its parts show the name of the feature on the first line.
// A collapsed node shows the number of the nodes below it on the last line.
function formatNodeLabel(
  node: TreeNode,
  feature: TreeNodeFeature | undefined,
  hiddenCount: number | undefined,
): string {
  const featureLine = feature ? `◆ ${feature.name}\n` : '';
  const locationLine = node.kind === 'file' ? '' : `\n${node.file}:${node.line}`;
  const markNote = node.mark ? ` · ${node.mark}` : '';
  const hiddenLine = hiddenCount === undefined ? '' : `\n▸ +${hiddenCount}`;
  return `${featureLine}${node.name}${locationLine}${markNote}${hiddenLine}`;
}
