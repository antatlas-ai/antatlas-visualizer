import { useMemo } from 'react';
import type { ConnectionMapProps } from './ConnectionMapView.tsx';
import { formatCount, formatStationName, layoutConnectionMap } from './layout-connection-map.ts';
import { formatLineClass } from './layout-metro-map.ts';

// The theme «Code connections» on a narrow screen (S74b): the stations as a list, in the order of the columns of
// the map. Each station has a row for each station that it calls: «→ module · N calls». A module is a button: a
// click shows its files.
export function ConnectionMapList({
  connections,
  startPaths,
  openedModule,
  markedPaths,
  onModuleOpen,
}: ConnectionMapProps) {
  const stations = useMemo(() => {
    const { stations: laidOut } = layoutConnectionMap(connections, startPaths);
    return [...laidOut].sort((first, second) => first.column - second.column || first.row - second.row);
  }, [connections, startPaths]);
  return (
    <ul className="connection-list" aria-label={openedModule === undefined ? 'Modules' : `Files of ${openedModule}`}>
      {stations.map(({ part, line, callsIn, callsOut }) => {
        const isOpenable = openedModule === undefined || part.isOutside === true;
        const calls = connections.connections.filter(({ from }) => from === part.path);
        const name = formatStationName(part.path, openedModule);
        const content = (
          <>
            <span className="connection-station__symbol" aria-hidden="true" />
            <span className="connection-list__name">{name}</span>
            <span className="connection-list__summary">
              {formatCount(part.files.length, 'file')} · calls in {callsIn} / out {callsOut}
            </span>
          </>
        );
        return (
          <li
            key={part.path}
            className={`connection-list__item ${part.isOutside ? 'connection-station--outside' : formatLineClass(line)}${markedPaths.has(part.path) ? ' connection-station--marked' : ''}`}
          >
            {isOpenable ? (
              <button type="button" className="connection-list__station" onClick={() => onModuleOpen(part.path)}>
                {content}
              </button>
            ) : (
              <div className="connection-list__station">{content}</div>
            )}
            {calls.length > 0 && (
              <ul className="connection-list__calls">
                {calls.map(({ to, callCount }) => (
                  <li key={to}>
                    → {formatStationName(to, openedModule)} · {formatCount(callCount, 'call')}
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
