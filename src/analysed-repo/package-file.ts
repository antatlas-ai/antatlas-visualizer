import { z } from 'zod';
import { isFileInRepo, readRepoFile } from './repo-files.ts';

/** The path of the package file from the root of the analysed repo. */
export const PACKAGE_FILE_PATH = 'package.json';

/**
 * The parts of the package file that tell the test runner of the repo (S65). The schema checks only these parts: the
 * other fields of the file can have any shape. Only the names of the dependencies are used.
 */
const PackageFileSchema = z.object({
  scripts: z.object({ test: z.string().optional() }).optional(),
  dependencies: z.record(z.string(), z.unknown()).optional(),
  devDependencies: z.record(z.string(), z.unknown()).optional(),
});

export type PackageFile = z.infer<typeof PackageFileSchema>;

/**
 * The package file at the root of the repo. `undefined` when the repo has no package file. A file that cannot be
 * read, that is not JSON, or whose checked parts have a wrong shape is an error.
 */
export function readPackageFile(repoPath: string): PackageFile | undefined {
  if (!isFileInRepo(repoPath, PACKAGE_FILE_PATH)) return undefined;
  const text = readRepoFile(repoPath, PACKAGE_FILE_PATH);
  if (text === undefined) throw new Error(`${PACKAGE_FILE_PATH} cannot be read`);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new Error(`${PACKAGE_FILE_PATH} is not valid JSON: ${(error as Error).message}`);
  }
  const parsed = PackageFileSchema.safeParse(json);
  if (!parsed.success) throw new Error(`${PACKAGE_FILE_PATH} is not correct:\n${z.prettifyError(parsed.error)}`);
  return parsed.data;
}
