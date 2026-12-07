// ◆ Make the card of a task (S68b): from the text of a task to the cards of its features, for a coding agent. This
// file is the only entrance of the feature.

export { findNamedFeatures, MAX_TASK_FEATURES } from './find-named-features.ts';
export { makeTaskCard, type TaskCardMap } from './make-task-card.ts';
export { type SelectionWay, selectTaskFeatures, type TaskSelection } from './select-task-features.ts';
