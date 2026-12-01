import { realpathSync } from 'node:fs';
import type { Agent, AgentSearchEvent } from '../code-map-contract/agent-search-event-schema.ts';
import type { LogSearchStep } from './agent-log-reader.ts';
import { type SearchCommand, summarizeSearch } from './find-search-commands.ts';
import { findNamedPaths, findOutputFiles, isSearchInRepo } from './find-searched-files.ts';

// The searches of the agents in one repo: the steps of the logs become the events of the page. A
// search in another repo gives no event.

/**
 * A start that is older than this is history, not a live search: for example, the records that an
 * agent copies into a new log when the user continues a session. In milliseconds.
 */
const MAX_START_AGE = 120_000;
/** The most searches that wait for their end: a call that the user stops has no end. */
const MAX_RUNNING_SEARCHES = 200;

/** A search that started, and waits for its end. */
interface RunningSearch {
  startedAt: number;
  commands: readonly SearchCommand[];
  summary: string;
  /** The files that the command names: the end lights them too. */
  namedFiles: readonly string[];
  /** True when the page got the start: the search is about the repo. */
  isInRepo: boolean;
}

/** Gives a step of the log of an agent to the tracker. */
export type SearchStepTracker = (agent: Agent, step: LogSearchStep) => void;

/**
 * Tracks the searches of the agents in the repo. A start about the repo gives a `start` event. The
 * end gives an `end` event with the files with a match, also for a search that started outside
 * the repo and found files in it. `now` is the clock.
 */
export function trackAgentSearches(
  repoPath: string,
  onAgentSearch: (event: AgentSearchEvent) => void,
  now: () => number,
): SearchStepTracker {
  const repoFolder = realpathSync(repoPath);
  const runningSearches = new Map<string, RunningSearch>();
  return (agent, step) => {
    const id = `${agent}:${step.id}`;
    if (step.phase === 'start') {
      if (runningSearches.has(id) || step.at < now() - MAX_START_AGE) return;
      const { files, folders } = findNamedPaths(step.commands, repoFolder);
      const search: RunningSearch = {
        startedAt: step.at,
        commands: step.commands,
        summary: summarizeSearch(step.commands),
        namedFiles: files,
        isInRepo: isSearchInRepo(step.commands, repoFolder),
      };
      runningSearches.set(id, search);
      if (runningSearches.size > MAX_RUNNING_SEARCHES) {
        const oldestId = runningSearches.keys().next().value;
        if (oldestId !== undefined) runningSearches.delete(oldestId);
      }
      if (search.isInRepo) {
        onAgentSearch({ id, agent, phase: 'start', startedAt: step.at, summary: search.summary, files, folders });
      }
      return;
    }
    const search = runningSearches.get(id);
    if (!search) return;
    runningSearches.delete(id);
    const outputFiles = findOutputFiles(step.output, search.commands, repoFolder);
    const files = [...new Set([...outputFiles, ...search.namedFiles])];
    if (!search.isInRepo && files.length === 0) return;
    onAgentSearch({
      id,
      agent,
      phase: 'end',
      startedAt: search.startedAt,
      endedAt: step.at,
      summary: search.summary,
      files,
      folders: [],
    });
  };
}
