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
import { createContext, type KeyboardEvent, useContext, useEffect, useMemo, useRef } from 'react';
import { UNREACHED_ID, type UnreachedItem } from './add-unreached-branch.ts';
import { FeatureTags } from './FeatureTags.tsx';
import { FeatureTooltip } from './FeatureTooltip.tsx';
import type { SearchLight } from './find-search-lights.ts';
import { formatSearchLightClass } from './find-searched-features.ts';
import {
  FEATURE_WORDS,
  findPipeRoute,
  formatHubCount,
  formatLineClass,
  formatPipePath,
  formatStationLabel,
  type MetroMapLayout,
  type MetroPipe,
  type MetroStation,
  type MetroStationNode,
  type MetroWords,
  SYMBOL_X,
} from './layout-metro-map.ts';
import { formatActionCount } from './list-feature-tags.ts';
import type { TooltipItem } from './list-features.ts';
import { MetroMapList } from './MetroMapList.tsx';
import { type MarkedBranch, markBranchStation } from './mark-feature-branch.ts';
import { measurePanel } from './measure-panel.ts';
import { moveNextToPanel } from './move-next-to-panel.ts';
import { SIDES_NEXT_FIRST } from './place-feature-tooltip.ts';
import { StationSymbol } from './StationSymbol.tsx';
import { type FitRequest, useFeatureView } from './use-feature-view.ts';
import { useHoveredFeature } from './use-hovered-feature.ts';
import { NARROW_SCREEN, useMediaQuery } from './use-media-query.ts';

interface Props {
  layout: MetroMapLayout;
  /** The tree of the stations, for the list of a narrow screen: the features, or the functions (S71b). */
  stations: readonly MetroStationNode[];
  hubName: string;
  /** The words of the counts: features and actions, or calls (S71b). */
  words: MetroWords;
  expandedIds: ReadonlySet<string>;
  selectedId: string | undefined;
  /** «Code calls»: the branch of the selected feature and the code that it also uses get their marks (S72). */
  branch?: MarkedBranch | undefined;
  /** The violet light of the searches of the agents, by the id of a station (S31b). */
  searchLights: ReadonlyMap<string, SearchLight>;
  /** The station that stays at the same place on the screen when the layout changes: the clicked one. */
  anchor?: string | undefined;
  /** Move the view to these stations after this layout. */
  fit?: FitRequest | undefined;
  /** The stations with a tooltip: the features, the functions of the code, and «Not reached» with edits. */
  tooltipItems: readonly TooltipItem[];
  /** The functions that no code reaches: their card (S40c). Absent: no card. */
  unreachedItem: UnreachedItem | undefined;
  /** A click on a station, or Enter or Space on it: select the station, and open or close its branch. */
  onStationSelect: (stationId: string) => void;
  /** A click on the card of the functions that no code reaches. Absent: the card is not a button. */
  onUnreachedSelect?: (() => void) | undefined;
}

/** The words of the counts for the stations that React Flow draws: a node gets only its data. */
const WordsContext = createContext<MetroWords>(FEATURE_WORDS);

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

// The themes «Feature tree» (S37a, S55) and «Code calls» (S71b) as a metro map. The app or the entry of the code is
// the hub, a top feature or function is a line, its actions or calls are the stations, and a station with actions is
// an interchange. The view opens at the zoom 1, and the wheel scrolls it. At 640 px or less, the map is a list (S37b).
export function MetroMapView(props: Props) {
  const isNarrow = useMediaQuery(NARROW_SCREEN);
  return isNarrow ? <MetroMapList {...props} /> : <MetroMapCanvas {...props} />;
}

