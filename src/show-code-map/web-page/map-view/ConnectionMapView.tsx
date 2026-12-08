import {
  Controls,
  type EdgeProps,
  Handle,
  type Node,
  type NodeProps,
  Position,
  ReactFlow,
  type Edge as ReactFlowEdge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { type KeyboardEvent, type MouseEvent, useMemo, useRef, useState } from 'react';
import { ConnectionMapList } from './ConnectionMapList.tsx';
import {
  type ConnectionStation,
  formatCount,
  formatStationName,
  layoutConnectionMap,
} from './layout-connection-map.ts';
import { formatLineClass } from './layout-metro-map.ts';
import type { CodeConnections } from './list-module-connections.ts';
import { NARROW_SCREEN, useMediaQuery } from './use-media-query.ts';

export interface ConnectionMapProps {
  /** The modules, or the files of the opened module with the modules around them. */
  connections: CodeConnections;
  /** The stations of the first column: the module of the entry file. */
  startPaths: readonly string[];
  /** The module whose files the map shows. Absent: the map shows the modules. */
  openedModule: string | undefined;
  /** The stations that hold code of the selected feature. */
  markedPaths: ReadonlySet<string>;
  /** The names of the features, by their ids: the tooltip names the features of a station. */
  featureNames: ReadonlyMap<string, string>;
  /** A click on a module: the map shows its files. */
  onModuleOpen: (path: string) => void;
  /** The button «← Modules»: the map shows the modules again. */
  onModulesShow: () => void;
}

/** The data of a station for React Flow. */
interface StationData extends Record<string, unknown> {
  station: ConnectionStation;
  isMarked: boolean;
  /** A click opens the module of the station. */
  isOpenable: boolean;
  name: string;
}

interface PipeData extends Record<string, unknown> {
  path: string;
  labelX: number;
  labelY: number;
  callCount: number;
  width: number;
  isCycle: boolean;
  isLit: boolean;
  line: number;
}

type StationNode = Node<StationData>;
type PipeEdge = ReactFlowEdge<PipeData>;

/** The box of a station: the symbol is at the top in the middle, and the label is below it. */
const STATION_WIDTH = 220;
const STATION_HEIGHT = 70;
const SYMBOL_TOP = 12;
/** The view opens at the zoom 1 with the first station at the top left, as «Feature tree»: the wheel scrolls it. */
const START_VIEWPORT = { x: STATION_WIDTH / 2 + 24, y: 48, zoom: 1 };
/** The most features that a tooltip names. */
const MAX_NAMED_FEATURES = 5;

const STATION_TYPES = { station: ConnectionStationBox };
const PIPE_TYPES = { pipe: ConnectionPipeCurve };

// The theme «Code connections» (S74b): the modules of the code as a metro map in the style of «Feature tree». A
// module is a station with its own line color, and a pipe is a metro curve with its call count. A click on a module
// shows its files; the modules around them are grey. At 640 px or less, the map is a list.
export function ConnectionMapView(props: ConnectionMapProps) {
  const isNarrow = useMediaQuery(NARROW_SCREEN);
  const { openedModule, connections, onModulesShow } = props;
  return (
    <div className="connection-map">
      {openedModule !== undefined && (
        <div className="connection-map__bar">
          <button type="button" className="page-button" onClick={onModulesShow}>
            ← Modules
          </button>
          <span className="connection-map__title">
            {openedModule} · {formatCount(connections.parts.filter((part) => !part.isOutside).length, 'file')}
          </span>
        </div>
      )}
      {isNarrow ? <ConnectionMapList {...props} /> : <ConnectionMapCanvas key={openedModule ?? ''} {...props} />}
    </div>
  );
}

interface HoveredStation {
  station: ConnectionStation;
  left: number;
  top: number;
}

function ConnectionMapCanvas({
  connections,
  startPaths,
  openedModule,
  markedPaths,
  featureNames,
  onModuleOpen,
}: ConnectionMapProps) {
  const layout = useMemo(() => layoutConnectionMap(connections, startPaths), [connections, startPaths]);
  const nodes = useMemo(
    (): StationNode[] =>
      layout.stations.map((station) => {
        const isOpenable = openedModule === undefined || station.part.isOutside === true;
        return {
          id: station.part.path,
          type: 'station',
          position: { x: station.x - STATION_WIDTH / 2, y: station.y - SYMBOL_TOP },
          style: { width: STATION_WIDTH, height: STATION_HEIGHT },
          data: {
            station,
            isMarked: markedPaths.has(station.part.path),
            isOpenable,
            name: formatStationName(station.part.path, openedModule),
          },
          className: `connection-node${isOpenable ? ' connection-node--openable' : ''}`,
          ariaLabel: `${describeStation(station, featureNames)}${isOpenable ? '. Press Enter to show its files.' : ''}`,
          zIndex: 2,
        };
      }),
    [layout, openedModule, markedPaths, featureNames],
  );
  const edges = useMemo(
    (): PipeEdge[] =>
      layout.pipes.map((pipe) => {
        const isLit = markedPaths.has(pipe.from) && markedPaths.has(pipe.to);
        return {
          id: pipe.id,
          source: pipe.from,
          target: pipe.to,
          type: 'pipe',
          zIndex: isLit ? 1 : 0,
          data: {
            path: pipe.path,
            labelX: pipe.labelPoint[0],
            labelY: pipe.labelPoint[1],
            callCount: pipe.callCount,
            width: pipe.width,
            isCycle: pipe.isCycle,
            isLit,
            line: pipe.line,
          },
        };
      }),
    [layout, markedPaths],
  );
  const wrapper = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<HoveredStation | undefined>();
  const onStationEnter = (event: MouseEvent, node: StationNode): void => {
    const element = (event.target as Element).closest('.react-flow__node');
    const area = wrapper.current?.getBoundingClientRect();
    if (!element || !area) return;
    const box = element.getBoundingClientRect();
    setHovered({ station: node.data.station, left: box.right - area.left + 8, top: box.top - area.top });
  };
  const openStation = (node: StationNode | undefined): void => {
    if (node?.data.isOpenable) onModuleOpen(node.id);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const id = (event.target as HTMLElement).closest('.react-flow__node')?.getAttribute('data-id');
    const node = nodes.find((station) => station.id === id);
    if (!node) return;
    event.preventDefault();
    openStation(node);
  };
  return (
    <div className="connection-map__canvas" ref={wrapper}>
      <ReactFlow
        className="metro-map connection-map__flow"
        nodes={nodes}
        edges={edges}
        nodeTypes={STATION_TYPES}
        edgeTypes={PIPE_TYPES}
        nodesConnectable={false}
        nodesDraggable={false}
        deleteKeyCode={null}
        edgesFocusable={false}
        panOnScroll
        zoomOnScroll={false}
        minZoom={0.2}
        defaultViewport={START_VIEWPORT}
        onNodeClick={(_event, node) => openStation(node)}
        onNodeMouseEnter={onStationEnter}
        onNodeMouseLeave={() => setHovered(undefined)}
        onMoveStart={() => setHovered(undefined)}
        onKeyDown={onKeyDown}
      >
        <Controls showInteractive={false} />
      </ReactFlow>
      {hovered && <StationTooltip hovered={hovered} featureNames={featureNames} />}
    </div>
  );
}

function ConnectionStationBox({ data }: NodeProps<StationNode>) {
  const { station, isMarked, name } = data;
  const { part } = station;
  return (
    <div
      className={`connection-station ${part.isOutside ? 'connection-station--outside' : formatLineClass(station.line)}${isMarked ? ' connection-station--marked' : ''}`}
    >
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <span className="connection-station__symbol" />
      <span className="connection-station__label">
        <span className="connection-station__name">{name}</span>
        <span className="connection-station__count">{formatCount(part.files.length, 'file')}</span>
      </span>
      <Handle type="source" position={Position.Top} isConnectable={false} />
    </div>
  );
}

// A pipe: a metro curve in the color of the caller, with its call count in the middle. A pipe of a cycle is dashed.
function ConnectionPipeCurve({ data, id }: EdgeProps<PipeEdge>) {
  if (!data) return null;
  const label = String(data.callCount);
  const labelWidth = 10 + label.length * 7;
  return (
    <g
      className={`connection-pipe ${formatLineClass(data.line)}${data.isCycle ? ' connection-pipe--cycle' : ''}${data.isLit ? ' connection-pipe--lit' : ''}`}
    >
      {data.isLit && <path className="connection-pipe__casing" d={data.path} style={{ strokeWidth: data.width + 6 }} />}
      <path className="connection-pipe__line" id={id} d={data.path} style={{ strokeWidth: data.width }} />
      <g className="connection-pipe__count" transform={`translate(${data.labelX} ${data.labelY})`}>
        <rect x={-labelWidth / 2} y={-9} width={labelWidth} height={18} rx={9} />
        <text textAnchor="middle" dominantBaseline="central">
          {label}
        </text>
      </g>
    </g>
  );
}

function StationTooltip({
  hovered,
  featureNames,
}: {
  hovered: HoveredStation;
  featureNames: ReadonlyMap<string, string>;
}) {
  const { station, left, top } = hovered;
  const names = listFeatureNames(station, featureNames);
  return (
    <div className="feature-tooltip connection-tooltip" role="tooltip" style={{ left, top }}>
      <strong className="connection-tooltip__path">{station.part.path}</strong>
      <span>{formatCount(station.part.files.length, 'file')}</span>
      <span>
        Calls in {station.callsIn} / out {station.callsOut}
      </span>
      {names.length > 0 && (
        <span className="connection-tooltip__features">
          Features: {names.slice(0, MAX_NAMED_FEATURES).join(', ')}
          {names.length > MAX_NAMED_FEATURES && ` and ${names.length - MAX_NAMED_FEATURES} more`}
        </span>
      )}
    </div>
  );
}

function listFeatureNames(station: ConnectionStation, featureNames: ReadonlyMap<string, string>): string[] {
  return station.part.featureIds.flatMap((id) => {
    const name = featureNames.get(id);
    return name === undefined ? [] : [name];
  });
}

/** The text of a station for a screen reader: the tooltip in one line. */
function describeStation(station: ConnectionStation, featureNames: ReadonlyMap<string, string>): string {
  const names = listFeatureNames(station, featureNames);
  return [
    station.part.path,
    formatCount(station.part.files.length, 'file'),
    `calls in ${station.callsIn}, out ${station.callsOut}`,
    names.length > 0 ? `features: ${names.slice(0, MAX_NAMED_FEATURES).join(', ')}` : undefined,
  ]
    .filter(Boolean)
    .join(', ');
}
