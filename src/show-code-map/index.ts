import { existsSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { readFeatureFile } from '../analysed-repo/feature-file.ts';
import { readMapFile } from '../analysed-repo/map-file.ts';
import { buildMap, type Target } from '../build-code-map/index.ts';
import type { AgentSearchEvent } from '../code-map-contract/agent-search-event-schema.ts';
import { CODE_CHANGE_EVENTS } from '../code-map-contract/code-change-events.ts';
import { createRoutes, type RouteDependencies } from './http-server/create-routes.ts';
import { parseTaskCardRecords } from './http-server/parse-task-card-records.ts';
import { shareAgentSearches } from './http-server/share-agent-searches.ts';
import { shareCodeChanges } from './http-server/share-code-changes.ts';
import { shareTaskCards } from './http-server/share-task-cards.ts';

export interface ServerOptions {
  repoPath: string;
  /**
   * Selects the language and the entry file of the working tree, for each request: the user can
   * switch the branch while the server runs. It throws when the working tree has no entry file.
   */
  findTarget: () => Target;
  port: number;
  webFolder: string;
  /** The status of the stored map. The entry point gives it from the feature that updates the map. */
  loadMapStatus: RouteDependencies['loadMapStatus'];
  /** Builds and stores the map: the page starts it when the stored map is old. */
  updateMap: RouteDependencies['updateMap'];
  /** Removes the mark of a reviewed feature from the stored map: the «Viewed» button of the page. */
  reviewFeature: RouteDependencies['reviewFeature'];
  /** Removes the marks of all of the features from the stored map: the «Mark all as viewed» button (S33). */
  reviewAllFeatures: RouteDependencies['reviewAllFeatures'];
  /** Gives the changed lines of a marked feature since the last view: the «Show the changes» button (S50). */
  readFeatureChanges: RouteDependencies['readFeatureChanges'];
  /** Gives the card of a feature for a coding agent: the «Copy for the agent» button (S62d). */
  readFeatureCard: RouteDependencies['readFeatureCard'];
  /**
   * Starts the observer of the code. The entry point gives it from the feature that watches the
   * code. `isMapChanged`: the stored map changed too.
   */
  watchCodeChanges: (onCodeChange: (change: { isMapChanged: boolean }) => void) => { close: () => void };
  /**
   * Starts the observer of the searches of the agents in the repo (S31). The entry point gives it
   * from the feature that watches the searches.
   */
  watchAgentSearches: (onAgentSearch: (event: AgentSearchEvent) => void) => { close: () => void };
  /**
   * Reads the end of the record file of the hook before a prompt (S68d): the text of its last lines, or `''` without
   * the file. The server validates each line. The entry point gives it from the feature that makes the card of a task.
   */
  readTaskCardRecordText: () => string;
  /** Starts the follower of the record file: `onChange` after each change of the file (S68d). */
  followTaskCardRecords: (onChange: () => void) => { close: () => void };
  /** Gives the card of a typed task, as `context --task` gives it: «Preview» of the panel «Task cards» (S68d). */
  previewTaskCard: RouteDependencies['previewTaskCard'];
  /** Gives the report of the meter for a period: the panel «Meter». */
  measureAgentWork: RouteDependencies['measureAgentWork'];
}

export function startServer(options: ServerOptions): { url: string; close: () => void } {
  // One observer serves all of the open pages.
  const codeChanges = shareCodeChanges();
  const codeWatch = options.watchCodeChanges(({ isMapChanged }) =>
    codeChanges.publish(isMapChanged ? CODE_CHANGE_EVENTS.mapChange : CODE_CHANGE_EVENTS.codeChange),
  );
  const agentSearches = shareAgentSearches();
  const searchWatch = options.watchAgentSearches(agentSearches.publish);
  const taskCards = shareTaskCards(() => parseTaskCardRecords(options.readTaskCardRecordText()));
  const taskCardFollow = options.followTaskCardRecords(taskCards.publish);
  const app = createRoutes({
    loadMap: () => loadStoredMap(options.repoPath, options.findTarget),
    loadMapStatus: options.loadMapStatus,
    updateMap: options.updateMap,
    reviewFeature: options.reviewFeature,
    reviewAllFeatures: options.reviewAllFeatures,
    readFeatureChanges: options.readFeatureChanges,
    readFeatureCard: options.readFeatureCard,
    codeChanges,
    agentSearches,
    taskCards,
    previewTaskCard: options.previewTaskCard,
    measureAgentWork: options.measureAgentWork,
    webFolder: existsSync(options.webFolder) ? options.webFolder : undefined,
  });
  const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: options.port });
  return {
    url: `http://127.0.0.1:${options.port}/`,
    // The connections of the pages stay open: the server stops only after their end.
    close: () => {
      codeWatch.close();
      searchWatch.close();
      taskCardFollow.close();
      codeChanges.end();
      agentSearches.end();
      taskCards.end();
      server.close();
    },
  };
}

/**
 * The stored map (`.antatlas/map.json`). It does not need the entry file of the working tree.
 * Without a stored map that the server can read, the server builds the map of the working tree in
 * memory, as before S19: the status of the map tells why.
 */
async function loadStoredMap(repoPath: string, findTarget: () => Target) {
  try {
    const storedMap = readMapFile(repoPath);
    if (storedMap) return storedMap;
  } catch {
    // The status of the map gives the error to the page.
  }
  return buildMap(findTarget(), readFeatureFile(repoPath));
}
