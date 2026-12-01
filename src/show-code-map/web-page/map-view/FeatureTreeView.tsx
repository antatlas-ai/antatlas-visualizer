import {
  Controls,
  Handle,
  type Node,
  type NodeProps,
  Position,
  ReactFlow,
  type ReactFlowInstance,
  useNodesInitialized,
  useReactFlow,
  useViewportStore,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SearchLight } from './find-search-lights.ts';
import { formatSearchLightClass } from './find-searched-features.ts';
import { groupFeatures } from './group-features.ts';
import {
  APP_CARD_ID,
  type FeatureCardData,
  type FeatureTreeLayout,
  findFirstSentence,
  formatActionCount,
  listFeatureTags,
} from './layout-feature-tree.ts';
import type { FeatureListItem } from './list-features.ts';
import type { FitRequest } from './MapView.tsx';

interface Props {
  layout: FeatureTreeLayout;
  /** The features of the map, for the list of a narrow screen. */
  features: readonly FeatureListItem[];
  repoName: string;
  expandedIds: ReadonlySet<string>;
  /** The selected feature and the features above it: the page highlights the path to it. */
  pathIds: ReadonlySet<string>;
  selectedId: string | undefined;
  /** The violet light of the searches of the agents, by the id of a feature (S31b). */
  searchLights: ReadonlyMap<string, SearchLight>;
  /** The card that stays at the same place on the screen when the layout changes: the clicked card. */
  anchor?: string | undefined;
  /** Move the view to these cards after this layout. */
  fit?: FitRequest | undefined;
  /** A click on a card, or Enter or Space on it: select the feature, and open or close its group. */
  onCardSelect: (featureId: string) => void;
}

/** Below this width, the tree is an indented list: the page scrolls, and it has no zoom. */
const NARROW_SCREEN = '(max-width: 640px)';

const ARIA_LABELS = {
  'node.a11yDescription.default': 'Press Enter or Space to select a feature and to open or close its actions.',
  'node.a11yDescription.keyboardDisabled': 'Press Enter or Space to select a feature and to open or close its actions.',
};

const CARD_TYPES = { appCard: AppCard, featureCard: FeatureCard };

// The theme «Feature tree» (S29b): the app, its features and their actions as cards, from the left
// to the right, without the code. The view opens at the zoom 1, and the wheel scrolls it. Below
// 640 px, the same tree is an indented list.
export function FeatureTreeView(props: Props) {
  const isNarrow = useMediaQuery(NARROW_SCREEN);
  return isNarrow ? <FeatureTreeList {...props} /> : <FeatureTreeCanvas {...props} />;
}

function FeatureTreeCanvas({ layout, pathIds, selectedId, searchLights, anchor, fit, onCardSelect }: Props) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const id = (event.target as HTMLElement).closest('.react-flow__node')?.getAttribute('data-id');
    if (!id || id === APP_CARD_ID) return;
    event.preventDefault();
    onCardSelect(id);
  };
  return (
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
      onNodeClick={(_event, card: Node<FeatureCardData>) => {
        if (card.id !== APP_CARD_ID) onCardSelect(card.id);
      }}
      onKeyDown={onKeyDown}
    >
      <Controls showInteractive={false} />
      <FeatureTreeSync
        layout={layout}
        pathIds={pathIds}
        selectedId={selectedId}
        searchLights={searchLights}
        anchor={anchor}
        fit={fit}
      />
    </ReactFlow>
  );
}

// Gives each new layout to React Flow: the clicked card stays at its place, the path to the selected
// feature is highlighted, and a new fit request moves the view to its cards at the zoom 1. The first
// view shows the tree at the zoom 1, or the cards of a fit request.
function FeatureTreeSync({
  layout,
  pathIds,
  selectedId,
  searchLights,
  anchor,
  fit,
}: Omit<Props, 'features' | 'repoName' | 'expandedIds' | 'onCardSelect'>) {
  const flow = useReactFlow<Node<FeatureCardData>>();
  const isInitialized = useNodesInitialized();
  const viewWidth = useViewportStore((store) => store.width);
  const viewHeight = useViewportStore((store) => store.height);
  const lastFitKey = useRef<number | undefined>(undefined);
  const isFirstViewDone = useRef(false);
  // A fit request moves the view to its cards at the zoom 1. Without cards, the view shows all of
  // the tree from its top.
  const showCards = useCallback(
    (request: FitRequest | undefined, duration: number): void => {
      if (request?.nodes) {
        void flow.fitView({ nodes: request.nodes.map((id) => ({ id })), duration, minZoom: 1, maxZoom: 1 });
        return;
      }
      showTreeFromTop(flow, { width: viewWidth, height: viewHeight }, duration);
    },
    [flow, viewWidth, viewHeight],
  );

  useEffect(() => {
    if (!isInitialized || isFirstViewDone.current) return;
    isFirstViewDone.current = true;
    lastFitKey.current = fit?.key;
    showCards(fit, 0);
  }, [isInitialized, fit, showCards]);

  useEffect(() => {
    const anchorBefore = anchor ? flow.getNode(anchor)?.position : undefined;
    const anchorAfter = anchor ? layout.nodes.find((card) => card.id === anchor)?.position : undefined;
    if (anchorBefore && anchorAfter) {
      const viewport = flow.getViewport();
      void flow.setViewport({
        x: viewport.x + (anchorBefore.x - anchorAfter.x) * viewport.zoom,
        y: viewport.y + (anchorBefore.y - anchorAfter.y) * viewport.zoom,
        zoom: viewport.zoom,
      });
    }
    const measuredSizeById = new Map(flow.getNodes().map((card) => [card.id, card.measured]));
    flow.setNodes(
      layout.nodes.map((card) => ({
        ...card,
        measured: measuredSizeById.get(card.id),
        className:
          `${formatCardClassName(card.id === selectedId, card.data.feature?.editedFiles !== undefined)}${formatSearchLightClass(searchLights.get(card.id))}`.trim() ||
          undefined,
        ariaLabel: formatCardAriaLabel(card.data),
        ...(card.data.actionCount > 0 && card.data.kind === 'feature'
          ? { domAttributes: { 'aria-expanded': card.data.isExpanded } }
          : {}),
      })),
    );
    flow.setEdges(
      layout.edges.map((edge) => {
        const isOnPath = pathIds.has(edge.source) && pathIds.has(edge.target);
        return { ...edge, className: isOnPath ? 'feature-line--lit' : undefined, zIndex: isOnPath ? 1 : 0 };
      }),
    );
    if (fit && fit.key !== lastFitKey.current && isFirstViewDone.current) {
      lastFitKey.current = fit.key;
      showCards(fit, isMotionReduced() ? 0 : 400);
    }
  }, [layout, pathIds, selectedId, searchLights, anchor, fit, flow, showCards]);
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
  if (data.actionCount === 0 && listFeatureTags(data.feature).length === 0) return null;
  return (
    <span className="feature-card__footer">
      <span className="feature-card__tags">
        <FeatureTags feature={data.feature} />
      </span>
      {data.actionCount > 0 && (
        <span className="feature-card__actions">
          {formatActionCount(data.actionCount)} {data.isExpanded ? '▾' : '▸'}
        </span>
      )}
    </span>
  );
}

