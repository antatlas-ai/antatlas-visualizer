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
import { type NodeData, READABLE_ZOOM } from '../../lib/layout.ts';

/** A request to move the view to nodes after the next layout. Each request has a new `key`. */
export interface FitRequest {
  key: number;
  /** The nodes to show. Without them, the view shows all of the tree. */
  nodes?: string[] | undefined;
}

/** The nodes of a selected feature (see `highlightOf`). */
export interface Highlight {
  lit: ReadonlySet<string>;
  below: ReadonlySet<string>;
  shared: ReadonlySet<string>;
}

interface Props {
  nodes: Node<NodeData>[];
  edges: Edge[];
  /** The node that stays at the same place on the screen when the layout changes: the clicked node. */
  anchor?: string | undefined;
  /** Move the view to these nodes after this layout. */
  fit?: FitRequest | undefined;
  highlight?: Highlight | undefined;
  /** A click on a node with children, or Enter or Space on it: collapse it or expand it. */
  onToggle: (nodeId: string) => void;
}

// The first node is the root of the tree (see `flattenTree`).
export function MapView({ nodes, edges, anchor, fit, highlight, onToggle }: Props) {
  // React Flow lets the user move to a node with Tab. Enter or Space on a branch collapses or expands it.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const element = (event.target as HTMLElement).closest('.react-flow__node');
    const id = element?.getAttribute('data-id');
    if (!id || !element?.classList.contains('tree-node--branch')) return;
    event.preventDefault();
    onToggle(id);
  };
  return (
    // A real repo gives a wide tree (cc_api: 198 nodes). A low `minZoom` lets the user see all of it.
    <ReactFlow
      defaultNodes={nodes}
      defaultEdges={edges}
      nodesConnectable={false}
      minZoom={0.05}
      onNodeClick={(_event, node: Node<NodeData>) => {
        if (node.data.branch) onToggle(node.id);
      }}
      onKeyDown={onKeyDown}
    >
      <Background />
      <Controls showInteractive={false} />
      <InitialView rootId={nodes[0]?.id} />
      <TreeSync nodes={nodes} edges={edges} anchor={anchor} fit={fit} highlight={highlight} />
    </ReactFlow>
  );
}

// Shows all of the tree when its text stays readable. Else shows the tree at the smallest readable
// zoom: the root at the top, and the middle of the tree in the middle of the view when the root
// stays in the view. The user starts at the entry point and sees as much of the tree as possible.
function InitialView({ rootId }: { rootId: string | undefined }) {
  const initialized = useNodesInitialized();
  const flow = useReactFlow();
  const width = useViewportStore((store) => store.width);
  const done = useRef(false);
  useEffect(() => {
    if (!initialized || done.current) return;
    done.current = true;
    void flow.fitView().then(() => {
      const root = rootId ? flow.getNode(rootId) : undefined;
      if (!root || flow.getZoom() >= READABLE_ZOOM) return;
      const zoom = READABLE_ZOOM;
      const rootWidth = root.measured?.width ?? 0;
      const rootCenter = root.position.x + rootWidth / 2;
      const bounds = flow.getNodesBounds(flow.getNodes());
      const reach = width / 2 / zoom - rootWidth;
      const center = Math.min(Math.max(bounds.x + bounds.width / 2, rootCenter - reach), rootCenter + reach);
      void flow.setViewport({ x: width / 2 - center * zoom, y: 24 - root.position.y * zoom, zoom });
    });
  }, [initialized, flow, rootId, width]);
  return null;
}

// Gives a new layout to React Flow:
// - the anchor node stays at the same place on the screen;
// - the nodes and the links of the selected feature are highlighted, the others are dimmed;
// - a new fit request moves the view to its nodes: for example, to a selected feature and the nodes
//   below it. The tree is too wide to show the entry point and a deep feature together at a
//   readable zoom.
function TreeSync({ nodes, edges, anchor, fit, highlight }: Omit<Props, 'onToggle'>) {
  const flow = useReactFlow<Node<NodeData>>();
  const lastFit = useRef<number | undefined>(undefined);
  useEffect(() => {
    const before = anchor ? flow.getNode(anchor)?.position : undefined;
    const after = anchor ? nodes.find((node) => node.id === anchor)?.position : undefined;
    if (before && after) {
      const view = flow.getViewport();
      void flow.setViewport({
        x: view.x + (before.x - after.x) * view.zoom,
        y: view.y + (before.y - after.y) * view.zoom,
        zoom: view.zoom,
      });
    }

    const stateOf = (id: string): string => {
      if (!highlight) return '';
      if (highlight.lit.has(id)) return ' tree-node--lit';
      return highlight.shared.has(id) ? ' tree-node--shared' : ' tree-node--dim';
    };
    // Keep the measured size of a node: React Flow does not show a node until it knows its size.
    const measured = new Map(flow.getNodes().map((node) => [node.id, node.measured]));
    flow.setNodes(
      nodes.map((node) => ({
        ...node,
        measured: measured.get(node.id),
        className: `${node.data.baseClass}${stateOf(node.id)}`,
      })),
    );
    flow.setEdges(
      edges.map((edge) => {
        const lit = highlight?.lit.has(edge.source) && highlight.lit.has(edge.target);
        const className = !highlight ? undefined : lit ? 'tree-edge--lit' : 'tree-edge--dim';
        return { ...edge, className, zIndex: lit ? 1 : 0 };
      }),
    );

    if (fit && fit.key !== lastFit.current) {
      lastFit.current = fit.key;
      void flow.fitView({ nodes: fit.nodes?.map((id) => ({ id })), duration: 400, maxZoom: 1 });
    }
  }, [nodes, edges, anchor, fit, highlight, flow]);
  return null;
}
