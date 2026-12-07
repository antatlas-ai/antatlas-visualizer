import { z } from 'zod';
import {
  TASK_CARDS_EVENT,
  type TaskCardRecord,
  TaskCardRecordSchema,
} from '../../../code-map-contract/task-card-record-schema.ts';

const TaskCardRecordListSchema = z.array(TaskCardRecordSchema);

export interface TaskCardListeners {
  /** The newest records, the newest first: at the connection, then after each change of the record file. */
  onTaskCards: (records: TaskCardRecord[]) => void;
  /** The connection breaks: the browser connects again by itself. */
  onDisconnect: () => void;
}

/**
 * Listens to `GET /api/task-cards/events` of the server (S68d). An event with data of another shape is skipped. Gives
 * the function that stops the listening.
 */
export function listenToTaskCards(listeners: TaskCardListeners): () => void {
  const source = new EventSource('/api/task-cards/events');
  source.addEventListener(TASK_CARDS_EVENT, (event) => {
    let value: unknown;
    try {
      value = JSON.parse((event as MessageEvent<string>).data);
    } catch {
      return;
    }
    const records = TaskCardRecordListSchema.safeParse(value);
    if (records.success) listeners.onTaskCards(records.data);
  });
  source.addEventListener('error', listeners.onDisconnect);
  return () => source.close();
}
