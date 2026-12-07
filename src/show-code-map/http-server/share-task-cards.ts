import type { TaskCardRecord } from '../../code-map-contract/task-card-record-schema.ts';

/** An open page that gets the records of the task cards (S68d). */
export interface TaskCardSubscriber {
  /** The newest records, the newest first: at the connection, then after each change of the file. */
  onTaskCards: (records: TaskCardRecord[]) => void;
  /** The server stops: the connection of the page closes. */
  onEnd: () => void;
}

/** The records of the task cards that the server gives to the open pages. */
export interface TaskCardFeed {
  /** Adds a page and gives it the records at once. Gives the function that removes it. */
  subscribe: (subscriber: TaskCardSubscriber) => () => void;
}

/**
 * One follower of the record file serves all of the open pages: `publish` reads the records one time and gives them
 * to each page. `end` closes the connections of all of the pages: the server can then stop. A read that fails gives
 * nothing to the pages: the server log keeps the error, and the next change reads the file again.
 */
export function shareTaskCards(readRecords: () => TaskCardRecord[]): TaskCardFeed & {
  publish: () => void;
  end: () => void;
} {
  const subscribers = new Set<TaskCardSubscriber>();
  // The edge of the reads: the error of a read stops here.
  const sendRecords = (receivers: readonly TaskCardSubscriber[]): void => {
    let records: TaskCardRecord[];
    try {
      records = readRecords();
    } catch (error) {
      console.error('antatlas-viz: cannot read the task cards:', error);
      return;
    }
    for (const receiver of receivers) receiver.onTaskCards(records);
  };
  return {
    subscribe: (subscriber) => {
      subscribers.add(subscriber);
      sendRecords([subscriber]);
      return () => subscribers.delete(subscriber);
    },
    publish: () => {
      if (subscribers.size > 0) sendRecords([...subscribers]);
    },
    end: () => {
      const endedSubscribers = [...subscribers];
      subscribers.clear();
      for (const subscriber of endedSubscribers) subscriber.onEnd();
    },
  };
}

/**
 * Sends the records to one page, one write at a time. The changes during a write give one event after it, with the
 * newest records: a page that does not read keeps at most one list in the queue.
 */
export function queueTaskCards(
  send: (records: TaskCardRecord[]) => Promise<unknown>,
): (records: TaskCardRecord[]) => void {
  let nextRecords: TaskCardRecord[] | undefined;
  let isSending = false;
  const sendNextRecords = async (): Promise<void> => {
    isSending = true;
    try {
      while (nextRecords !== undefined) {
        const records = nextRecords;
        nextRecords = undefined;
        await send(records);
      }
    } finally {
      isSending = false;
    }
  };
  return (records) => {
    nextRecords = records;
    if (!isSending) void sendNextRecords().catch(() => undefined);
  };
}
