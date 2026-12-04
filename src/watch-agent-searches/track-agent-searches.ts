import { realpathSync } from 'node:fs';
import { type SearchCommand, summarizeRead, summarizeSearch } from '../agent-tool-calls/find-search-commands.ts';
import type { Agent, AgentSearchEvent } from '../code-map-contract/agent-search-event-schema.ts';
import type { LogSearchStep } from './agent-log-reader.ts';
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
  /** True when the page got the start: the search is about the repo, or the read is of its files. */
  isInRepo: boolean;
  /** The call only reads files of the repo (S39b): its output is their text, and tells no file. */
  isRead: boolean;
}

/** Gives a step of the log of an agent to the tracker. */
export type SearchStepTracker = (agent: Agent, step: LogSearchStep) => void;

/**
 * Tracks the searches of the agents in the repo. A start about the repo gives a `start` event. The
 * end gives an `end` event with the files with a match, also for a search that started outside
 * the repo and found files in it. A call that only reads files of the repo gives the same events with
 * `kind` `read`; a call with a search in the repo and a read is a search. `now` is the clock.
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
      const searches = step.commands.filter((command) => !command.isRead);
      const reads = step.commands.filter((command) => command.isRead);
      const isSearchHere = isSearchInRepo(searches, repoFolder);
      const readFiles = findNamedPaths(reads, repoFolder).files;
      const isRead = !isSearchHere && (searches.length === 0 || readFiles.length > 0);
      const search: RunningSearch = {
        startedAt: step.at,
        commands: step.commands,
        summary: isRead ? summarizeRead(readFiles) : summarizeSearch(searches),
        namedFiles: isRead ? readFiles : files,
        isInRepo: isSearchHere || readFiles.length > 0,
        isRead,
      };
      runningSearches.set(id, search);
      if (runningSearches.size > MAX_RUNNING_SEARCHES) {
        const oldestId = runningSearches.keys().next().value;
        if (oldestId !== undefined) runningSearches.delete(oldestId);
      }
      if (search.isInRepo) {
        onAgentSearch({
          id,
          agent,
          phase: 'start',
          ...(isRead && { kind: 'read' }),
          startedAt: step.at,
          summary: search.summary,
          files: [...search.namedFiles],
          folders: isRead ? [] : folders,
        });
      }
      return;
    }
    const search = runningSearches.get(id);
    if (!search) return;
    runningSearches.delete(id);
    const outputFiles = search.isRead ? [] : findOutputFiles(step.output, search.commands, repoFolder);
    const files = [...new Set([...outputFiles, ...search.namedFiles])];
    if (!search.isInRepo && files.length === 0) return;
    onAgentSearch({
      id,
      agent,
      phase: 'end',
      ...(search.isRead && { kind: 'read' }),
      startedAt: search.startedAt,
      endedAt: step.at,
      summary: search.summary,
      files,
      folders: [],
    });
  };
}
