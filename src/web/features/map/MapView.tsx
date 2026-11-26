import { Background, Controls, type Edge, type Node, ReactFlow } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

export function MapView({ nodes, edges }: { nodes: Node[]; edges: Edge[] }) {
  return (
    <ReactFlow defaultNodes={nodes} defaultEdges={edges} nodesConnectable={false} fitView>
      <Background />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}
