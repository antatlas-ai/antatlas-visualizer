import type { Feature } from '../../../code-map-contract/code-map-schema.ts';

/** A feature on the page, with the files of its modules that have uncommitted changes. */
export interface FeatureEdits {
  /** Absent: no module of the feature has uncommitted changes. */
  editedFiles?: readonly string[] | undefined;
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
 * The features of the page with their «✎ edited» marks: the same items when no module changed.
 * With the switch «Live changes» off, no feature has a mark (S30).
 */
export function markEditedFeatures<Item extends Feature & FeatureEdits>(
  features: readonly Item[],
  changedFiles: readonly string[],
  isLiveChangesOn: boolean,
): readonly Item[] {
  const editedFilesById = findEditedFeatures(features, isLiveChangesOn ? changedFiles : []);
  if (editedFilesById.size === 0) return features;
  return features.map((feature) => {
    const editedFiles = editedFilesById.get(feature.id);
    return editedFiles ? { ...feature, editedFiles } : feature;
  });
}
