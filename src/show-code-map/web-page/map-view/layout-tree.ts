import type { Edge, Node } from '@xyflow/react';
import ElkModule from 'elkjs/lib/elk.bundled.js';
import type { ELK } from 'elkjs/lib/elk-api.js';
import type { Feature, FeatureChange } from '../../../code-map-contract/code-map-schema.ts';
import { type FeatureTests, formatTestCount } from './add-feature-tests.ts';
import { type PageNode, UNREACHED_ID } from './add-unreached-branch.ts';
import type { ChangedBranches } from './find-changed-branches.ts';
import type { FeatureEdits } from './find-edited-features.ts';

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

/** The code that the user did not review (`findChangedBranches`): new code is green, changed code is blue. */
export type ChangedCode = Pick<ChangedBranches, 'newNodes' | 'changedNodes'>;

/** The state of the code of a node that the user did not review. A node in the two sets is changed (S25). */
type CodeChange = 'new' | 'changed';

/** The data of a node of the page. */
export interface MapNodeData extends Record<string, unknown> {
  label: string;
  /** The classes of the node without the highlight of a feature. */
  baseClassName: string;
  /** The node has children: a click collapses or expands it. */
  isBranch: boolean;
  /** The node of a feature with uncommitted changes, or «Not reached» with them: the mark `✎ edited` (S23b, S39a). */
  isEdited: boolean;
}

/** The nodes and the links that React Flow draws, and the size of the tree. */
export interface TreeLayout {
  nodes: Node<MapNodeData>[];
  edges: Edge[];
  width: number;
  height: number;
}

/** A parent → child link. A link from or to a group is not a call (S40c). */
export interface TreeLink {
  source: string;
  target: string;
  isCall: boolean;
}

/** The tree as a flat list of nodes and parent → child links. */
export function flattenTree(root: PageNode): { nodes: PageNode[]; links: TreeLink[] } {
  const nodes: PageNode[] = [];
  const links: TreeLink[] = [];
  const visit = (node: PageNode): void => {
    nodes.push(node);
    for (const child of node.children) {
      const isCall = node.kind !== 'group' && child.kind !== 'group';
      links.push({ source: node.id, target: child.id, isCall });
      visit(child);
    }
  };
  visit(root);
  return { nodes, links };
}

/**
 * ELK computes the positions of a top-down tree: the entry point is at the top. React Flow draws it.
 * `features` give the label `◆` to their nodes. `hiddenCounts` gives the number of the nodes below
 * each collapsed node (see `buildVisibleTree`). `changedCode` gives the color and the word of the
 * nodes of new and changed code: the color is never the only sign (S29a). `testNames` gives the names
 * of the test files that call a function to its box (S43a).
 */
export async function layoutTree(
  root: PageNode,
  features: readonly (Feature & FeatureEdits & FeatureTests)[],
  hiddenCounts: ReadonlyMap<string, number> = new Map(),
  changedCode?: ChangedCode,
  testNames: ReadonlyMap<string, readonly string[]> = new Map(),
): Promise<TreeLayout> {
  const { nodes, links } = flattenTree(root);
  // Only the node of a feature shows the feature. A part is a normal node below it (`nestFeatureParts`).
  const featureByNodeId = new Map(features.map((feature) => [feature.id, feature]));
  const findCodeChange = (id: string): CodeChange | undefined => {
    if (changedCode?.changedNodes.has(id)) return 'changed';
    return changedCode?.newNodes.has(id) ? 'new' : undefined;
  };
  const labelById = new Map(
    nodes.map((node) => [
      node.id,
      formatNodeLabel(node, {
        feature: featureByNodeId.get(node.id),
        hiddenCount: hiddenCounts.get(node.id),
        codeChange: findCodeChange(node.id),
        testNames: testNames.get(node.id) ?? [],
      }),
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
      const isFeatureTop = featureByNodeId.has(node.id);
      const feature = featureByNodeId.get(node.id);
      const nodeState = {
        isFeatureTop,
        isStale: feature?.isStale === true,
        change: feature?.change,
        codeChange: findCodeChange(node.id),
        isEdited: feature?.editedFiles !== undefined || node.isEdited === true,
        isBranch,
        isCollapsed,
      };
      const baseClassName = buildNodeClassName(node, nodeState);
      const label = labelById.get(node.id) ?? node.name;
      return {
        id: node.id,
        position: positionById.get(node.id) ?? { x: 0, y: 0 },
        data: { label, baseClassName, isBranch, isEdited: nodeState.isEdited },
        className: baseClassName,
        style: { width: NODE_WIDTH },
        // A screen reader reads the lines of the box, and tells if a branch is expanded.
        ariaLabel: formatNodeAriaLabel(label, isBranch),
        ...(isBranch ? { domAttributes: { 'aria-expanded': !isCollapsed } } : {}),
      };
    }),
    // The id of a link does not change when the user collapses or expands other branches.
    edges: links.map((link) => ({
      id: formatEdgeId(link),
      source: link.source,
      target: link.target,
      ...(link.isCall ? {} : { className: 'tree-edge--group' }),
    })),
    // The size of the tree: from the origin to the right edge and to the bottom edge of the nodes.
    width: Math.max(0, ...(elkGraph.children ?? []).map((child) => (child.x ?? 0) + child.width)),
    height: Math.max(0, ...(elkGraph.children ?? []).map((child) => (child.y ?? 0) + child.height)),
  };
}

