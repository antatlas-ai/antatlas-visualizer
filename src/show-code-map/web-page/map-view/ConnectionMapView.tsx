import {
  Controls,
  type EdgeProps,
  Handle,
  type Node,
  type NodeProps,
  Position,
  ReactFlow,
  type Edge as ReactFlowEdge,
  ViewportPortal,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { type FocusEvent, type KeyboardEvent, type MouseEvent, useMemo, useRef, useState } from 'react';
import { ConnectionMapList } from './ConnectionMapList.tsx';
import {
  type ConnectionStation,
  findBandTitle,
  formatCount,
  formatStationName,
  layoutConnectionMap,
  STATION_HEIGHT,
  STATION_WIDTH,
  type StationRole,
} from './layout-connection-map.ts';
import type { CodeConnections } from './list-module-connections.ts';
import { NARROW_SCREEN, useMediaQuery } from './use-media-query.ts';

export interface ConnectionMapProps {
  /** The modules, or the files of the opened module with the modules around them. */
  connections: CodeConnections;
  /** The entry files and their modules: the band «Entry». */
  startPaths: readonly string[];
  /** The roles of the modules: the outside modules of an opened module keep them. */
  moduleRoles: ReadonlyMap<string, StationRole> | undefined;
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

/** The place of a station in the focus: the focused station, a station next to it, or another station. */
type StationFocus = 'focused' | 'near' | 'faded' | undefined;
/** The place of a pipe in the focus: a pipe in to the focused station, a pipe out of it, or another pipe. */
type PipeFocus = 'in' | 'out' | 'faded' | undefined;

/** The data of a station for React Flow. */
interface StationData extends Record<string, unknown> {
  station: ConnectionStation;
  isMarked: boolean;
  /** A click opens the module of the station. */
  isOpenable: boolean;
  name: string;
  focus: StationFocus;
}

interface PipeData extends Record<string, unknown> {
  path: string;
  labelX: number;
  labelY: number;
  callCount: number;
  width: number;
  isMain: boolean;
  isCycle: boolean;
  isLit: boolean;
  focus: PipeFocus;
}

type StationNode = Node<StationData>;
type PipeEdge = ReactFlowEdge<PipeData>;

/** The view opens at the zoom 1 with the top left of the map in view, as «Feature tree»: the wheel scrolls it. */
const START_VIEWPORT = { x: 24, y: 24, zoom: 1 };
/** The most features that a tooltip names. */
const MAX_NAMED_FEATURES = 5;
/** The name of a role in a sentence. */
const ROLE_WORDS: Record<StationRole, string> = { entry: 'entry', feature: 'features', shared: 'shared code' };

const STATION_TYPES = { station: ConnectionStationBox };
const PIPE_TYPES = { pipe: ConnectionPipeCurve };

// The theme «Code connections» (S74c): the modules of the code in three bands — «Entry», «Features», «Shared code».
// A pipe from a feature to a feature is the main signal, in the accent color with its call count. A pipe to the
// shared code is thin and grey. The colors of a station show only on focus: a hover, a click or the keyboard focus.
// A click on a module shows its files; the modules around them are grey. At 640 px or less, the map is a list.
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
  moduleRoles,
  openedModule,
  markedPaths,
  featureNames,
  onModuleOpen,
}: ConnectionMapProps) {
  const layout = useMemo(
    () => layoutConnectionMap(connections, startPaths, moduleRoles),
    [connections, startPaths, moduleRoles],
  );
  const wrapper = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<HoveredStation | undefined>();
  const [keyboardPath, setKeyboardPath] = useState<string | undefined>();
  const [clickedPath, setClickedPath] = useState<string | undefined>();
  const focusedPath = hovered?.station.part.path ?? keyboardPath ?? clickedPath;
  // All calls, not only the drawn pipes: the map does not draw the pipes from the entry, but its modules are near it.
  const nearPaths = useMemo(() => {
    const paths = new Set<string>();
    for (const { from, to } of connections.connections) {
      if (from === focusedPath) paths.add(to);
      if (to === focusedPath) paths.add(from);
    }
    return paths;
  }, [connections, focusedPath]);
  const nodes = useMemo(
    (): StationNode[] =>
      layout.stations.map((station) => {
        const { path } = station.part;
        const isOpenable = openedModule === undefined || station.part.isOutside === true;
        return {
          id: path,
          type: 'station',
          position: { x: station.x - STATION_WIDTH / 2, y: station.y - STATION_HEIGHT / 2 },
          style: { width: STATION_WIDTH, height: STATION_HEIGHT },
          // Each focus change makes new node objects. Without `measured`, React Flow hides each node until it
          // measures it again: the pointer leaves the hidden box, the focus goes, and the map flickers (fix).
          measured: { width: STATION_WIDTH, height: STATION_HEIGHT },
          data: {
            station,
            isMarked: markedPaths.has(path),
            isOpenable,
            name: formatStationName(path, openedModule),
            focus: findStationFocus(path, focusedPath, nearPaths),
          },
          className: `connection-node${isOpenable ? ' connection-node--openable' : ''}`,
          ariaLabel: `${describeStation(station, featureNames)}${isOpenable ? '. Press Enter to show its files.' : ''}`,
          zIndex: 2,
        };
      }),
    [layout, openedModule, markedPaths, featureNames, focusedPath, nearPaths],
  );
  const edges = useMemo(
    (): PipeEdge[] =>
      layout.pipes.map((pipe) => {
        const isLit = markedPaths.has(pipe.from) && markedPaths.has(pipe.to);
        const focus = findPipeFocus(pipe.from, pipe.to, focusedPath);
        return {
          id: pipe.id,
          source: pipe.from,
          target: pipe.to,
          type: 'pipe',
          zIndex: focus === 'in' || focus === 'out' ? 1 : 0,
          data: {
            path: pipe.path,
            labelX: pipe.labelPoint[0],
            labelY: pipe.labelPoint[1],
            callCount: pipe.callCount,
            width: pipe.width,
            isMain: pipe.isMain,
            isCycle: pipe.isCycle,
            isLit,
            focus,
          },
        };
      }),
    [layout, markedPaths, focusedPath],
  );
  const onStationEnter = (event: MouseEvent, node: StationNode): void => {
    const element = (event.target as Element).closest('.react-flow__node');
    const area = wrapper.current?.getBoundingClientRect();
    if (!element || !area) return;
    const box = element.getBoundingClientRect();
    setHovered({ station: node.data.station, left: box.right - area.left + 8, top: box.top - area.top });
  };
  const openStation = (node: StationNode | undefined): void => {
    if (!node) return;
    if (node.data.isOpenable) onModuleOpen(node.id);
    else setClickedPath((path) => (path === node.id ? undefined : node.id));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const id = (event.target as HTMLElement).closest('.react-flow__node')?.getAttribute('data-id');
    const node = nodes.find((station) => station.id === id);
    if (!node) return;
    event.preventDefault();
    openStation(node);
  };
  const onFocusChange = (event: FocusEvent<HTMLDivElement>): void => {
    const element = event.target instanceof HTMLElement ? event.target : undefined;
    const id = element?.classList.contains('react-flow__node') ? element.getAttribute('data-id') : null;
    setKeyboardPath(event.type === 'focus' && id !== null ? id : undefined);
  };
  return (
    <div className="connection-map__canvas" ref={wrapper}>
      <ReactFlow
        className="metro-map connection-map__flow"
        onFocus={onFocusChange}
        onBlur={onFocusChange}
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
        onPaneClick={() => setClickedPath(undefined)}
        onNodeMouseEnter={onStationEnter}
        onNodeMouseLeave={() => setHovered(undefined)}
        onMoveStart={() => setHovered(undefined)}
        onKeyDown={onKeyDown}
      >
        <ViewportPortal>
          {layout.bands.map(({ role, title, top, height }) => (
            <div
              key={role}
              className={`connection-band connection-band--${role}`}
              style={{ top, height, width: layout.width + 32 }}
              aria-hidden="true"
            >
              <span className="connection-band__title">{title}</span>
            </div>
          ))}
        </ViewportPortal>
        <Controls showInteractive={false} />
      </ReactFlow>
      {hovered && <StationTooltip hovered={hovered} featureNames={featureNames} />}
    </div>
  );
}

