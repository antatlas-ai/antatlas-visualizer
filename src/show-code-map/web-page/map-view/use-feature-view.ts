import {
  type Edge,
  type Node,
  type ReactFlowInstance,
  useNodesInitialized,
  useReactFlow,
  useViewportStore,
} from '@xyflow/react';
import { useCallback, useEffect, useRef } from 'react';
import { measurePanel } from './measure-panel.ts';
import { moveNextToPanel } from './move-next-to-panel.ts';
import { isMotionReduced } from './use-media-query.ts';

/** A request to move the view to nodes after the next layout. Each request has a new `key`. */
export interface FitRequest {
  key: number;
  /** The nodes to show. Without them, the view shows all of the map. */
  nodes?: string[] | undefined;
  /** The node that gets the keyboard focus after the move. */
  focusId?: string | undefined;
}

/** The size of the canvas on the screen. */
export interface ViewSize {
  width: number;
  height: number;
}

interface FeatureView<NodeType extends Node, EdgeType extends Edge> {
  /** The nodes and the edges of the layout, with their classes and texts. */
  nodes: NodeType[];
  edges: EdgeType[];
  /** The node that stays at the same place on the screen when the layout changes: the clicked node. */
  anchor?: string | undefined;
  /** Move the view to these nodes after this layout. */
  fit?: FitRequest | undefined;
  /** Shows all of the map at the zoom 1: the first view, and a fit request without nodes. */
  showAll: (flow: ReactFlowInstance<NodeType, EdgeType>, view: ViewSize, duration: number) => void;
}

// Gives each new layout of «Feature tree» to React Flow: the clicked node stays at its place,
// and a new fit request moves the view to its node at the zoom 1, next to the panel when the panel
// covers it. The first view shows the map at the zoom 1, or the node of a fit request.
export function useFeatureView<NodeType extends Node, EdgeType extends Edge>({
  nodes,
  edges,
  anchor,
  fit,
  showAll,
}: FeatureView<NodeType, EdgeType>): void {
  const flow = useReactFlow<NodeType, EdgeType>();
  const isInitialized = useNodesInitialized();
  const viewWidth = useViewportStore((store) => store.width);
  const viewHeight = useViewportStore((store) => store.height);
  const lastFitKey = useRef<number | undefined>(undefined);
  const isFirstViewDone = useRef(false);
  // A layout gives each node its size in `style`: the browser did not measure a new node yet.
  const showNodes = useCallback(
    (request: FitRequest | undefined, duration: number): void => {
      if (!request?.nodes) {
        showAll(flow, { width: viewWidth, height: viewHeight }, duration);
        return;
      }
      const node = nodes.find(({ id }) => request.nodes?.includes(id));
      if (!node) return;
      const box = { ...node.position, width: Number(node.style?.width), height: Number(node.style?.height) };
      const centered = {
        x: (viewWidth - box.width) / 2 - box.x,
        y: (viewHeight - box.height) / 2 - box.y,
        zoom: 1,
      };
      void flow.setViewport(moveNextToPanel(centered, box, measurePanel()), { duration });
      // «Show the code» and a `ref` of the code give the focus to the station (S71b): React Flow draws it later.
      const { focusId } = request;
      if (focusId !== undefined) {
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(focusId)}"]`)
            ?.focus({ preventScroll: true }),
        );
      }
    },
    [flow, nodes, viewWidth, viewHeight, showAll],
  );

  useEffect(() => {
    if (!isInitialized || isFirstViewDone.current) return;
    isFirstViewDone.current = true;
    lastFitKey.current = fit?.key;
    showNodes(fit, 0);
  }, [isInitialized, fit, showNodes]);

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
    const measuredSizeById = new Map(flow.getNodes().map((node) => [node.id, node.measured]));
    flow.setNodes(nodes.map((node) => ({ ...node, measured: measuredSizeById.get(node.id) })));
    flow.setEdges(edges);
    if (fit && fit.key !== lastFitKey.current && isFirstViewDone.current) {
      lastFitKey.current = fit.key;
      showNodes(fit, isMotionReduced() ? 0 : 400);
    }
  }, [nodes, edges, anchor, fit, flow, showNodes]);
}
