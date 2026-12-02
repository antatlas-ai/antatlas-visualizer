import type { Feature } from '../../../code-map-contract/code-map-schema.ts';

/** A feature on the page, with the files of its modules that have uncommitted changes. */
export interface FeatureEdits {
  /** Absent: no module of the feature and no file near it has uncommitted changes. */
  editedFiles?: readonly string[] | undefined;
  /** The files of `editedFiles` that are in no feature (S39a). Absent: none. */
  outsideFiles?: readonly string[] | undefined;
}

/** The changed files of the code that are in no feature, for example a new file that no code imports (S39a). */
export interface OutsideEdits {
  /** The files that a feature shows as its own edits: it has other files in their folder. */
  filesById: Map<string, readonly string[]>;
  /** The files of the folders without a feature: «Not reached» shows them. */
  unreachedFiles: readonly string[];
}

/**
 * The features whose `modules` have a changed file, and their changed files («✎ edited now»). A
 * shared file marks each feature that uses it. The map does not change: the marks come from the
 * working tree, without a build. A feature without a changed file is not in the result.
 */
export function findEditedFeatures(
  features: readonly Feature[],
  changedFiles: readonly string[],
): Map<string, readonly string[]> {
  const editedFilesById = new Map<string, readonly string[]>();
  if (changedFiles.length === 0) return editedFilesById;
  const changedFileSet = new Set(changedFiles);
  for (const feature of features) {
    const editedFiles = feature.modules.filter((file) => changedFileSet.has(file));
    if (editedFiles.length > 0) editedFilesById.set(feature.id, editedFiles);
  }
  return editedFilesById;
}

/**
 * The changed files that are in no feature. Each one marks the features that have a file in the same
 * folder, but not the features below them: a folder with many files has a file of most of the features.
 * Without such a feature, the file marks «Not reached». Only a file with the extension of a file of the
 * map counts: a configuration file is not code. `mapFiles` are the files of the map.
 */
export function findOutsideEdits(
  features: readonly Pick<Feature, 'id' | 'modules' | 'parent'>[],
  changedFiles: readonly string[],
  mapFiles: Iterable<string>,
): OutsideEdits {
  const filesById = new Map<string, string[]>();
  const unreachedFiles: string[] = [];
  if (changedFiles.length === 0) return { filesById, unreachedFiles };
  const modules = new Set(features.flatMap((feature) => feature.modules));
  const extensions = new Set([...mapFiles].map(findExtension));
  extensions.delete('');
  for (const file of changedFiles) {
    if (modules.has(file) || !extensions.has(findExtension(file))) continue;
    const topFeatures = findTopFeaturesOfFolder(features, findFolder(file));
    if (topFeatures.length === 0) unreachedFiles.push(file);
    for (const { id } of topFeatures) filesById.set(id, [...(filesById.get(id) ?? []), file]);
  }
  return { filesById, unreachedFiles };
}

/** The features with a file in the folder, without the features below them. */
function findTopFeaturesOfFolder<Item extends Pick<Feature, 'id' | 'modules' | 'parent'>>(
  features: readonly Item[],
  folder: string,
): Item[] {
  const parentById = new Map(features.map(({ id, parent }) => [id, parent]));
  const featuresOfFolder = features.filter(({ modules }) => modules.some((file) => findFolder(file) === folder));
  const ids = new Set(featuresOfFolder.map(({ id }) => id));
  return featuresOfFolder.filter(({ parent }) => {
    for (let id = parent; id !== undefined; id = parentById.get(id)) if (ids.has(id)) return false;
    return true;
  });
}

/** The folder of a file: `''` for the repo root. */
function findFolder(file: string): string {
  return file.slice(0, file.lastIndexOf('/') + 1);
}

/** The extension of a file with its point: `.ts`. Empty: the file has none, or its name starts with the point. */
function findExtension(file: string): string {
  const name = file.slice(file.lastIndexOf('/') + 1);
  const point = name.lastIndexOf('.');
  return point > 0 ? name.slice(point) : '';
}

/**
 * The features of the page with their «✎ edited» marks: the same items when no module changed.
 * With the switch «Live changes» off, no feature has a mark (S30). `outsideFilesById` has the edits near
 * a feature (`findOutsideEdits`).
 */
export function markEditedFeatures<Item extends Feature & FeatureEdits>(
  features: readonly Item[],
  changedFiles: readonly string[],
  isLiveChangesOn: boolean,
  outsideFilesById: OutsideEdits['filesById'] = new Map(),
): readonly Item[] {
  if (!isLiveChangesOn) return features;
  const editedFilesById = findEditedFeatures(features, changedFiles);
  if (editedFilesById.size === 0 && outsideFilesById.size === 0) return features;
  return features.map((feature) => {
    const ownFiles = editedFilesById.get(feature.id) ?? [];
    const outsideFiles = outsideFilesById.get(feature.id);
    if (outsideFiles) return { ...feature, editedFiles: [...ownFiles, ...outsideFiles], outsideFiles };
    return ownFiles.length > 0 ? { ...feature, editedFiles: ownFiles } : feature;
  });
}
