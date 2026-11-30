import { CODE_CHANGE_EVENTS, type CodeChangeEvent } from '../../code-map-contract/code-change-events.ts';

/** An open page that gets the changes of the code. */
export interface CodeChangeSubscriber {
  onCodeChange: (event: CodeChangeEvent) => void;
  /** The server stops: the connection of the page closes. */
  onEnd: () => void;
}

/** The changes of the code that the server gives to the open pages. */
export interface CodeChangeFeed {
  /** Adds a page. Gives the function that removes it. */
  subscribe: (subscriber: CodeChangeSubscriber) => () => void;
}

/**
 * One observer of the code serves all of the open pages: `publish` gives each change to each page.
 * `end` closes the connections of all of the pages: the server can then stop.
 */
export function shareCodeChanges(): CodeChangeFeed & {
  publish: (event: CodeChangeEvent) => void;
  end: () => void;
} {
  const subscribers = new Set<CodeChangeSubscriber>();
  return {
    subscribe: (subscriber) => {
      subscribers.add(subscriber);
      return () => subscribers.delete(subscriber);
    },
    publish: (event) => {
      for (const subscriber of subscribers) subscriber.onCodeChange(event);
    },
    end: () => {
      const endedSubscribers = [...subscribers];
      subscribers.clear();
      for (const subscriber of endedSubscribers) subscriber.onEnd();
    },
  };
}

/**
 * Sends the events to one page, one write at a time. The changes during a write give one event
 * after it: a page that does not read keeps at most one event in the queue. `map-change` tells more
 * than `code-change`: the page reads the map again and checks the status.
 */
export function queueCodeChanges(send: (event: CodeChangeEvent) => Promise<unknown>): (event: CodeChangeEvent) => void {
  let nextEvent: CodeChangeEvent | undefined;
  let isSending = false;
  const sendNextEvents = async (): Promise<void> => {
    isSending = true;
    try {
      while (nextEvent !== undefined) {
        const event = nextEvent;
        nextEvent = undefined;
        await send(event);
      }
    } finally {
      isSending = false;
    }
  };
  return (event) => {
    nextEvent = nextEvent === CODE_CHANGE_EVENTS.mapChange ? nextEvent : event;
    if (!isSending) void sendNextEvents().catch(() => undefined);
  };
}
