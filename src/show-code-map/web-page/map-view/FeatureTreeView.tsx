import {
  Controls,
  type Edge,
  Handle,
  type Node,
  type NodeProps,
  Position,
  ReactFlow,
  type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { type KeyboardEvent, useMemo } from 'react';
import { formatUnreachedLabel, UNREACHED_ID, type UnreachedItem } from './add-unreached-branch.ts';
import { FeatureTags } from './FeatureTags.tsx';
import { FeatureTooltip } from './FeatureTooltip.tsx';
import { FeatureTreeList } from './FeatureTreeList.tsx';
import type { SearchLight } from './find-search-lights.ts';
import { formatSearchLightClass } from './find-searched-features.ts';
import {
  APP_CARD_ID,
  type FeatureCardData,
  type FeatureTreeLayout,
  formatActionCount,
  listCardTags,
} from './layout-feature-tree.ts';
import type { FeatureListItem, TooltipItem } from './list-features.ts';
import type { FitRequest } from './MapView.tsx';
import { SIDES_NEXT_FIRST } from './place-feature-tooltip.ts';
import { useFeatureView, type ViewSize } from './use-feature-view.ts';
import { useHoveredFeature } from './use-hovered-feature.ts';
import { NARROW_SCREEN, useMediaQuery } from './use-media-query.ts';

interface Props {
  layout: FeatureTreeLayout;
  /** The features of the map, for the list of a narrow screen. */
  features: readonly FeatureListItem[];
  repoName: string;
  expandedIds: ReadonlySet<string>;
  /** The selected feature, or the features that the selected test covers, with the features above: the path to them. */
  pathIds: ReadonlySet<string>;
  selectedId: string | undefined;
  /** The features that the selected test covers, or «Not reached» (S43b): they look as the selected feature. */
  coveredIds: ReadonlySet<string>;
  /** The violet light of the searches of the agents, by the id of a feature (S31b). */
  searchLights: ReadonlyMap<string, SearchLight>;
  /** The card that stays at the same place on the screen when the layout changes: the clicked card. */
  anchor?: string | undefined;
  /** Move the view to these cards after this layout. */
  fit?: FitRequest | undefined;
  /** The features with a tooltip, and «Not reached» with edits. */
  tooltipItems: readonly TooltipItem[];
  /** The functions that no code reaches: their card (S40c). Absent: no card. */
  unreachedItem: UnreachedItem | undefined;
  /** A click on a card, or Enter or Space on it: select the feature, and open or close its group. */
  onCardSelect: (featureId: string) => void;
  /** A click on the card of the functions that no code reaches: «Classic» shows them. */
  onUnreachedSelect: () => void;
}

const ARIA_LABELS = {
  'node.a11yDescription.default': 'Press Enter or Space to select a feature and to open or close its actions.',
  'node.a11yDescription.keyboardDisabled': 'Press Enter or Space to select a feature and to open or close its actions.',
};

const CARD_TYPES = { appCard: AppCard, featureCard: FeatureCard, unreachedCard: UnreachedCard };

// The theme «Feature tree» (S29b): the app, its features and their actions as cards, from the left
// to the right, without the code. The view opens at the zoom 1, and the wheel scrolls it. Below
// 640 px, the same tree is an indented list.
export function FeatureTreeView(props: Props) {
  const isNarrow = useMediaQuery(NARROW_SCREEN);
  return isNarrow ? <FeatureTreeList {...props} /> : <FeatureTreeCanvas {...props} />;
}

function FeatureTreeCanvas({
  layout,
  tooltipItems,
  pathIds,
  selectedId,
  coveredIds,
  searchLights,
  anchor,
  fit,
  onCardSelect,
  onUnreachedSelect,
}: Props) {
  const { hovered, hoverHandlers, tooltipHandlers } = useHoveredFeature(tooltipItems, layout, selectedId);
  const onCardActivate = (id: string): void => {
    if (id === UNREACHED_ID) onUnreachedSelect();
    else if (id !== APP_CARD_ID) onCardSelect(id);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const id = (event.target as HTMLElement).closest('.react-flow__node')?.getAttribute('data-id');
    if (!id || id === APP_CARD_ID) return;
    event.preventDefault();
    onCardActivate(id);
  };
  return (
    <>
      <ReactFlow
        className="feature-tree"
        defaultNodes={layout.nodes}
        defaultEdges={layout.edges}
        nodeTypes={CARD_TYPES}
        nodesConnectable={false}
        nodesDraggable={false}
        deleteKeyCode={null}
        edgesFocusable={false}
        ariaLabelConfig={ARIA_LABELS}
        panOnScroll
        zoomOnScroll={false}
        minZoom={0.25}
        onNodeClick={(_event, card: Node<FeatureCardData>) => onCardActivate(card.id)}
        onKeyDown={onKeyDown}
        {...hoverHandlers}
      >
        <Controls showInteractive={false} />
        <FeatureTreeSync
          layout={layout}
          pathIds={pathIds}
          selectedId={selectedId}
          coveredIds={coveredIds}
          searchLights={searchLights}
          anchor={anchor}
          fit={fit}
        />
      </ReactFlow>
      <FeatureTooltip hovered={hovered} sides={SIDES_NEXT_FIRST} handlers={tooltipHandlers} />
    </>
  );
}

// Gives the cards and the lines to React Flow: the marks of each card, and the path to the selected
// feature.
function FeatureTreeSync({
  layout,
  pathIds,
  selectedId,
  coveredIds,
  searchLights,
  anchor,
  fit,
}: Pick<Props, 'layout' | 'pathIds' | 'selectedId' | 'coveredIds' | 'searchLights' | 'anchor' | 'fit'>) {
  const nodes = useMemo(
    (): Node<FeatureCardData>[] =>
      layout.nodes.map((card) => ({
        ...card,
        className:
          `${formatCardClassName(card.id === selectedId || coveredIds.has(card.id), card.data.feature?.editedFiles !== undefined)}${formatSearchLightClass(searchLights.get(card.id))}`.trim() ||
          undefined,
        ariaLabel: formatCardAriaLabel(card.data),
        ...(card.data.actionCount > 0 && card.data.kind === 'feature'
          ? { domAttributes: { 'aria-expanded': card.data.isExpanded } }
          : {}),
      })),
    [layout, selectedId, coveredIds, searchLights],
  );
  const edges = useMemo(
    (): Edge[] =>
      layout.edges.map((edge) => {
        const isOnPath = pathIds.has(edge.source) && pathIds.has(edge.target);
        return { ...edge, className: isOnPath ? 'feature-line--lit' : undefined, zIndex: isOnPath ? 1 : 0 };
      }),
    [layout, pathIds],
  );
  useFeatureView({ nodes, edges, anchor, fit, showAll: showTreeFromTop });
  return null;
}

function AppCard({ data }: NodeProps<Node<FeatureCardData>>) {
  return (
    <div className="feature-card feature-card--app">
      <span className="feature-card__name">{data.name}</span>
      <span className="feature-card__summary">{data.summary}</span>
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}

function UnreachedCard({ data }: NodeProps<Node<FeatureCardData>>) {
  return (
    <div className="feature-card feature-card--unreached">
      <span className="feature-card__name">{data.name}</span>
      <span className="feature-card__summary">{data.summary}</span>
      <CardFooter data={data} />
    </div>
  );
}

function FeatureCard({ data }: NodeProps<Node<FeatureCardData>>) {
  return (
    <div className="feature-card">
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <span className="feature-card__name">{data.name}</span>
      <span className={`feature-card__summary${data.summary === undefined ? ' feature-card__summary--none' : ''}`}>
        {data.summary ?? 'No description yet.'}
      </span>
      <CardFooter data={data} />
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}

function CardFooter({ data }: { data: FeatureCardData }) {
  const tags = listCardTags(data);
  if (data.actionCount === 0 && tags.length === 0) return null;
  return (
    <span className="feature-card__footer">
      <span className="feature-card__tags">
        <FeatureTags tags={tags} />
      </span>
      {data.actionCount > 0 && (
        <span className="feature-card__actions">
          {formatActionCount(data.actionCount)} {data.isExpanded ? '▾' : '▸'}
        </span>
      )}
    </span>
  );
}

/** The classes of a card node: the orange ring of the selection, the amber pulse of the live changes (S30). */
function formatCardClassName(isSelected: boolean, isEdited: boolean): string {
  const classes = [isSelected && 'feature-card-node--selected', isEdited && 'feature-card-node--edited'].filter(
    Boolean,
  );
  return classes.join(' ');
}

/** The text of a card for a screen reader: its name, its marks, and the state of its actions. */
function formatCardAriaLabel(data: FeatureCardData): string {
  if (data.kind === 'app') return `${data.name}, ${data.summary ?? ''}`;
  const marks = listCardTags(data).map((tag) => tag.word);
  if (data.kind === 'unreached') return formatUnreachedLabel(data.summary ?? '', marks);
  const actions =
    data.actionCount === 0
      ? 'no actions'
      : `${formatActionCount(data.actionCount)}, ${data.isExpanded ? 'open' : 'closed'}`;
  return [data.name, ...marks, actions].join(', ');
}

/**
 * Shows the tree at the zoom 1. A tree that fits is in the middle of the view. A higher tree starts
 * at the top of the view: the user scrolls down to the other cards.
 */
function showTreeFromTop(flow: ReactFlowInstance<Node<FeatureCardData>>, view: ViewSize, duration: number): void {
  const space = 24;
  const bounds = flow.getNodesBounds(flow.getNodes());
  const x = bounds.width + 2 * space <= view.width ? (view.width - bounds.width) / 2 - bounds.x : space - bounds.x;
  const y = bounds.height + 2 * space <= view.height ? (view.height - bounds.height) / 2 - bounds.y : space - bounds.y;
  void flow.setViewport({ x, y, zoom: 1 }, { duration });
}
