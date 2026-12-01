import {
  AGENT_SEARCH_EVENT,
  type AgentSearchEvent,
  AgentSearchEventSchema,
} from '../../../code-map-contract/agent-search-event-schema.ts';

/**
 * Listens to `GET /api/agent-searches/events` of the server (S31b). The browser connects again by
 * itself when the connection breaks. Gives the function that stops the listening.
 */
export function listenToAgentSearches(onAgentSearch: (event: AgentSearchEvent) => void): () => void {
  const source = new EventSource('/api/agent-searches/events');
  source.addEventListener(AGENT_SEARCH_EVENT, (message) => {
    const event = AgentSearchEventSchema.safeParse(JSON.parse(message.data));
    if (event.success) onAgentSearch(event.data);
  });
  return () => source.close();
}
