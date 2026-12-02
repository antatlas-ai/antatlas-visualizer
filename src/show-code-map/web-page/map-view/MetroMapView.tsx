import {
  Controls,
  type EdgeProps,
  Handle,
  type NodeProps,
  Position,
  ReactFlow,
  type ReactFlowInstance,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { type KeyboardEvent, useEffect, useMemo, useRef } from 'react';
import { UNREACHED_ID, type UnreachedItem } from './add-unreached-branch.ts';
import { FeatureTags } from './FeatureTags.tsx';
import { FeatureTooltip } from './FeatureTooltip.tsx';
import type { SearchLight } from './find-search-lights.ts';
import { formatSearchLightClass } from './find-searched-features.ts';
import { APP_CARD_ID, formatActionCount } from './layout-feature-tree.ts';
import {
  findPipeRoute,
  formatLineClass,
  formatPipePath,
  formatStationLabel,
  type MetroMapLayout,
  type MetroPipe,
  type MetroStation,
  SYMBOL_X,
} from './layout-metro-map.ts';
import type { FeatureListItem, TooltipItem } from './list-features.ts';
import type { FitRequest } from './MapView.tsx';
import { MetroMapList } from './MetroMapList.tsx';
import { measurePanel } from './measure-panel.ts';
import { moveNextToPanel } from './move-next-to-panel.ts';
import { SIDES_NEXT_FIRST } from './place-feature-tooltip.ts';
import { StationSymbol } from './StationSymbol.tsx';
import { useFeatureView } from './use-feature-view.ts';
import { useHoveredFeature } from './use-hovered-feature.ts';
import { NARROW_SCREEN, useMediaQuery } from './use-media-query.ts';

interface Props {
  layout: MetroMapLayout;
  /** The features of the map, for the list of a narrow screen. */
  features: readonly FeatureListItem[];
  repoName: string;
  expandedIds: ReadonlySet<string>;
  selectedId: string | undefined;
  /** The features that the selected test covers, or «Not reached» (S43b): they look as the selected feature. */
  coveredIds: ReadonlySet<string>;
  /** The violet light of the searches of the agents, by the id of a feature (S31b). */
  searchLights: ReadonlyMap<string, SearchLight>;
  /** The station that stays at the same place on the screen when the layout changes: the clicked one. */
  anchor?: string | undefined;
  /** Move the view to these stations after this layout. */
  fit?: FitRequest | undefined;
  /** The features with a tooltip, and «Not reached» with edits. */
  tooltipItems: readonly TooltipItem[];
  /** The functions that no code reaches: their card (S40c). Absent: no card. */
  unreachedItem: UnreachedItem | undefined;
  /** A click on a station, or Enter or Space on it: select the feature, and open or close its branch. */
  onStationSelect: (featureId: string) => void;
  /** A click on the card of the functions that no code reaches: «Classic» shows them. */
  onUnreachedSelect: () => void;
}

const ARIA_LABELS = {
  'node.a11yDescription.default': 'Press Enter or Space to select a feature and to open or close its branch.',
  'node.a11yDescription.keyboardDisabled': 'Press Enter or Space to select a feature and to open or close its branch.',
};

const STATION_TYPES = {
  hub: Hub,
  head: Station,
  station: Station,
  'app-station': Station,
  interchange: Station,
  unreached: UnreachedCard,
};
const PIPE_TYPES = { pipe: Pipe };

/** The space between the edge of the view and the hub, and above the hub for its name. */
const VIEW_MARGIN = 24;
const HUB_NAME_HEIGHT = 48;

// The theme «Experimental» (S37a): the features as a metro map. The app is the hub, a top feature is a
// line, its actions are the stations, and an action with actions is an interchange. The view opens at
// the zoom 1, and the wheel scrolls it. At 640 px or less, the map is a list (S37b).
export function MetroMapView(props: Props) {
  const isNarrow = useMediaQuery(NARROW_SCREEN);
  return isNarrow ? <MetroMapList {...props} /> : <MetroMapCanvas {...props} />;
}

function MetroMapCanvas({
  layout,
  tooltipItems,
  selectedId,
  coveredIds,
  searchLights,
  anchor,
  fit,
  onStationSelect,
  onUnreachedSelect,
}: Props) {
  const { hovered, hoverHandlers, tooltipHandlers } = useHoveredFeature(tooltipItems, layout, selectedId);
  const onStationActivate = (id: string): void => {
    if (id === UNREACHED_ID) onUnreachedSelect();
    else if (id !== APP_CARD_ID) onStationSelect(id);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const id = (event.target as HTMLElement).closest('.react-flow__node')?.getAttribute('data-id');
    if (!id || id === APP_CARD_ID) return;
    event.preventDefault();
    onStationActivate(id);
  };
  return (
    <>
      <ReactFlow
        className="metro-map"
        defaultNodes={layout.nodes}
        defaultEdges={layout.edges}
        nodeTypes={STATION_TYPES}
        edgeTypes={PIPE_TYPES}
        nodesConnectable={false}
        nodesDraggable={false}
        deleteKeyCode={null}
        edgesFocusable={false}
        ariaLabelConfig={ARIA_LABELS}
        panOnScroll
        zoomOnScroll={false}
        minZoom={0.25}
        onNodeClick={(_event, station: MetroStation) => onStationActivate(station.id)}
        onKeyDown={onKeyDown}
        {...hoverHandlers}
      >
        <Controls showInteractive={false} />
        <MetroMapSync
          layout={layout}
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

// Gives the stations and the pipes to React Flow: the marks of each station, and the route to the
// selected one.
function MetroMapSync({
  layout,
  selectedId,
  coveredIds,
  searchLights,
  anchor,
  fit,
}: Pick<Props, 'layout' | 'selectedId' | 'coveredIds' | 'searchLights' | 'anchor' | 'fit'>) {
  const nodes = useMemo(
    (): MetroStation[] =>
      layout.nodes.map((station) => ({
        ...station,
        // The stations are above the lit pipes (`zIndex` 1).
        zIndex: 2,
        className: `${formatStationClassName(station, station.id === selectedId || coveredIds.has(station.id))}${formatSearchLightClass(searchLights.get(station.id))}`,
        ariaLabel: formatStationLabel(station.data),
        ...(station.data.actionCount > 0 && station.data.kind !== 'hub'
          ? { domAttributes: { 'aria-expanded': station.data.isExpanded } }
          : {}),
      })),
    [layout, selectedId, coveredIds, searchLights],
  );
  const edges = useMemo((): MetroPipe[] => {
    const route = new Set([selectedId, ...coveredIds].flatMap((id) => [...findPipeRoute(layout.edges, id)]));
    return layout.edges.map((pipe) => {
      const isOnRoute = route.has(pipe.id);
      return { ...pipe, className: isOnRoute ? 'metro-pipe--lit' : undefined, zIndex: isOnRoute ? 1 : 0 };
    });
  }, [layout, selectedId, coveredIds]);
  useFeatureView({ nodes, edges, anchor, fit, showAll: showMapFromHub });
  useStationNextToPanel(layout, selectedId, anchor);
  return null;
}

// A click selects a station, and the panel opens over the map. When the panel covers the station, the
// view moves the station next to the panel. A fit request of the search moves the view itself.
function useStationNextToPanel(
  layout: MetroMapLayout,
  selectedId: string | undefined,
  anchor: string | undefined,
): void {
  const flow = useReactFlow<MetroStation, MetroPipe>();
  const lastSelectedId = useRef<string | undefined>(undefined);
  useEffect(() => {
    const isNewSelection = selectedId !== lastSelectedId.current;
    lastSelectedId.current = selectedId;
    const station = layout.nodes.find((node) => node.id === selectedId);
    if (!isNewSelection || !station || anchor !== selectedId) return;
    const { position, style } = station;
    const viewport = flow.getViewport();
    const box = { ...position, width: Number(style?.width), height: Number(style?.height) };
    const nextViewport = moveNextToPanel(viewport, box, measurePanel());
    if (nextViewport !== viewport) void flow.setViewport(nextViewport);
  }, [layout, selectedId, anchor, flow]);
}

function Hub({ data }: NodeProps<MetroStation>) {
  return (
    <div className="metro-hub">
      <span className="metro-hub__label">
        <span className="metro-hub__name">{data.name}</span>
        <span className="metro-hub__count">
          {data.actionCount} {data.actionCount === 1 ? 'feature' : 'features'}
        </span>
      </span>
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}

function UnreachedCard({ data }: NodeProps<MetroStation>) {
  return (
    <div className="metro-unreached">
      <span className="metro-unreached__name">{data.name}</span>
      <span className="metro-unreached__summary">{data.summary}</span>
      {data.tags.length > 0 && (
        <span className="metro-station__meta">
          <FeatureTags tags={data.tags} />
        </span>
      )}
    </div>
  );
}

function Station({ data }: NodeProps<MetroStation>) {
  return (
    <div className={`metro-station metro-station--${data.kind} ${formatLineClass(data.line)}`}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <StationSymbol data={data} x={SYMBOL_X} />
      <span className="metro-station__label" style={{ left: data.labelLeft, width: data.labelWidth }}>
        <span className="metro-station__name">{data.name}</span>
        {(data.tags.length > 0 || data.actionCount > 0) && (
          <span className="metro-station__meta">
            <FeatureTags tags={data.tags} />
            {data.actionCount > 0 && (
              <span className="metro-station__actions">
                {formatActionCount(data.actionCount)} {data.isExpanded ? '▾' : '▸'}
              </span>
            )}
          </span>
        )}
      </span>
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}

// A pipe. On the route to the selected station, the pipe keeps its color and gets an orange casing.
function Pipe({ data, id }: EdgeProps<MetroPipe>) {
  if (!data) return null;
  const path = formatPipePath(data.points);
  return (
    <g className={`metro-pipe ${formatLineClass(data.line)}${data.isBranch ? ' metro-pipe--branch' : ''}`}>
      <path className="metro-pipe__casing" d={path} />
      <path className="metro-pipe__gap" d={path} />
      <path className="react-flow__edge-path" id={id} d={path} />
    </g>
  );
}

/** The classes of a station node: its kind for the glows, the selection, the amber pulse of the live changes (S30). */
function formatStationClassName({ data }: MetroStation, isSelected: boolean): string {
  return [
    'metro-node',
    `metro-node--${data.kind}`,
    data.feature?.change !== undefined && 'metro-node--marked',
    isSelected && 'metro-node--selected',
    data.feature?.editedFiles !== undefined && 'metro-node--edited',
  ]
    .filter(Boolean)
    .join(' ');
}

/** Shows the map at the zoom 1 from its hub, at the top left: the user scrolls to the other lines. */
function showMapFromHub(flow: ReactFlowInstance<MetroStation, MetroPipe>, _view: unknown, duration: number): void {
  const hub = flow.getNode(APP_CARD_ID);
  if (!hub) return;
  const x = VIEW_MARGIN - hub.position.x;
  const y = VIEW_MARGIN + HUB_NAME_HEIGHT - hub.position.y;
  void flow.setViewport({ x, y, zoom: 1 }, { duration });
}
