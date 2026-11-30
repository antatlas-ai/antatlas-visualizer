import { z } from 'zod';

// The state of the stored map (`.antatlas/map.json`) against the target branch of the repo. The
// server gives it to the page, and the `build` command shows it. The page shows the reasons and an
// OK button that updates the map.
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
});

export type MapUpdateStatus = z.infer<typeof MapUpdateStatusSchema>;
