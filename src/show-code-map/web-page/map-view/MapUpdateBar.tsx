/** The length of a commit id on the page, as `git log --oneline` shows it. */
const SHORT_COMMIT_LENGTH = 7;

/**
 * The state of the update that the page starts itself. `updating`: the update runs, to the last
 * commit of the branch. `updated`: the new map is on the page. `waiting`: a blocker stops the
 * update now, and the page tries again later; with `isMapCurrent`, the map needs no update, but
 * HEAD is not at its commit. `failed`: the update or the check did not work.
 */
export type MapUpdateProgress =
  | { kind: 'idle' }
  | { kind: 'updating'; branch: string; commit?: string | undefined }
  | { kind: 'updated'; branch: string; commit?: string | undefined; namingProblem?: string | undefined }
  | { kind: 'waiting'; branch: string; blockers: string[]; isMapCurrent: boolean }
  | { kind: 'failed'; message: string };

interface Props {
  progress: MapUpdateProgress;
}

// The bar below the header: the update of the map that runs, its result, or why it waits. The
// page starts the update itself: the bar has no button.
export function MapUpdateBar({ progress }: Props) {
  if (progress.kind === 'idle') return null;
  return (
    <section className={`map-update map-update--${progress.kind}`} aria-label="The update of the map" role="status">
      {progress.kind === 'updating' && (
        <>
          <span className="map-update__spinner" aria-hidden="true" />
          <span>Updating the map to {formatBranchCommit(progress.branch, progress.commit)}…</span>
          <span className="map-update__note">The names of the new features can take a minute.</span>
        </>
      )}
      {progress.kind === 'updated' && (
        <>
          <span>✓ The map is updated to {formatBranchCommit(progress.branch, progress.commit)}.</span>
          {progress.namingProblem && <span className="map-update__problem">{progress.namingProblem}</span>}
        </>
      )}
      {progress.kind === 'waiting' && (
        <span>
          ⏸ {progress.isMapCurrent ? `The map is current for ${progress.branch}.` : 'The map updates later.'}{' '}
          {progress.blockers.join(' ')}
        </span>
      )}
      {progress.kind === 'failed' && (
        <>
          <span className="map-update__problem">{progress.message}</span>
          <span className="map-update__note">The page tries again when you return to it.</span>
        </>
      )}
    </section>
  );
}

function formatBranchCommit(branch: string, commit: string | undefined): string {
  return commit ? `${branch} ${commit.slice(0, SHORT_COMMIT_LENGTH)}` : branch;
}
