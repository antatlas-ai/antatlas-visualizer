// ◆ Report the impact of a function (S57a): what a change of a function affects. This file is the only entrance of
// the feature.

export type { DiffPartsReader } from '../code-map-contract/shift-function-ranges.ts';
export {
  type ClaudeCodeEdit,
  isEditInFile,
  type LineAfterEdit,
  readClaudeCodeEdit,
  writeClaudeCodeHookOutput,
} from './claude-code-edit-hook.ts';
export { type ClaudeCodeSearch, type RepoPathCheck, readClaudeCodeSearch } from './claude-code-search-hook.ts';
export { type EditedFunctions, findEditedFunctions } from './find-edited-functions.ts';
export {
  type CallerTest,
  type FunctionCaller,
  type FunctionImpact,
  findFunctionImpact,
  type ImpactFeature,
} from './find-function-impact.ts';
export { findSearchedFunctions } from './find-searched-functions.ts';
export { findTestCommand, listImpactTestFiles, type TestRunnerPackage } from './find-test-command.ts';
export { formatFunctionImpact } from './format-function-impact.ts';
export {
  type EditedLineRange,
  type EditImpactMap,
  type EditImpactReport,
  reportEditImpact,
} from './report-edit-impact.ts';
export { reportSearchImpact, type SearchImpactReport } from './report-search-impact.ts';
