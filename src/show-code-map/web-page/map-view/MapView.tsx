import {
  Background,
  Controls,
  type Edge,
  type Node,
  ReactFlow,
  useNodesInitialized,
  useReactFlow,
  useReactFlowStoreApi,
  useViewportStore,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { type KeyboardEvent, useEffect, useRef } from 'react';
import type { FeatureBranch } from '../../../code-map-contract/find-feature-branch.ts';
import { FeatureTooltip } from './FeatureTooltip.tsx';
import type { SearchLight } from './find-search-lights.ts';
import { formatSearchLightClass } from './find-searched-features.ts';
import { findReadableNodes, type MapNodeData, MIN_READABLE_ZOOM } from './layout-tree.ts';
import type { TooltipItem } from './list-features.ts';
import { SIDES_ABOVE_FIRST } from './place-feature-tooltip.ts';
import { useHoveredFeature } from './use-hovered-feature.ts';

/** A request to move the view to nodes after the next layout. Each request has a new `key`. */
export interface FitRequest {
  key: number;
  /** The nodes to show. Without them, the view shows all of the tree. */
  nodes?: string[] | undefined;
  /** The view shows only the first node when all of them do not fit at a readable zoom (S43b). */
  isFirstNodeEnough?: boolean | undefined;
  /** The node that gets the keyboard focus after the move. */
  focusId?: string | undefined;
}

interface Props {
  nodes: Node<MapNodeData>[];
  edges: Edge[];
  /** The features of the map, and «Not reached» with edits: their boxes show their tooltip (S38, S39a). */
  tooltipItems: readonly TooltipItem[];
  /** The node that stays at the same place on the screen when the layout changes: the clicked node. */
  anchor?: string | undefined;
  /** Move the view to these nodes after this layout. */
  fit?: FitRequest | undefined;
  /** The branch of the selected feature (see `findFeatureBranch`) or of the selected test: the page highlights it. */
  featureBranch?: FeatureBranch | undefined;
  /** The functions that the selected test calls (S43b). */
  coveredNodes?: ReadonlySet<string> | undefined;
  /** The feature of the open panel: it shows no tooltip. */
  selectedId?: string | undefined;
  /** The violet light of the searches of the agents on the boxes, by the id of a box (S31b). */
  searchLights?: ReadonlyMap<string, SearchLight> | undefined;
  /** A click on a node with children, or Enter or Space on it: collapse it or expand it. */
  onNodeToggle: (nodeId: string) => void;
}

/** What a screen reader tells about a box of the map: the user cannot move or remove a box. */
const ARIA_LABELS = {
  'node.a11yDescription.default': 'Press Enter or Space to open or close the steps below a box.',
  'node.a11yDescription.keyboardDisabled': 'Press Enter or Space to open or close the steps below a box.',
};

// The first node is the root of the tree (see `flattenTree`).
export function MapView({
  nodes,
  edges,
  tooltipItems,
  anchor,
  fit,
  featureBranch,
  coveredNodes,
  selectedId,
  searchLights,
  onNodeToggle,
}: Props) {
  const { hovered, hoverHandlers, tooltipHandlers } = useHoveredFeature(tooltipItems, nodes, selectedId);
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
    <>
      <ReactFlow
        defaultNodes={nodes}
        defaultEdges={edges}
        nodesConnectable={false}
        // The tree is a picture of the code: the user cannot move a box out of it or remove it, and
        // Tab goes from box to box, not to each line (S29a).
        nodesDraggable={false}
        deleteKeyCode={null}
        edgesFocusable={false}
        ariaLabelConfig={ARIA_LABELS}
        minZoom={0.05}
        onNodeClick={(_event, node: Node<MapNodeData>) => {
          if (node.data.isBranch) onNodeToggle(node.id);
        }}
        onKeyDown={onKeyDown}
        {...hoverHandlers}
      >
        <Background />
        <Controls showInteractive={false} />
        <InitialView rootId={nodes[0]?.id} hasFitRequest={fit !== undefined} />
        <TreeViewSync
          nodes={nodes}
          edges={edges}
          anchor={anchor}
          fit={fit}
          featureBranch={featureBranch}
          coveredNodes={coveredNodes}
          searchLights={searchLights}
        />
      </ReactFlow>
      <FeatureTooltip hovered={hovered} sides={SIDES_ABOVE_FIRST} handlers={tooltipHandlers} />
    </>
  );
}

