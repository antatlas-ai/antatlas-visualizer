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

// The first node is the root of the tree (see `flattenTree`).
export function MapView({ nodes, edges }: { nodes: Node[]; edges: Edge[] }) {
  return (
    // A real repo gives a wide tree (cc_api: 198 nodes). A low `minZoom` lets the user see all of it.
    <ReactFlow defaultNodes={nodes} defaultEdges={edges} nodesConnectable={false} minZoom={0.05}>
      <Background />
      <Controls showInteractive={false} />
      <InitialView rootId={nodes[0]?.id} />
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
