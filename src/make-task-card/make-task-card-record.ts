import type { SelectionWay } from './select-task-features.ts';

// The record of each decision of the hook before a prompt (S68c): one line of JSON in
// `<git dir>/antatlas/task-cards.jsonl`. The board (S68d) and the meter (S68e) read it later.

/** The first characters of the prompt in the record. The card itself never quotes the prompt. */
const MAX_RECORD_PROMPT_LENGTH = 200;

/** The record of a card that went to the agent, or of a prompt without a card. */
export type TaskCardRecord = {
  /** The time of the decision, ISO 8601. */
  time: string;
  sessionId: string;
  /** The first 200 characters of the prompt. */
  prompt: string;
  /** The time of the language model in milliseconds. Absent: the model did not run. */
  modelMilliseconds?: number;
} & (
  | {
      features: { id: string; name: string }[];
      way: SelectionWay;
      /** The size of the text in UTF-8. */
      bytes: number;
      text: string;
    }
  | { reason: string }
);

/** The record of one decision. `features` are the selected features with their names. */
export function makeTaskCardRecord({
  time,
  sessionId,
  prompt,
  modelMilliseconds,
  decision,
}: {
  time: Date;
  sessionId: string;
  prompt: string;
  modelMilliseconds: number | undefined;
  decision: { features: { id: string; name: string }[]; way: SelectionWay; text: string } | { reason: string };
}): TaskCardRecord {
  const head = {
    time: time.toISOString(),
    sessionId,
    prompt: [...prompt].slice(0, MAX_RECORD_PROMPT_LENGTH).join(''),
    ...(modelMilliseconds !== undefined && { modelMilliseconds }),
  };
  if ('reason' in decision) return { ...head, reason: decision.reason };
  return { ...head, ...decision, bytes: new TextEncoder().encode(decision.text).length };
}
