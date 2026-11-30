import {
  Background,
  Controls,
  type Edge,
  type Node,
  ReactFlow,
  useNodesInitialized,
  useReactFlow,
  useViewportStore,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { type KeyboardEvent, useEffect, useRef } from 'react';
import type { FeatureBranch } from '../../../code-map-contract/find-feature-branch.ts';
import type { ChangedBranches } from './find-changed-branches.ts';
import { type MapNodeData, MIN_READABLE_ZOOM } from './layout-tree.ts';

/** A request to move the view to nodes after the next layout. Each request has a new `key`. */
export interface FitRequest {
  key: number;
  /** The nodes to show. Without them, the view shows all of the tree. */
  nodes?: string[] | undefined;
}

interface Props {
  nodes: Node<MapNodeData>[];
  edges: Edge[];
  /** The node that stays at the same place on the screen when the layout changes: the clicked node. */
  anchor?: string | undefined;
  /** Move the view to these nodes after this layout. */
  fit?: FitRequest | undefined;
  /** The branch of the selected feature (see `findFeatureBranch`): the page highlights it. */
  featureBranch?: FeatureBranch | undefined;
  /** The code that the user did not review (`findChangedBranches`): new code is green, changed code is blue. */
  changedCode?: Pick<ChangedBranches, 'newNodes' | 'changedNodes'> | undefined;
  /** A click on a node with children, or Enter or Space on it: collapse it or expand it. */
  onNodeToggle: (nodeId: string) => void;
}

// The first node is the root of the tree (see `flattenTree`).
export function MapView({ nodes, edges, anchor, fit, featureBranch, changedCode, onNodeToggle }: Props) {
  // React Flow lets the user move to a node with Tab. Enter or Space on a branch collapses or expands it.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const nodeElement = (event.target as HTMLElement).closest('.react-flow__node');
    const id = nodeElement?.getAttribute('data-id');
    if (!id || !nodeElement?.classList.contains('tree-node--branch')) return;
    event.preventDefault();
    onNodeToggle(id);
  };
  return (
    // A real repo gives a wide tree (cc_api: 198 nodes). A low `minZoom` lets the user see all of it.
    <ReactFlow
      defaultNodes={nodes}
      defaultEdges={edges}
      nodesConnectable={false}
      minZoom={0.05}
      onNodeClick={(_event, node: Node<MapNodeData>) => {
        if (node.data.isBranch) onNodeToggle(node.id);
      }}
      onKeyDown={onKeyDown}
    >
      <Background />
      <Controls showInteractive={false} />
      <InitialView rootId={nodes[0]?.id} />
      <TreeViewSync
        nodes={nodes}
        edges={edges}
        anchor={anchor}
        fit={fit}
        featureBranch={featureBranch}
        changedCode={changedCode}
      />
    </ReactFlow>
  );
}

// Shows all of the tree when its text stays readable. Else shows the tree at the smallest readable
// zoom: the root at the top, and the middle of the tree in the middle of the view when the root
// stays in the view. The user starts at the entry point and sees as much of the tree as possible.
function InitialView({ rootId }: { rootId: string | undefined }) {
  const isInitialized = useNodesInitialized();
  const flow = useReactFlow();
  const width = useViewportStore((store) => store.width);
  const isDone = useRef(false);
  useEffect(() => {
    if (!isInitialized || isDone.current) return;
    isDone.current = true;
    void flow.fitView().then(() => {
      const root = rootId ? flow.getNode(rootId) : undefined;
      if (!root || flow.getZoom() >= MIN_READABLE_ZOOM) return;
      const zoom = MIN_READABLE_ZOOM;
      const rootWidth = root.measured?.width ?? 0;
      const rootCenter = root.position.x + rootWidth / 2;
      const bounds = flow.getNodesBounds(flow.getNodes());
      const maxCenterOffset = width / 2 / zoom - rootWidth;
      const center = Math.min(
        Math.max(bounds.x + bounds.width / 2, rootCenter - maxCenterOffset),
        rootCenter + maxCenterOffset,
      );
      void flow.setViewport({ x: width / 2 - center * zoom, y: 24 - root.position.y * zoom, zoom });
    });
  }, [isInitialized, flow, rootId, width]);
  return null;
}

// Gives a new layout to React Flow:
// - the anchor node stays at the same place on the screen;
// - the nodes and the links of the selected feature are highlighted, the others are dimmed;
// - the nodes of new code are green, and the nodes of changed code are blue;
// - a new fit request moves the view to its nodes: for example, to a selected feature and the nodes
//   below it. The tree is too wide to show the entry point and a deep feature together at a
//   readable zoom.
function TreeViewSync({ nodes, edges, anchor, fit, featureBranch, changedCode }: Omit<Props, 'onNodeToggle'>) {
  const flow = useReactFlow<Node<MapNodeData>>();
  const lastFitKey = useRef<number | undefined>(undefined);
  useEffect(() => {
    const anchorBefore = anchor ? flow.getNode(anchor)?.position : undefined;
    const anchorAfter = anchor ? nodes.find((node) => node.id === anchor)?.position : undefined;
    if (anchorBefore && anchorAfter) {
      const viewport = flow.getViewport();
      void flow.setViewport({
        x: viewport.x + (anchorBefore.x - anchorAfter.x) * viewport.zoom,
        y: viewport.y + (anchorBefore.y - anchorAfter.y) * viewport.zoom,
        zoom: viewport.zoom,
      });
    }

    const formatHighlightClass = (id: string): string => {
      if (!featureBranch) return '';
      if (featureBranch.highlighted.has(id)) return ' tree-node--lit';
      return featureBranch.sharedNodes.has(id) ? ' tree-node--shared' : ' tree-node--dim';
    };
    const formatChangeClass = (id: string): string => {
      if (changedCode?.changedNodes.has(id)) return ' tree-node--changed-code';
      return changedCode?.newNodes.has(id) ? ' tree-node--new-code' : '';
    };
    // Keep the measured size of a node: React Flow does not show a node until it knows its size.
    const measuredSizeById = new Map(flow.getNodes().map((node) => [node.id, node.measured]));
    flow.setNodes(
      nodes.map((node) => ({
        ...node,
        measured: measuredSizeById.get(node.id),
        className: `${node.data.baseClassName}${formatChangeClass(node.id)}${formatHighlightClass(node.id)}`,
      })),
    );
    flow.setEdges(
      edges.map((edge) => {
        const isHighlighted = featureBranch?.highlighted.has(edge.source) && featureBranch.highlighted.has(edge.target);
        const className = !featureBranch ? undefined : isHighlighted ? 'tree-edge--lit' : 'tree-edge--dim';
        return { ...edge, className, zIndex: isHighlighted ? 1 : 0 };
      }),
    );

    if (fit && fit.key !== lastFitKey.current) {
      lastFitKey.current = fit.key;
      void flow.fitView({ nodes: fit.nodes?.map((id) => ({ id })), duration: 400, maxZoom: 1 });
    }
  }, [nodes, edges, anchor, fit, featureBranch, changedCode, flow]);
  return null;
}
