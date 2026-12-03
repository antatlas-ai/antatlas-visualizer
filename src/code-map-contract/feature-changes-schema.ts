import { z } from 'zod';

// The changes of the code of a new or changed feature since the last view of the user (S50): the
// answer of `GET /api/features/changes`. The server reads them with git, and the page shows them.

/** A full commit id: SHA-1 or SHA-256. Only a commit id goes to git, never an option. */
export const CommitIdSchema = z.string().regex(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/, 'not a commit id');

// `added` — the file did not exist at the last view. `removed` — the file does not exist now.
// `modified` — the file changed. `unchanged` — the file is the same as at the last view: a later
// commit removed the change.
export const FileChangeStateSchema = z.enum(['added', 'modified', 'removed', 'unchanged']);

// A line of a part: `added` (+), `removed` (−), or `context` (the same at the last view and now).
export const DiffLineSchema = z.object({
  kind: z.enum(['added', 'removed', 'context']),
  text: z.string(),
});

// A part of the changes of a file: the changed lines with 3 lines of context (a hunk of git).
export const DiffPartSchema = z.object({
  /** The first line of the part at the last view and now (1-based). 0: the file has no lines on that side. */
  oldLine: z.number().int().min(0),
  newLine: z.number().int().min(0),
  /** The line of the code above the part that git shows, usually the function that holds the part. */
  heading: z.string().min(1).optional(),
  lines: z.array(DiffLineSchema).min(1),
});

// A changed file of the feature. Without the commit of the last view (see `problem` of the changes),
// the file shows its last change: `lastChange` is the last commit that changed it, up to the commit of
// the map, and `diff` has the lines of that commit. `diff` is absent when git has no commit of the file:
// then `state` comes from the marks of the map: `added` for a file of `newModules`, else `modified`.
export const FileChangeSchema = z.object({
  /** The path from the repo root, with `/` as the separator. */
  file: z.string().min(1),
  state: FileChangeStateSchema,
  lastChange: z.object({ commit: z.string().min(1), subject: z.string() }).optional(),
  diff: z
    .object({
      addedLineCount: z.number().int().min(0),
      removedLineCount: z.number().int().min(0),
      parts: z.array(DiffPartSchema),
    })
    .optional(),
});

// Why each file shows only its last change, not all of the changes since the last view:
// `last-view-unknown` — the mark has no commit of the last view (a mark from before S50);
// `commit-unknown` — git does not know the commit of the last view, or the commit of the map (for
// example, after a rebase).
export const FeatureChangesProblemSchema = z.enum(['last-view-unknown', 'commit-unknown']);

// A changed function of a feature (S53): its file, its name and its first line at the commit of the map (as
// `changedFunctions` of the map), the state of its file, and only the parts of the changes of its lines. The
// top-level code of a file has the name of the file. `lastChange`: as in a file change.
export const FunctionChangeSchema = z.object({
  file: z.string().min(1),
  name: z.string().min(1),
  line: z.number().int().min(1),
  state: FileChangeStateSchema,
  addedLineCount: z.number().int().min(0),
  removedLineCount: z.number().int().min(0),
  parts: z.array(DiffPartSchema),
  lastChange: z.object({ commit: z.string().min(1), subject: z.string() }).optional(),
});

// The changes of one marked feature (S53): the selected feature, or a feature below it. `functions` — a mark of
// the rule by function (S52). `files` — a mark of the rule by file (before S52): each changed file, as in S50.
export const FeatureChangeGroupSchema = z.object({
  featureId: z.string().min(1),
  featureName: z.string().min(1),
  change: z.enum(['new', 'changed']),
  /** The commit of the last view of the user. Absent: the map does not know it. */
  changedSince: z.string().min(1).optional(),
  problem: FeatureChangesProblemSchema.optional(),
  functions: z.array(FunctionChangeSchema),
  files: z.array(FileChangeSchema),
});

// The answer of `GET /api/features/changes` (S50, S53): the changes of the selected feature and of the marked
// features below it, in the order of the map. An empty list: no change since the last view.
export const FeatureChangesSchema = z.object({
  featureId: z.string().min(1),
  /** The commit of the map: the changes go from `changedSince` of each group to it. */
  commit: z.string().min(1),
  groups: z.array(FeatureChangeGroupSchema),
});

export type FileChangeState = z.infer<typeof FileChangeStateSchema>;
export type DiffLine = z.infer<typeof DiffLineSchema>;
export type DiffPart = z.infer<typeof DiffPartSchema>;
export type FileChange = z.infer<typeof FileChangeSchema>;
export type FeatureChangesProblem = z.infer<typeof FeatureChangesProblemSchema>;
export type FunctionChange = z.infer<typeof FunctionChangeSchema>;
export type FeatureChangeGroup = z.infer<typeof FeatureChangeGroupSchema>;
export type FeatureChanges = z.infer<typeof FeatureChangesSchema>;
