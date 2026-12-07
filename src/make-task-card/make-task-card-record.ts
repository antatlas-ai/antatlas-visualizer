import type { TaskCardDecision, TaskCardRecord } from '../code-map-contract/task-card-record-schema.ts';
import type { SelectionWay } from './select-task-features.ts';

// The record of each decision of the hook before a prompt (S68c): one line of JSON in
// `<git dir>/antatlas/task-cards.jsonl`. The board (S68d) and the meter (S68e) read it later. The schema of the record
// is in `code-map-contract`: the board validates each line with it.

export type { TaskCardDecision, TaskCardRecord };

/** The first characters of the prompt in the record. The card itself never quotes the prompt. */
const MAX_RECORD_PROMPT_LENGTH = 200;

/** A decision of the selection and of the card, before its size. */
export type TaskCardDecisionInput =
  | { features: { id: string; name: string }[]; way: SelectionWay; text: string }
  | { reason: string };

/** The decision with the time of the model and the size of the text. The preview of the board (S68d) gives it. */
export function makeTaskCardDecision({
  modelMilliseconds,
  decision,
}: {
  modelMilliseconds: number | undefined;
  decision: TaskCardDecisionInput;
}): TaskCardDecision {
  const head = modelMilliseconds === undefined ? {} : { modelMilliseconds };
  if ('reason' in decision) return { ...head, reason: decision.reason };
  return { ...head, ...decision, bytes: new TextEncoder().encode(decision.text).length };
}

/**
 * The record of one decision. `features` are the selected features with their names. `agentType` is the type of the
 * subagent of the prompt (S68f); absent for a prompt of the user.
 */
export function makeTaskCardRecord({
  time,
  sessionId,
  prompt,
  agentType,
  modelMilliseconds,
  decision,
}: {
  time: Date;
  sessionId: string;
  prompt: string;
  agentType?: string;
  modelMilliseconds: number | undefined;
  decision: TaskCardDecisionInput;
}): TaskCardRecord {
  return {
    time: time.toISOString(),
    sessionId,
    prompt: [...prompt].slice(0, MAX_RECORD_PROMPT_LENGTH).join(''),
    ...(agentType !== undefined && { agentType }),
    ...makeTaskCardDecision({ modelMilliseconds, decision }),
  };
}
