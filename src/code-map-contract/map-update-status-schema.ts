import { z } from 'zod';

// The state of the stored map (`.antatlas/map.json`) against the target branch of the repo. The
// server gives it to the page, and the `build` command shows it. The page starts the update itself
// when the map needs one and no blocker stops it.
export const MapUpdateStatusSchema = z.object({
  /** The target branch, for example `main`. */
  branch: z.string().min(1),
  /** The commit of the stored map. Absent: the repo has no stored map that the tool can read. */
  mapCommit: z.string().min(1).optional(),
  /** The last commit of the target branch. Absent: git cannot give it. */
  branchCommit: z.string().min(1).optional(),
  /** Why the map needs an update. Empty: the map is current. */
  reasons: z.array(z.string().min(1)),
  /** Why the update cannot start now. Empty: it can start. */
  blockers: z.array(z.string().min(1)),
  /**
   * The project files with uncommitted changes, from the repo root, without the tests (S42a): the page
   * marks the features whose modules have them («✎ edited now»). Absent: no such file changed.
   */
  changedFiles: z.array(z.string().min(1)).optional(),
  /**
   * The server runs an update now. The stored map can be between its two writes (before the
   * namer): the page waits for the result of the update.
   */
  isUpdating: z.boolean().optional(),
  /**
   * The features of the stored map that the namer splits (S36): a split that failed waits for the
   * next run of the namer. The page tells it, and does not start the namer for it. Absent: the
   * server does not count them.
   */
  waitingSplitCount: z.number().int().min(0).optional(),
});

export type MapUpdateStatus = z.infer<typeof MapUpdateStatusSchema>;
