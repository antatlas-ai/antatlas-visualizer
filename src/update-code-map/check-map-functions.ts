import { readMapFile } from '../analysed-repo/map-file.ts';
import { findMissingFunctions, type Target } from '../build-code-map/index.ts';
import type { MapUpdateStatus } from '../code-map-contract/map-update-status-schema.ts';

/** The most functions that the check names. */
const NAMED_FUNCTION_COUNT = 20;

/**
 * `antatlas-viz check`: compares the functions of the code with the stored map (S40b), without the
 * model. Returns the exit code: 1 when a function of the code is not on the map. A map that is not at
 * the last commit, or a working tree that is not at its commit, is for other code: the check does not
 * compare them, and tells it. A newer feature file does not change the code: the check compares them.
 */
export async function runFunctionCheck(
  target: Target,
  mapStatus: Pick<MapUpdateStatus, 'branchCommit' | 'reasons' | 'blockers'>,
  output: { info: (text: string) => void; error: (text: string) => void },
): Promise<number> {
  const map = readMapFile(target.repoPath);
  if (!map) return 0;
  // The status comes from an earlier read of the map: the server can store another map after it.
  if (map.commit !== mapStatus.branchCommit || mapStatus.blockers.length > 0) {
    const problems = [...mapStatus.reasons, ...mapStatus.blockers].join(' ') || 'The map changed during the check.';
    output.error(`antatlas-viz: ⚠ the functions of the code are not compared with the map: ${problems}`);
    return 0;
  }
  const { functionCount, missing } = await findMissingFunctions(target, map);
  if (missing.length === 0) {
    output.info(`antatlas-viz: all of the ${functionCount} functions of the code are on the map.`);
    return 0;
  }
  output.info(`antatlas-viz: ${missing.length} of the ${functionCount} functions of the code are not on the map:`);
  for (const { name, file, line } of missing.slice(0, NAMED_FUNCTION_COUNT))
    output.info(`  ✗ ${name} — ${file}:${line}`);
  if (missing.length > NAMED_FUNCTION_COUNT) output.info(`  … and ${missing.length - NAMED_FUNCTION_COUNT} more`);
  output.info('antatlas-viz: `antatlas-viz build` builds the map again.');
  return 1;
}
