// The public entrance of the engine. Other modules import the engine only through this file
// (`tests/architecture.test.ts` checks it).

export { EngineError, findTarget, type Target } from '../call-graph/find-target.ts';
export { buildMap } from './build-map.ts';
