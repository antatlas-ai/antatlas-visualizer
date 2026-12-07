// ◆ Make the card of a task (S68b): from the text of a task to the cards of its features, for a coding agent. The hook
// `UserPromptSubmit` gives it before each prompt of the user (S68c), and the hook `PreToolUse` on `Agent` gives it to
// each subagent (S68f). This file is the only entrance of the feature.

export {
  type ClaudeCodeAgentStart,
  readClaudeCodeAgentStart,
  writeAgentStartOutput,
} from './claude-code-agent-hook.ts';
export {
  type ClaudeCodePromptSubmit,
  readClaudeCodePromptSubmit,
  readEarlierPromptContexts,
  writePromptSubmitOutput,
} from './claude-code-prompt-hook.ts';
export {
  type AdjacentFeature,
  type AdjacentRelation,
  findAdjacentFeatures,
  MAX_ADJACENT_FEATURES,
} from './find-adjacent-features.ts';
export { findNamedFeatures, MAX_TASK_FEATURES } from './find-named-features.ts';
export { MAX_ADJACENT_SECTION_BYTES, makeTaskCard, type TaskCardMap } from './make-task-card.ts';
export {
  makeTaskCardDecision,
  makeTaskCardRecord,
  type TaskCardDecision,
  type TaskCardDecisionInput,
  type TaskCardRecord,
} from './make-task-card-record.ts';
export { type SelectionWay, selectTaskFeatures, type TaskSelection } from './select-task-features.ts';
