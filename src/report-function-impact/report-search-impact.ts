import { CommitIdSchema } from '../code-map-contract/feature-changes-schema.ts';
import { listFirstItems, toOneLineValue } from '../code-map-contract/to-one-line-value.ts';
import { findFunctionImpact } from './find-function-impact.ts';
import { findSearchedFunctions } from './find-searched-functions.ts';
import type { TestRunnerPackage } from './find-test-command.ts';
import { formatFunctionImpact } from './format-function-impact.ts';
import { type EditImpactMap, formatTestCommandLine } from './report-edit-impact.ts';

// The report after a search of a coding agent for the name of a function (S63a): the hook of the searches uses it.
// The lines are the lines of the map: the report does not read git.

/**
 * The text of the report and the number of the functions of the map with a searched name, or the problem that stops
 * it. The hook gives the report to the agent only when a function of the map has a searched name.
 */
export type SearchImpactReport = { text: string; searchedFunctionCount: number } | { problem: string };

/**
 * The impact of the functions of the map with a searched name: the first line, then the report of each function
 * (`formatFunctionImpact`: the same blocks and the same limit of 2,048 bytes as the report of an edit). The first line
 * shows the first 5 names, then «and N more». A commit of the map that is not a full commit id is a problem: the
 * report does not show it, as the report of an edit (qa of S59).
 */
export function reportSearchImpact({
  map,
  names,
  packageFile,
}: {
  map: EditImpactMap;
  names: readonly string[];
  /** The package file of the repo (S65): it tells the test runner of the line `run:`. Absent: no line `run:`. */
  packageFile?: TestRunnerPackage;
}): SearchImpactReport {
  if (!CommitIdSchema.safeParse(map.commit).success) {
    return { problem: 'the commit of the stored map is not a full commit id' };
  }
  const uniqueNames = [...new Set(names)];
  const functionKeys = findSearchedFunctions(map, uniqueNames);
  const impacts = findFunctionImpact(map, functionKeys);
  const impactText = formatFunctionImpact(impacts);
  const namesText = listFirstItems(uniqueNames, (name) => toOneLineValue(name)).join(', ');
  const firstLine = `The functions of the map with the searched name ${namesText} (the map at ${map.commit.slice(0, 7)}):`;
  return {
    text: [firstLine, ...(impactText === '' ? [] : [impactText]), ...formatTestCommandLine(packageFile, impacts)].join(
      '\n',
    ),
    searchedFunctionCount: functionKeys.size,
  };
}
