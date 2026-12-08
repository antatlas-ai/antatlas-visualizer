import { useMemo } from 'react';
import type { ConnectionMapProps } from './ConnectionMapView.tsx';
import { formatCount, formatStationName, layoutConnectionMap } from './layout-connection-map.ts';

// The theme «Code connections» on a narrow screen (S74c): the stations as a list, grouped by band in the order of
// the map. Each station has a row for each station that it calls: «→ module · N calls». The calls from the entry
// are not rows: the called station shows «▶ N calls from the entry». A module is a button: a click shows its files.
export function ConnectionMapList({
  connections,
  startPaths,
  moduleRoles,
  openedModule,
  markedPaths,
  onModuleOpen,
}: ConnectionMapProps) {
  const layout = useMemo(
    () => layoutConnectionMap(connections, startPaths, moduleRoles),
    [connections, startPaths, moduleRoles],
  );
  return (
    <section
      className="connection-list"
      aria-label={openedModule === undefined ? 'Modules' : `Files of ${openedModule}`}
    >
      {layout.bands.map(({ role, title }) => (
        <div key={role} className="connection-list__band">
          <h3 className="connection-list__band-title">{title}</h3>
          <ul className="connection-list__stations">
            {layout.stations
              .filter((station) => station.role === role)
              .map(({ part, callsIn, callsOut, entryCalls }) => {
                const isOpenable = openedModule === undefined || part.isOutside === true;
                const calls = layout.pipes.filter(({ from }) => from === part.path);
                const name = formatStationName(part.path, openedModule);
                const content = (
                  <>
                    <span className="connection-list__name">{name}</span>
                    <span className="connection-list__summary">
                      {formatCount(part.files.length, 'file')} · {formatCount(part.featureIds.length, 'feature')} ·
                      calls in {callsIn} / out {callsOut}
                    </span>
                    {entryCalls > 0 && (
                      <span className="connection-list__summary">
                        ▶ {formatCount(entryCalls, 'call')} from the entry
                      </span>
                    )}
                  </>
                );
                return (
                  <li
                    key={part.path}
                    className={`connection-list__item connection-station--${role}${part.isOutside ? ' connection-station--outside' : ''}${markedPaths.has(part.path) ? ' connection-station--marked' : ''}`}
                  >
                    {isOpenable ? (
                      <button
                        type="button"
                        className="connection-list__station"
                        onClick={() => onModuleOpen(part.path)}
                      >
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
        </div>
      ))}
    </section>
  );
}
