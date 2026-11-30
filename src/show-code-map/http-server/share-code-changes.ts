import type { CodeChangeEvent } from '../../code-map-contract/code-change-events.ts';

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