function MetroMapCanvas({
  layout,
  words,
  tooltipItems,
  selectedId,
  branch,
  searchLights,
  anchor,
  fit,
  onStationSelect,
  onUnreachedSelect,
}: Props) {
  const { hovered, hoverHandlers, tooltipHandlers } = useHoveredFeature(tooltipItems, layout, selectedId);
  // The hub has the id of the entry node in «Code calls»: its kind tells it (S71b).
  const isActive = (id: string): boolean => {
    const kind = layout.nodes.find((node) => node.id === id)?.data.kind;
    return kind !== undefined && kind !== 'hub' && (kind !== 'unreached' || onUnreachedSelect !== undefined);
  };
  const onStationActivate = (id: string): void => {
    if (!isActive(id)) return;
    if (id === UNREACHED_ID) onUnreachedSelect?.();
    else onStationSelect(id);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const id = (event.target as HTMLElement).closest('.react-flow__node')?.getAttribute('data-id');
    if (!id || !isActive(id)) return;
    event.preventDefault();
    onStationActivate(id);
  };
  return (
    <WordsContext.Provider value={words}>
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
          words={words}
          selectedId={selectedId}
          branch={branch}
          searchLights={searchLights}
          anchor={anchor}
          fit={fit}
          isUnreachedActive={onUnreachedSelect !== undefined}
        />
      </ReactFlow>
      <FeatureTooltip hovered={hovered} sides={SIDES_NEXT_FIRST} handlers={tooltipHandlers} />
    </WordsContext.Provider>
  );
}

// Gives the stations and the pipes to React Flow: the marks of each station, and the route to the
// selected one. In «Code calls», the stations of the branch of the selected feature and of its shared code (S72).
function MetroMapSync({
  layout,
  words,
  selectedId,
  branch,
  searchLights,
  anchor,
  fit,
  isUnreachedActive,
}: Pick<Props, 'layout' | 'words' | 'selectedId' | 'branch' | 'searchLights' | 'anchor' | 'fit'> & {
  isUnreachedActive: boolean;
}) {
  const nodes = useMemo(
    (): MetroStation[] =>
      layout.nodes.map((station) => {
        const mark = station.data.kind === 'hub' ? undefined : markBranchStation(branch, station.id);
        return {
          ...station,
          // The stations are above the lit pipes (`zIndex` 1).
          zIndex: 2,
          className: `${formatStationClassName(station, station.id === selectedId)}${mark ? ` ${mark.nodeClass}` : ''}${formatSearchLightClass(searchLights.get(station.id))}`,
          // The card «Not reached» of «Code calls» does nothing on Enter: its label tells only what it counts.
          ariaLabel:
            station.data.kind === 'unreached' && !isUnreachedActive
              ? `${station.data.name}, ${station.data.summary ?? ''}`
              : `${formatStationLabel(station.data, words)}${mark?.label ?? ''}`,
          ...(station.data.actionCount > 0 && station.data.kind !== 'hub'
            ? { domAttributes: { 'aria-expanded': station.data.isExpanded } }
            : {}),
        };
      }),
    [layout, words, selectedId, branch, searchLights, isUnreachedActive],
  );
  // The route from the hub to the selected station is lit. In «Code calls», the pipe to each station of the branch is
  // lit too, and the pipe to the shared code has a dashed casing (S72).
  const edges = useMemo((): MetroPipe[] => {
    const route = findPipeRoute(layout.edges, selectedId);
    return layout.edges.map((pipe) => {
      const className = route.has(pipe.id) ? 'metro-pipe--lit' : markBranchStation(branch, pipe.target)?.pipeClass;
      return { ...pipe, className, zIndex: className ? 1 : 0 };
    });
  }, [layout, selectedId, branch]);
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
  const words = useContext(WordsContext);
  return (
    <div className="metro-hub">
      <span className="metro-hub__label">
        <span className="metro-hub__name">{data.name}</span>
        <span className="metro-hub__count">{formatHubCount(data.actionCount, words)}</span>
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
  const words = useContext(WordsContext);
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
                {formatActionCount(data.actionCount, words.action)} {data.isExpanded ? '▾' : '▸'}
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
  const hub = flow.getNodes().find((node) => node.type === 'hub');
  if (!hub) return;
  const x = VIEW_MARGIN - hub.position.x;
  const y = VIEW_MARGIN + HUB_NAME_HEIGHT - hub.position.y;
  void flow.setViewport({ x, y, zoom: 1 }, { duration });
}
