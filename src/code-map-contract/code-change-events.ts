// The events of `GET /api/map/events` (server-sent events, S23). The server sends them when the
// observer of the code tells a change. The page then checks the stored map at once: the user does
// not reload the page or return to it.

/** The names of the events. The data of an event is empty. */
export const CODE_CHANGE_EVENTS = {
  /** The stored map (`.antatlas/map.json`) changed: the page reads the map again, also at the same commit. */
  mapChange: 'map-change',
  /** A project file, the feature file, `HEAD` or a branch changed: the page checks the status of the map. */
  codeChange: 'code-change',
} as const;

export type CodeChangeEvent = (typeof CODE_CHANGE_EVENTS)[keyof typeof CODE_CHANGE_EVENTS];
