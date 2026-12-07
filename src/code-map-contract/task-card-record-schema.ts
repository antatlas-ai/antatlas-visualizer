import { z } from 'zod';

// The record of each decision of the hook before a prompt (S68c): one line of JSON in
// `<git dir>/antatlas/task-cards.jsonl`. The board (S68d) shows the records, and the preview of the board gives the
// same decision for a typed task. The page and the server use this schema.

/** A selected feature of the card: its id in the map of the decision, and its name. */
const TaskCardFeatureSchema = z.object({ id: z.string(), name: z.string() });

/** The time of the language model in milliseconds. Absent: the model did not run. */
const ModelMillisecondsSchema = z.number().nonnegative().optional();

/** The card of a task, or why the task gets no card. */
export const TaskCardDecisionSchema = z.union([
  z.object({
    modelMilliseconds: ModelMillisecondsSchema,
    features: z.array(TaskCardFeatureSchema),
    /** The way of the selection: a name of the map in the text, or the language model. */
    way: z.enum(['name', 'model']),
    /** The size of the text in UTF-8. */
    bytes: z.number().int().nonnegative(),
    text: z.string(),
  }),
  z.object({ modelMilliseconds: ModelMillisecondsSchema, reason: z.string() }),
]);
export type TaskCardDecision = z.infer<typeof TaskCardDecisionSchema>;

/** The record of a card that went to the agent, or of a prompt without a card. */
export const TaskCardRecordSchema = z.intersection(
  z.object({
    /** The time of the decision, ISO 8601. */
    time: z.string(),
    sessionId: z.string(),
    /** The first 200 characters of the prompt. */
    prompt: z.string(),
    /** The type of the subagent of the prompt (S68f), for example `solo-developer`. Absent: a prompt of the user. */
    agentType: z.string().optional(),
  }),
  TaskCardDecisionSchema,
);
export type TaskCardRecord = z.infer<typeof TaskCardRecordSchema>;

/** The name of the server-sent event of `GET /api/task-cards/events`: its data is the list of the records. */
export const TASK_CARDS_EVENT = 'task-cards';
