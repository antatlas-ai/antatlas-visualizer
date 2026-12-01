// The public entrance of the feature that watches the searches of the agents in the code, live
// (S31). Other code imports it only through this file (`tests/architecture.test.ts` checks it). The
// entry point gives the observer to the server: the server does not import this feature.

export { type AgentLogFolder, findAgentLogFolders } from './find-agent-log-folders.ts';
export { type AgentSearchWatch, type AgentSearchWatchOptions, watchAgentSearches } from './watch-agent-searches.ts';
