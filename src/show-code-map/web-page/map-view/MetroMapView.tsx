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
import { FeatureTags } from './FeatureTags.tsx';
import { FeatureTreeList } from './FeatureTreeList.tsx';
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
  type MetroStationData,
  SYMBOL_X,
} from './layout-metro-map.ts';
import type { FeatureListItem } from './list-features.ts';
import type { FitRequest } from './MapView.tsx';
import { useFeatureView } from './use-feature-view.ts';
import { NARROW_SCREEN, useMediaQuery } from './use-media-query.ts';

interface Props {
  layout: MetroMapLayout;
  /** The features of the map, for the list of a narrow screen. */
  features: readonly FeatureListItem[];
  repoName: string;
  expandedIds: ReadonlySet<string>;
  selectedId: string | undefined;
  /** The violet light of the searches of the agents, by the id of a feature (S31b). */
  searchLights: ReadonlyMap<string, SearchLight>;
  /** The station that stays at the same place on the screen when the layout changes: the clicked one. */
  anchor?: string | undefined;
  /** Move the view to these stations after this layout. */
  fit?: FitRequest | undefined;
  /** A click on a station, or Enter or Space on it: select the feature, and open or close its branch. */
  onStationSelect: (featureId: string) => void;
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
};
const PIPE_TYPES = { pipe: Pipe };

/** The space between the edge of the view and the hub, and above the hub for its name. */
const VIEW_MARGIN = 24;
const HUB_NAME_HEIGHT = 48;
/** The space between the panel of the selected feature and a station that the view moves next to it. */
const PANEL_SPACE = 12;

// The theme «Experimental» (S37a): the features as a metro map. The app is the hub, a top feature is a
// line, its actions are the stations, and an action with actions is an interchange. The view opens at
// the zoom 1, and the wheel scrolls it. Below 640 px, the map is the list of «Feature tree» (S37b).
export function MetroMapView(props: Props) {
  const isNarrow = useMediaQuery(NARROW_SCREEN);
  return isNarrow ? <FeatureTreeList {...props} onCardSelect={props.onStationSelect} /> : <MetroMapCanvas {...props} />;
}

function MetroMapCanvas({ layout, selectedId, searchLights, anchor, fit, onStationSelect }: Props) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const id = (event.target as HTMLElement).closest('.react-flow__node')?.getAttribute('data-id');
    if (!id || id === APP_CARD_ID) return;
    event.preventDefault();
    onStationSelect(id);
  };
  return (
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
      onNodeClick={(_event, station: MetroStation) => {
        if (station.id !== APP_CARD_ID) onStationSelect(station.id);
      }}
      onKeyDown={onKeyDown}
    >
      <Controls showInteractive={false} />
      <MetroMapSync layout={layout} selectedId={selectedId} searchLights={searchLights} anchor={anchor} fit={fit} />
    </ReactFlow>
  );
}

// Gives the stations and the pipes to React Flow: the marks of each station, and the route to the
// selected one.
function MetroMapSync({
  layout,
  selectedId,
  searchLights,
  anchor,
  fit,
}: Pick<Props, 'layout' | 'selectedId' | 'searchLights' | 'anchor' | 'fit'>) {
  const nodes = useMemo(
    (): MetroStation[] =>
      layout.nodes.map((station) => ({
        ...station,
        // The stations are above the lit pipes (`zIndex` 1).
        zIndex: 2,
        className: `${formatStationClassName(station, station.id === selectedId)}${formatSearchLightClass(searchLights.get(station.id))}`,
        ariaLabel: formatStationLabel(station.data),
        ...(station.data.actionCount > 0 && station.data.kind !== 'hub'
          ? { domAttributes: { 'aria-expanded': station.data.isExpanded } }
          : {}),
      })),
    [layout, selectedId, searchLights],
  );
  const edges = useMemo((): MetroPipe[] => {
    const route = findPipeRoute(layout.edges, selectedId);
    return layout.edges.map((pipe) => {
      const isOnRoute = route.has(pipe.id);
      return { ...pipe, className: isOnRoute ? 'metro-pipe--lit' : undefined, zIndex: isOnRoute ? 1 : 0 };
    });
  }, [layout, selectedId]);
  useFeatureView({ nodes, edges, anchor, fit, showAll: showMapFromHub });
  useStationNextToPanel(layout, selectedId, anchor);
  return null;
}

// A click selects a station, and the panel opens over the map. When the panel covers the station, the
// view moves to the left edge of the space next to the panel.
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
    // A fit request of the search moves the view itself.
    if (!isNewSelection || !station || anchor !== selectedId) return;
    const canvas = document.querySelector('.metro-map')?.getBoundingClientRect();
    const panel = document.querySelector('.feature-panel')?.getBoundingClientRect();
    if (!canvas || !panel) return;
    const viewport = flow.getViewport();
    const left = canvas.left + viewport.x + station.position.x * viewport.zoom;
    const top = canvas.top + viewport.y + station.position.y * viewport.zoom;
    const height = Number(station.style?.height) * viewport.zoom;
    const width = Number(station.style?.width) * viewport.zoom;
    const isCovered = left < panel.right && panel.left < left + width && top < panel.bottom && panel.top < top + height;
    if (!isCovered) return;
    void flow.setViewport({ ...viewport, x: viewport.x + panel.right + PANEL_SPACE - left });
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

function Station({ data }: NodeProps<MetroStation>) {
  return (
    <div className={`metro-station metro-station--${data.kind} ${formatLineClass(data.line)}`}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <StationSymbol data={data} />
      <span className="metro-station__label" style={{ left: data.labelLeft, width: data.labelWidth }}>
        <span className="metro-station__name" title={data.name}>
          {data.name}
        </span>
        {(data.tags.length > 0 || data.actionCount > 0) && (
          <span className="metro-station__meta">
            <FeatureTags feature={data.feature} />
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

function StationSymbol({ data }: { data: MetroStationData }) {
  const change = data.feature?.change;
  return (
    <span className={`metro-symbol${change ? ` metro-symbol--${change}` : ''}`} style={{ left: SYMBOL_X }}>
      {data.kind === 'head' && data.line}
      {data.kind === 'interchange' && <span className="metro-symbol__dot" />}
      {data.kind === 'interchange' && data.isExpanded && (
        <span className="metro-symbol__dot metro-symbol__dot--branch" />
      )}
    </span>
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
