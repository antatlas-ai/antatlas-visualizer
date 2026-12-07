import { type TaskCardRecord, TaskCardRecordSchema } from '../../code-map-contract/task-card-record-schema.ts';

/** The most records that the board shows: the newest. */
export const MAX_SHOWN_TASK_CARDS = 50;

/**
 * The records of `task-cards.jsonl` (S68d), the newest first. The hook appends one line for each decision, so the last
 * line is the newest. A line that is not JSON or that the schema refuses is skipped: the other records stay. The first
 * line of a part of the file can be cut: it is skipped too.
 */
export function parseTaskCardRecords(text: string, maxCount = MAX_SHOWN_TASK_CARDS): TaskCardRecord[] {
  const records: TaskCardRecord[] = [];
  const lines = text.split('\n');
  for (let index = lines.length - 1; index >= 0 && records.length < maxCount; index -= 1) {
    const line = lines[index]?.trim();
    if (!line) continue;
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch {
      continue;
    }
    const record = TaskCardRecordSchema.safeParse(value);
    if (record.success) records.push(record.data);
  }
  return records;
}