// Shows all of the tree when its text stays readable. Else shows the tree at the smallest readable
// zoom: the root at the top, and the middle of the tree in the middle of the view when the root
// stays in the view. The user starts at the entry point and sees as much of the tree as possible.
// A fit request of the first layout wins: «Show the code» opens «Classic» at the feature (S29b).
function InitialView({ rootId, hasFitRequest }: { rootId: string | undefined; hasFitRequest: boolean }) {
  const isInitialized = useNodesInitialized();
  const flow = useReactFlow();
  const width = useViewportStore((store) => store.width);
  const isDone = useRef(false);
  useEffect(() => {
    if (!isInitialized || isDone.current) return;
    isDone.current = true;
    if (hasFitRequest) return;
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
  }, [isInitialized, flow, rootId, width, hasFitRequest]);
  return null;
}

// Gives a new layout to React Flow:
// - the anchor node stays at the same place on the screen;
// - the nodes and the links of the selected feature are highlighted, the others are dimmed;
// - a new fit request moves the view to its nodes: for example, to a selected feature and the nodes
//   below it. The tree is too wide to show the entry point and a deep feature together at a
//   readable zoom.
function TreeViewSync({
  nodes,
  edges,
  anchor,
  fit,
  featureBranch,
  coveredNodes,
  searchLights,
}: Omit<Props, 'tooltipItems' | 'selectedId' | 'onNodeToggle'>) {
  const flow = useReactFlow<Node<MapNodeData>>();
  const { optionsStore } = useReactFlowStoreApi();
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
    // Keep the measured size of a node: React Flow does not show a node until it knows its size.
    const measuredSizeById = new Map(flow.getNodes().map((node) => [node.id, node.measured]));
    flow.setNodes(
      nodes.map((node) => ({
        ...node,
        measured: measuredSizeById.get(node.id),
        className: `${node.data.baseClassName}${formatHighlightClass(node.id)}${coveredNodes?.has(node.id) ? ' tree-node--covered' : ''}${formatSearchLightClass(searchLights?.get(node.id))}`,
      })),
    );
    flow.setEdges(
      edges.map((edge) => {
        const isHighlighted = featureBranch?.highlighted.has(edge.source) && featureBranch.highlighted.has(edge.target);
        const highlightClass = !featureBranch ? undefined : isHighlighted ? 'tree-edge--lit' : 'tree-edge--dim';
        const className = [edge.className, highlightClass].filter(Boolean).join(' ') || undefined;
        return { ...edge, className, zIndex: isHighlighted ? 1 : 0 };
      }),
    );

    if (fit && fit.key !== lastFitKey.current) {
      lastFitKey.current = fit.key;
      const { focusId } = fit;
      const canvas = optionsStore.getState().domNode;
      const fitNodes =
        fit.nodes && fit.isFirstNodeEnough && canvas
          ? findReadableNodes(nodes, fit.nodes, { width: canvas.clientWidth, height: canvas.clientHeight })
          : fit.nodes;
      void flow.fitView({ nodes: fitNodes?.map((id) => ({ id })), duration: 400, maxZoom: 1 }).then(() => {
        if (focusId === undefined || lastFitKey.current !== fit.key) return;
        const nodeElement = optionsStore
          .getState()
          .domNode?.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(focusId)}"]`);
        nodeElement?.focus({ preventScroll: true });
      });
    }
  }, [nodes, edges, anchor, fit, featureBranch, coveredNodes, searchLights, flow, optionsStore]);
  return null;
}
