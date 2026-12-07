import type { TaskCardDecision, TaskCardRecord } from '../../../code-map-contract/task-card-record-schema.ts';

/** A record with a card that went to the agent. */
export type SentCardRecord = Extract<TaskCardRecord, { text: string }>;

/**
 * The records with a card, in the order of the records (the newest first), each with a key. A new record does not
 * change the key of an older record.
 */
export function findSentCards(records: TaskCardRecord[]): { key: string; record: SentCardRecord }[] {
  return records.flatMap((record) =>
    'text' in record
      ? [{ key: [record.time, record.sessionId, record.agentType ?? '', record.bytes].join('|'), record }]
      : [],
  );
}

// The texts of a record of the panel «Task cards» (S68d).

/** The bytes of one token, about: the panel shows the tokens of a card as its bytes / 4. */
const BYTES_PER_TOKEN = 4;

/** The first line of the prompt, or `(empty)`. */
export function findFirstPromptLine(prompt: string): string {
  return prompt.trim().split('\n')[0]?.trim() || '(empty)';
}

/** The size of a card: «1,234 bytes · ≈ 309 tokens». */
export function describeCardSize(bytes: number): string {
  const tokens = Math.round(bytes / BYTES_PER_TOKEN);
  return `${bytes.toLocaleString('en-US')} bytes · ≈ ${tokens.toLocaleString('en-US')} tokens`;
}

/** The way of the selection: «by name», or «by the model in 3.4 s». A record without a card can have the model too. */
export function describeSelectionWay(decision: TaskCardDecision): string | undefined {
  const modelTime =
    decision.modelMilliseconds === undefined ? '' : ` in ${(decision.modelMilliseconds / 1000).toFixed(1)} s`;
  if ('way' in decision) return decision.way === 'name' ? 'by name' : `by the model${modelTime}`;
  return modelTime ? `the model ran${modelTime}` : undefined;
}

/** The agent of a record (S68f): «subagent · solo-developer» for a prompt of a subagent, else nothing. */
export function describeRecordAgent(record: { agentType?: string | undefined }): string | undefined {
  return record.agentType === undefined ? undefined : `subagent · ${record.agentType}`;
}

/** The receiver of a card: «the agent of the session», or «the subagent solo-developer». */
export function describeCardReceiver(record: { agentType?: string | undefined }): string {
  return record.agentType === undefined ? 'the agent of the session' : `the subagent ${record.agentType}`;
}

/** The position of the shown card: «Card 1 of 13 · the newest». `index` 0 is the newest card. */
export function describeCardPosition(index: number, count: number): string {
  return `Card ${index + 1} of ${count}${index === 0 ? ' · the newest' : ''}`;
}

/** The time of a record in the local time of the browser: «17:00:05», with the date for another day. */
export function describeRecordTime(time: string, now: Date): string {
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return time;
  const clock = date.toLocaleTimeString('en-GB');
  return date.toDateString() === now.toDateString() ? clock : `${date.toLocaleDateString('en-CA')} ${clock}`;
}
