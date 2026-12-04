// ◆ Report the impact of a function (S57a): what a change of a function affects. This file is the only entrance of
// the feature.
export {
  type FunctionCaller,
  type FunctionImpact,
  findFunctionImpact,
  type ImpactFeature,
} from './find-function-impact.ts';
export { formatFunctionImpact } from './format-function-impact.ts';
