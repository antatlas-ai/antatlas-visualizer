// ◆ Make the card of a task (S68b): from the text of a task to the cards of its features, for a coding agent. The hook
// `UserPromptSubmit` gives it before each prompt of the user (S68c). This file is the only entrance of the feature.

export {
  type ClaudeCodePromptSubmit,
  readClaudeCodePromptSubmit,
  readEarlierPromptContexts,
  writePromptSubmitOutput,
} from './claude-code-prompt-hook.ts';
export { findNamedFeatures, MAX_TASK_FEATURES } from './find-named-features.ts';
export { makeTaskCard, type TaskCardMap } from './make-task-card.ts';
export { makeTaskCardRecord, type TaskCardRecord } from './make-task-card-record.ts';
export { type SelectionWay, selectTaskFeatures, type TaskSelection } from './select-task-features.ts';
