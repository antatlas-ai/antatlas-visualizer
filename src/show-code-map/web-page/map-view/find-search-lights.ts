import type { Agent, AgentSearchEvent } from '../../../code-map-contract/agent-search-event-schema.ts';

// The violet light of the searches of the agents (S31b), and the turquoise light of their reads (S39b),
// which has the same times. A search pulses for its real time: from
// its start to its end in the log of the agent. Then its files with a match keep a trace that fades
// in 10 s. The times here are the times of the page clock, in milliseconds: the caller gives `now`.
// A folder that the command names does not light its files: `grep -r foo src/` reads each file of
// `src/`, and a pulse on each of them lights the full map. Only the named files and the files with
// a match tell where the agent looks, as for a search without a path.

/** The time of the trace after the pulse. */
export const SEARCH_TRACE_TIME = 10_000;
/** The trace fades in steps of this time: the page shows a new step, and CSS makes the change smooth. */
export const SEARCH_TRACE_STEP_TIME = 2_000;
/** A search without its end stops after this time: for example, the user stopped the agent. */
const MAX_SEARCH_TIME = 120_000;
/** The most searches that the page keeps. */
const MAX_SHOWN_SEARCHES = 50;

/**
 * The light of a file, a box or a station: the pulse of a running search, or a step of the trace (1–5).
 * `isRead`: the light of a read (S39b), in turquoise.
 */
export type SearchLight = ({ kind: 'searching' } | { kind: 'trace'; step: number }) & { isRead?: true };

/** A search of an agent on the page. */
export interface ShownSearch {
  id: string;
  agent: Agent;
  /** The agent reads the files (S39b). Absent: a search. */
  isRead?: true;
  summary: string;
  /** The files that the command names: they pulse while the search runs. */
  startFiles: readonly string[];
  /** The time when the page got the start. */
  receivedAt: number;
  /** Absent while the search runs. */
  end?: {
    /** The files with a match, and the files that the command names. */
    files: readonly string[];
    /** The real time of the search, from the log of the agent. */
    duration: number;
    /** The end of the pulse: the pulse lasts the real time of the search, also when the log tells the start late. */
    pulseEndsAt: number;
  };
}

export interface SearchLights {
  /** The light of each file of the repo with a light. */
  files: ReadonlyMap<string, SearchLight>;
  /** The last search with a light: the page tells it in words. */
  lastSearch?: ShownSearch | undefined;
}

/** The searches after an event of the server. `receivedAt` is the time when the page got it. */
export function addAgentSearchEvent(
  searches: readonly ShownSearch[],
  event: AgentSearchEvent,
  receivedAt: number,
): readonly ShownSearch[] {
  const earlier = searches.find((search) => search.id === event.id);
  if (event.phase === 'start') {
    if (earlier) return searches;
    const search: ShownSearch = {
      id: event.id,
      agent: event.agent,
      ...(event.kind === 'read' && { isRead: true }),
      summary: event.summary,
      startFiles: event.files,
      receivedAt,
    };
    return [...searches, search].slice(-MAX_SHOWN_SEARCHES);
  }
  const duration = Math.max(0, (event.endedAt ?? event.startedAt) - event.startedAt);
  // A log that writes the start and the end together (Codex): the pulse starts now, for the real time.
  const start = earlier ?? {
    id: event.id,
    agent: event.agent,
    ...(event.kind === 'read' && { isRead: true }),
    summary: event.summary,
    startFiles: [],
    receivedAt,
  };
  const pulseEndsAt = Math.max(receivedAt, start.receivedAt + duration);
  const ended: ShownSearch = { ...start, end: { files: event.files, duration, pulseEndsAt } };
  return [...searches.filter((search) => search.id !== event.id), ended].slice(-MAX_SHOWN_SEARCHES);
}

/** The lights of the files at the time `now`. A pulse is brighter than a trace, and a new trace than an old one. */
export function findSearchLights(searches: readonly ShownSearch[], now: number): SearchLights {
  const files = new Map<string, SearchLight>();
  let lastSearch: ShownSearch | undefined;
  for (const search of searches) {
    const light = findLightOfSearch(search, now);
    if (!light) continue;
    if (!lastSearch || search.receivedAt >= lastSearch.receivedAt) lastSearch = search;
    const lightedFiles =
      light.kind === 'searching' ? [...search.startFiles, ...(search.end?.files ?? [])] : (search.end?.files ?? []);
    for (const file of lightedFiles) files.set(file, findBrighterLight(files.get(file), light));
  }
  return { files, lastSearch };
}

/** The light of a file: the pulse of a running search, a step of a trace, or no light. */
export function findFileLight(lights: SearchLights, file: string): SearchLight | undefined {
  return lights.files.get(file);
}

/** The brighter of two lights. Of two lights with the same brightness, a search wins over a read. */
export function findBrighterLight(first: SearchLight | undefined, second: SearchLight): SearchLight {
  if (!first) return second;
  const difference = findLightAge(first) - findLightAge(second);
  if (difference !== 0) return difference < 0 ? first : second;
  return first.isRead ? second : first;
}

/** 0 for a pulse, then the step of the trace. */
function findLightAge(light: SearchLight): number {
  return light.kind === 'searching' ? 0 : light.step;
}

/** The next time when a light changes: the page shows the lights again then. `undefined`: no light changes. */
export function findNextLightChange(searches: readonly ShownSearch[], now: number): number | undefined {
  const times = searches.flatMap((search) => {
    if (!search.end) return [search.receivedAt + MAX_SEARCH_TIME];
    const { pulseEndsAt } = search.end;
    const traceSteps = Array.from(
      { length: SEARCH_TRACE_TIME / SEARCH_TRACE_STEP_TIME },
      (_, index) => pulseEndsAt + (index + 1) * SEARCH_TRACE_STEP_TIME,
    );
    return [pulseEndsAt, ...traceSteps];
  });
  const nextTimes = times.filter((time) => time > now);
  return nextTimes.length > 0 ? Math.min(...nextTimes) : undefined;
}

/** The result of a search in words: «→ 3 files · 0.84 s», or «searching…» while it runs. */
export function describeSearchResult(search: ShownSearch): string {
  if (!search.end) return 'searching…';
  const count = search.end.files.length;
  return `→ ${count} ${count === 1 ? 'file' : 'files'} · ${(search.end.duration / 1000).toFixed(2)} s`;
}

/** The light of one search or one read at the time `now`, or `undefined` when it has no light now. */
function findLightOfSearch(search: ShownSearch, now: number): SearchLight | undefined {
  const color = search.isRead ? { isRead: search.isRead } : {};
  if (!search.end) return now - search.receivedAt < MAX_SEARCH_TIME ? { kind: 'searching', ...color } : undefined;
  const { pulseEndsAt } = search.end;
  if (now < pulseEndsAt) return { kind: 'searching', ...color };
  if (now >= pulseEndsAt + SEARCH_TRACE_TIME) return undefined;
  return { kind: 'trace', step: Math.floor((now - pulseEndsAt) / SEARCH_TRACE_STEP_TIME) + 1, ...color };
}