/**
 * The layout without the marks of the uncommitted changes. When the user turns off «Live changes»,
 * the boxes lose the mark at once: ELK computes the next layout later (qa of S30). The same layout
 * when no node has the mark.
 */
export function hideEditedMarks<Layout extends TreeLayout>(layout: Layout): Layout {
  if (!layout.nodes.some((node) => node.data.isEdited)) return layout;
  return {
    ...layout,
    nodes: layout.nodes.map((node) => {
      if (!node.data.isEdited) return node;
      // The mark is the end of the first line: the line of the feature, or of «Not reached».
      const [featureLine = '', ...otherLines] = node.data.label.split('\n');
      const label = [featureLine.slice(0, -EDITED_MARK.length), ...otherLines].join('\n');
      const baseClassName = node.data.baseClassName
        .split(' ')
        .filter((name) => name !== EDITED_CLASS)
        .join(' ');
      return {
        ...node,
        data: { ...node.data, label, baseClassName, isEdited: false },
        className: baseClassName,
        ariaLabel: formatNodeAriaLabel(label, node.data.isBranch),
      };
    }),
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

/**
 * The nodes of a fit request that the view can show together at a readable zoom: all of them, or only the
 * first one (S43b). A test can call functions in far parts of the tree.
 */
export function findReadableNodes(
  nodes: readonly Node<MapNodeData>[],
  ids: readonly string[],
  view: { width: number; height: number },
): string[] {
  const fitNodes = nodes.filter(({ id }) => ids.includes(id));
  if (fitNodes.length === 0) return [...ids];
  const left = Math.min(...fitNodes.map(({ position }) => position.x));
  const top = Math.min(...fitNodes.map(({ position }) => position.y));
  const width = Math.max(...fitNodes.map(({ position }) => position.x)) + NODE_WIDTH - left;
  const height = Math.max(...fitNodes.map(({ position, data }) => position.y + computeNodeHeight(data.label))) - top;
  return computeFitZoom({ width, height }, view) >= MIN_READABLE_ZOOM ? [...ids] : ids.slice(0, 1);
}

function formatEdgeId(link: Pick<TreeLink, 'source' | 'target'>): string {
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

/** The mark of a feature with uncommitted changes: the last mark of the line of the feature (S23b). */
const EDITED_MARK = ' ✎ edited';
const EDITED_CLASS = 'tree-node--edited';

/** What the box of a node tells about it. */
interface NodeNotes {
  feature: (Feature & FeatureEdits & FeatureTests) | undefined;
  hiddenCount: number | undefined;
  codeChange: CodeChange | undefined;
  /** The names of the test files that call the function of the node. */
  testNames: readonly string[];
}

/** The most test files that the box of a function names; the panel of its feature has all of them. */
const MAX_TEST_LINES = 3;

interface NodeState {
  isFeatureTop: boolean;
  /** The node of a feature whose description is older than its code. */
  isStale: boolean;
  /** The node of a feature that is new or changed, and that the user did not review. */
  change: FeatureChange | undefined;
  /** The node of new or changed code that the user did not review. */
  codeChange: CodeChange | undefined;
  /** The node of a feature whose modules have uncommitted changes. */
  isEdited: boolean;
  isBranch: boolean;
  isCollapsed: boolean;
}

function buildNodeClassName(
  node: PageNode,
  { isFeatureTop, isStale, change, codeChange, isEdited, isBranch, isCollapsed }: NodeState,
): string {
  const classes = ['tree-node', node.mark ? `tree-node--${node.mark}` : `tree-node--${node.kind}`];
  if (isFeatureTop) classes.push('tree-node--feature');
  if (isStale) classes.push('tree-node--stale');
  if (change) classes.push(`tree-node--${change}`);
  if (codeChange) classes.push(`tree-node--${codeChange}-code`);
  if (isEdited) classes.push(EDITED_CLASS);
  if (isBranch) classes.push('tree-node--branch');
  if (isCollapsed) classes.push('tree-node--collapsed');
  return classes.join(' ');
}

// A marked node is not expanded here: `repeat` — another branch expands it; `recursion` — a node above it does.
// A file node shows its path one time: the name of a file node is its path. The node `repo` shows
// only the name of the repo. A group shows its path, or the number of the functions that no code reaches:
// this one shows no other number when it is collapsed (S40c), and `✎ edited` for a file in no feature (S39a).
// The node of a feature shows the name of the feature on the first line, with `⚠` when its
// description is older than its code, with `● new` or `● changed` until the user reviews it, and
// with `✎ edited` while its modules have uncommitted changes.
// The next line tells the number of its tests, with the tests of the features below it in a collapsed node.
// A node of new or changed code that the user did not review tells it after the mark: `· new code`.
// The node of a function that tests call has the names of the test files (S43a).
// A collapsed node shows the number of the nodes below it on the last line.
function formatNodeLabel(node: PageNode, { feature, hiddenCount, codeChange, testNames }: NodeNotes): string {
  const marks = `${feature?.isStale ? ' ⚠' : ''}${feature?.change ? ` ● ${feature.change}` : ''}${feature?.editedFiles ? EDITED_MARK : ''}`;
  const featureLine = feature ? `◆ ${feature.name}${marks}\n` : '';
  const testCount = feature && formatTestCount(feature, hiddenCount !== undefined);
  const testCountLine = testCount === undefined ? '' : `🧪 ${testCount}\n`;
  const hasLocation = node.kind === 'function' || node.kind === 'method';
  const locationLine = hasLocation ? `\n${node.file}:${node.line}` : '';
  const notes = [node.mark, codeChange && `${codeChange} code`].filter((note) => note !== undefined);
  const noteText = notes.map((note) => ` · ${note}`).join('');
  const hiddenText = node.id === UNREACHED_ID ? '▸' : `▸ +${hiddenCount}`;
  const hiddenLine = hiddenCount === undefined ? '' : `\n${hiddenText}`;
  const nodeMark = node.isEdited ? EDITED_MARK : '';
  return `${featureLine}${testCountLine}${node.name}${nodeMark}${locationLine}${noteText}${formatTestLines(testNames)}${hiddenLine}`;
}

/** The test files of a function, one on each line. The box of a function with many tests stays small. */
function formatTestLines(testNames: readonly string[]): string {
  const lines = testNames.slice(0, MAX_TEST_LINES).map((name) => `\n🧪 ${name}`);
  const otherCount = testNames.length - lines.length;
  return `${lines.join('')}${otherCount > 0 ? `\nand ${otherCount} more` : ''}`;
}

/** The text of a box for a screen reader: its lines, and what Enter does on a branch. */
function formatNodeAriaLabel(label: string, isBranch: boolean): string {
  const lines = label.split('\n').join(', ');
  return isBranch ? `${lines}. Enter opens or closes the steps below.` : lines;
}