/** The marks of a feature as words, each with its sign and its color. */
function FeatureTags({ feature }: { feature: FeatureListItem | undefined }) {
  return (
    <>
      {listFeatureTags(feature).map((tag) => (
        <span key={tag.word} className={`feature-tag ${tag.className}`}>
          {tag.sign} {tag.word}
        </span>
      ))}
    </>
  );
}

// The tree as an indented list, for a narrow screen. Each line is a button: a click selects the
// feature, and opens or closes its actions. A fit request scrolls the list to the line of its
// feature: a search opens the groups above a feature (qa of S29b).
function FeatureTreeList({ features, repoName, expandedIds, selectedId, searchLights, fit, onCardSelect }: Props) {
  const rows = useMemo(() => groupFeatures(features, '', expandedIds), [features, expandedIds]);
  const topCount = rows.filter((row) => row.level === 1).length;
  const listElement = useRef<HTMLDivElement>(null);
  const lastFitKey = useRef<number | undefined>(undefined);
  useEffect(() => {
    const featureId = fit?.nodes?.[0];
    if (!fit || fit.key === lastFitKey.current || featureId === undefined) return;
    lastFitKey.current = fit.key;
    listElement.current
      ?.querySelector(`[data-feature-id="${CSS.escape(featureId)}"]`)
      ?.scrollIntoView({ block: 'center', behavior: isMotionReduced() ? 'auto' : 'smooth' });
  }, [fit]);
  return (
    <div className="feature-list" ref={listElement}>
      <p className="feature-list__app">
        <span className="feature-card__name">{repoName}</span>
        <span className="feature-card__summary">
          {topCount} {topCount === 1 ? 'feature' : 'features'}
        </span>
      </p>
      <ul className="feature-list__lines">
        {rows.map(({ feature, level, isExpanded }) => {
          const actionCount = features.filter((item) => item.parent === feature.id).length;
          return (
            <li
              key={feature.id}
              data-feature-id={feature.id}
              className={`feature-list__line${level > 1 ? ' feature-list__line--nested' : ''}`}
              style={{ marginLeft: `${(level - 1) * 20}px` }}
            >
              <button
                type="button"
                className={`feature-list__button${feature.id === selectedId ? ' feature-list__button--selected' : ''}${feature.editedFiles ? ' feature-list__button--edited' : ''}${formatSearchLightClass(searchLights.get(feature.id))}`}
                aria-expanded={actionCount > 0 ? isExpanded : undefined}
                aria-current={feature.id === selectedId ? 'true' : undefined}
                onClick={() => onCardSelect(feature.id)}
              >
                <span className="feature-card__name">{feature.name}</span>
                <span className="feature-card__summary">
                  {feature.description ? findFirstSentence(feature.description) : 'No description yet.'}
                </span>
                {(actionCount > 0 || listFeatureTags(feature).length > 0) && (
                  <span className="feature-card__footer">
                    <span className="feature-card__tags">
                      <FeatureTags feature={feature} />
                    </span>
                    {actionCount > 0 && (
                      <span className="feature-card__actions">
                        {formatActionCount(actionCount)} {isExpanded ? '▾' : '▸'}
                      </span>
                    )}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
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
  const marks = listFeatureTags(data.feature).map((tag) => tag.word);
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
function showTreeFromTop(
  flow: ReactFlowInstance<Node<FeatureCardData>>,
  view: { width: number; height: number },
  duration: number,
): void {
  const space = 24;
  const bounds = flow.getNodesBounds(flow.getNodes());
  const x = bounds.width + 2 * space <= view.width ? (view.width - bounds.width) / 2 - bounds.x : space - bounds.x;
  const y = bounds.height + 2 * space <= view.height ? (view.height - bounds.height) / 2 - bounds.y : space - bounds.y;
  void flow.setViewport({ x, y, zoom: 1 }, { duration });
}

function isMotionReduced(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The media query of the browser matches now, and after each change of the window. */
function useMediaQuery(query: string): boolean {
  const [isMatch, setIsMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = (): void => setIsMatch(media.matches);
    media.addEventListener('change', onChange);
    setIsMatch(media.matches);
    return () => media.removeEventListener('change', onChange);
  }, [query]);
  return isMatch;
}
