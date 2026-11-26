import {
  Background,
  Controls,
  type Edge,
  type Node,
  ReactFlow,
  useNodesInitialized,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useEffect, useRef } from 'react';

/** Below this zoom, the text on a node is too small to read. */
const READABLE_ZOOM = 0.5;

/** The nodes of a selected feature (see `highlightOf`). */
export interface Highlight {
  lit: ReadonlySet<string>;
  below: ReadonlySet<string>;
  shared: ReadonlySet<string>;
}

// The first node is the root of the tree (see `flattenTree`).
export function MapView({ nodes, edges, highlight }: { nodes: Node[]; edges: Edge[]; highlight?: Highlight }) {
  return (
    // A real repo gives a wide tree (cc_api: 198 nodes). A low `minZoom` lets the user see all of it.
    <ReactFlow defaultNodes={nodes} defaultEdges={edges} nodesConnectable={false} minZoom={0.05}>
      <Background />
      <Controls showInteractive={false} />
      <InitialView rootId={nodes[0]?.id} />
      <FeatureHighlight highlight={highlight} />
    </ReactFlow>
  );
}

// Shows all of the tree when its text stays readable. Else shows the root at the zoom 1: the user
// starts at the entry point and can zoom out.
function InitialView({ rootId }: { rootId: string | undefined }) {
  const initialized = useNodesInitialized();
  const flow = useReactFlow();
  const done = useRef(false);
  useEffect(() => {
    if (!initialized || done.current) return;
    done.current = true;
    void flow.fitView().then(() => {
      if (rootId && flow.getZoom() < READABLE_ZOOM) void flow.fitView({ nodes: [{ id: rootId }], maxZoom: 1 });
    });
  }, [initialized, flow, rootId]);
  return null;
}

// Highlights the nodes and the links of the selected feature, from the entry point down to the deepest
// node, and dims the others. Then it moves the view to the feature and the nodes below it: the tree is
// too wide to show the entry point and a deep feature together at a readable zoom.
// Without a feature, all nodes are normal.
function FeatureHighlight({ highlight }: { highlight: Highlight | undefined }) {
  const flow = useReactFlow();
  useEffect(() => {
    const stateOf = (id: string): string => {
      if (!highlight) return '';
      if (highlight.lit.has(id)) return ' tree-node--lit';
      return highlight.shared.has(id) ? ' tree-node--shared' : ' tree-node--dim';
    };
    flow.setNodes((nodes) =>
      nodes.map((node) => ({ ...node, className: `${node.data.baseClass}${stateOf(node.id)}` })),
    );
    flow.setEdges((edges) =>
      edges.map((edge) => {
        const lit = highlight?.lit.has(edge.source) && highlight.lit.has(edge.target);
        const className = !highlight ? undefined : lit ? 'tree-edge--lit' : 'tree-edge--dim';
        return { ...edge, className, zIndex: lit ? 1 : 0 };
      }),
    );
    if (highlight) void flow.fitView({ nodes: [...highlight.below].map((id) => ({ id })), duration: 400, maxZoom: 1 });
  }, [highlight, flow]);
  return null;
}
