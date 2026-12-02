// The public entrance of the feature that builds the code map. Other features import it only
// through this file (`tests/architecture.test.ts` checks it).

export { buildMap } from './build-map.ts';
export { type FunctionCoverage, findMissingFunctions } from './find-missing-functions.ts';
export { EngineError, findTarget, type Target } from './read-call-graph/find-target.ts';