function findStationFocus(path: string, focusedPath: string | undefined, nearPaths: ReadonlySet<string>): StationFocus {
  if (focusedPath === undefined) return undefined;
  if (path === focusedPath) return 'focused';
  return nearPaths.has(path) ? 'near' : 'faded';
}

function findPipeFocus(from: string, to: string, focusedPath: string | undefined): PipeFocus {
  if (focusedPath === undefined) return undefined;
  if (to === focusedPath) return 'in';
  return from === focusedPath ? 'out' : 'faded';
}

function ConnectionStationBox({ data }: NodeProps<StationNode>) {
  const { station, isMarked, name, focus } = data;
  const { part } = station;
  return (
    <div
      className={`connection-station connection-station--${station.role}${part.isOutside ? ' connection-station--outside' : ''}${isMarked ? ' connection-station--marked' : ''}${focus ? ` connection-station--${focus}` : ''}`}
    >
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <span className="connection-station__name">
        {station.entryCalls > 0 && (
          <span className="connection-station__entry" aria-hidden="true">
            ▶{' '}
          </span>
        )}
        {name}
      </span>
      <span className="connection-station__count">
        {formatCount(part.files.length, 'file')} · {formatCount(part.featureIds.length, 'feature')}
      </span>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </div>
  );
}

// A pipe: a curve from the edge of the caller box to the edge of the called box. A main pipe shows its call count;
// another pipe shows it only on focus. A pipe of a cycle is dashed.
function ConnectionPipeCurve({ data, id }: EdgeProps<PipeEdge>) {
  if (!data) return null;
  const label = String(data.callCount);
  const labelWidth = 10 + label.length * 7;
  const isCountShown = data.focus === 'in' || data.focus === 'out' || (data.isMain && data.focus === undefined);
  return (
    <g
      className={`connection-pipe ${data.isMain ? 'connection-pipe--main' : 'connection-pipe--quiet'}${data.isCycle ? ' connection-pipe--cycle' : ''}${data.isLit ? ' connection-pipe--lit' : ''}${data.focus ? ` connection-pipe--${data.focus}` : ''}`}
    >
      {data.isLit && <path className="connection-pipe__casing" d={data.path} style={{ strokeWidth: data.width + 6 }} />}
      <path className="connection-pipe__line" id={id} d={data.path} style={{ strokeWidth: data.width }} />
      {isCountShown && (
        <g className="connection-pipe__count" transform={`translate(${data.labelX} ${data.labelY})`}>
          <rect x={-labelWidth / 2} y={-9} width={labelWidth} height={18} rx={9} />
          <text textAnchor="middle" dominantBaseline="central">
            {label}
          </text>
        </g>
      )}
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
      <span>
        {formatCount(station.part.files.length, 'file')} · band «{findBandTitle(station.role)}»
      </span>
      <span>
        Calls in {station.callsIn} / out {station.callsOut}
      </span>
      {station.entryCalls > 0 && <span>▶ The entry calls it {formatCount(station.entryCalls, 'time')}</span>}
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
    ROLE_WORDS[station.role],
    formatCount(station.part.files.length, 'file'),
    `calls in ${station.callsIn}, out ${station.callsOut}`,
    station.entryCalls > 0 ? `the entry calls it ${formatCount(station.entryCalls, 'time')}` : undefined,
    names.length > 0 ? `features: ${names.slice(0, MAX_NAMED_FEATURES).join(', ')}` : undefined,
  ]
    .filter(Boolean)
    .join(', ');
}
