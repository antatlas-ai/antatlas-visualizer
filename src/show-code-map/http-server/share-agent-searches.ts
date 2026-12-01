import type { AgentSearchEvent } from '../../code-map-contract/agent-search-event-schema.ts';

/**
 * The most events that wait for a page that does not read. Then the oldest event drops: a search
 * of some seconds ago does not light the page any more.
 */
const MAX_WAITING_EVENTS = 100;

/** An open page that gets the searches of the agents. */
export interface AgentSearchSubscriber {
  onAgentSearch: (event: AgentSearchEvent) => void;
  /** The server stops: the connection of the page closes. */
  onEnd: () => void;
}

/** The searches of the agents that the server gives to the open pages. */
export interface AgentSearchFeed {
  /** Adds a page. Gives the function that removes it. */
  subscribe: (subscriber: AgentSearchSubscriber) => () => void;
}

/**
 * One observer of the searches serves all of the open pages: `publish` gives each search to each
 * page. `end` closes the connections of all of the pages: the server can then stop.
 */
export function shareAgentSearches(): AgentSearchFeed & {
  publish: (event: AgentSearchEvent) => void;
  end: () => void;
} {
  const subscribers = new Set<AgentSearchSubscriber>();
  return {
    subscribe: (subscriber) => {
      subscribers.add(subscriber);
      return () => subscribers.delete(subscriber);
    },
    publish: (event) => {
      for (const subscriber of subscribers) subscriber.onAgentSearch(event);
    },
    end: () => {
      const endedSubscribers = [...subscribers];
      subscribers.clear();
      for (const subscriber of endedSubscribers) subscriber.onEnd();
    },
  };
}

/**
 * Sends the searches to one page, one write at a time and in their order. Each event counts: the
 * start and the end of a search are two events. A page that does not read keeps the last
 * `MAX_WAITING_EVENTS` events.
 */
export function queueAgentSearches(
  send: (event: AgentSearchEvent) => Promise<unknown>,
): (event: AgentSearchEvent) => void {
  const waitingEvents: AgentSearchEvent[] = [];
  let isSending = false;
  const sendWaitingEvents = async (): Promise<void> => {
    isSending = true;
    try {
      for (let event = waitingEvents.shift(); event; event = waitingEvents.shift()) await send(event);
    } finally {
      isSending = false;
    }
  };
  return (event) => {
    waitingEvents.push(event);
    if (waitingEvents.length > MAX_WAITING_EVENTS) waitingEvents.shift();
    // A write to a page that disconnected fails: the page is removed at its abort.
    if (!isSending) void sendWaitingEvents().catch(() => undefined);
  };
}
