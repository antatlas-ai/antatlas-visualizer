import { useCallback, useEffect, useRef, useState } from 'react';
import type { CodeMap } from '../../../code-map-contract/code-map-schema.ts';
import type { MapUpdateStatus } from '../../../code-map-contract/map-update-status-schema.ts';
import { decideMapUpdate } from './decide-map-update.ts';
import { fetchMap } from './fetch-map.ts';
import { listenToCodeChanges } from './listen-to-code-changes.ts';
import type { MapUpdateProgress } from './MapUpdateBar.tsx';
import { fetchMapStatus, requestMapUpdate } from './request-map-update.ts';

/** The functions of the page that show the maps of the server. */
export interface MapDisplay {
  /** Shows a map of the server. The page draws it again only when it is different. */
  showMap: (map: CodeMap) => Promise<void>;
  /** The first map did not come: the page shows the problem. */
  onLoadError: (message: string) => void;
}

/** What the page shows about the stored map: the progress of an update, and the marks «✎ edited now». */
export interface StoredMapState {
  updateProgress: MapUpdateProgress;
  /** The project files with uncommitted changes, from the last status. Absent: no status came yet. */
  changedFiles: readonly string[] | undefined;
  /** The features of the stored map that wait for a split, from the last status (S36). */
  waitingSplitCount: number;
}

/** The time that the page shows the message of a good update, in milliseconds. */
const UPDATED_MESSAGE_TIME = 4000;

/**
 * The requests of the map and of its status. The hook loads the first map, updates an old map, and
 * listens to the changes of the code and to the return of the user to the page. It gives each map
 * to the page in the correct order: the answer of an older request does not replace a newer map.
 */
export function useStoredMap(display: MapDisplay): StoredMapState {
  // The functions of the last render: the listeners of the server stay connected after a render.
  const latestDisplay = useRef(display);
  useEffect(() => {
    latestDisplay.current = display;
  });

  const [updateProgress, setUpdateProgress] = useState<MapUpdateProgress>({ kind: 'idle' });
  // A check of the status or an update runs: a second one does not start at the same time.
  const isCheckingUpdate = useRef(false);
  // The user returned to the page during a check: one more check runs after it.
  const hasSkippedCheck = useRef(false);
  // Counts the maps that the hook gave to the page: the first load does not replace a newer map.
  const givenMapCount = useRef(0);
  // The last map that the page showed without an error. Absent until the page shows a map.
  const shownMap = useRef<CodeMap | undefined>(undefined);
  // The first map did not come, or the page could not show it: each check reads the map again
  // until the page shows a map.
  const hasFirstLoadFailed = useRef(false);
  // Counts the requests of the map: the answer of an older request does not replace a newer map.
  const mapRequestCount = useRef(0);
  // The project files with uncommitted changes, from the last status: the marks «✎ edited now».
  const [changedFiles, setChangedFiles] = useState<readonly string[] | undefined>();
  const [waitingSplitCount, setWaitingSplitCount] = useState(0);
  // Counts the requests of the status: the answer of an older request does not replace the files.
  const statusRequestCount = useRef(0);

  // Gives a map to the page. The hook keeps the map only when the page showed it without an error
  // and no newer map came: the next check reads a map again when ELK cannot lay it out.
  const giveMap = useCallback(async (map: CodeMap) => {
    const call = ++givenMapCount.current;
    await latestDisplay.current.showMap(map);
    if (call === givenMapCount.current) shownMap.current = map;
  }, []);

  // Reads the stored map again and gives it to the page. Only the answer of the last request
  // counts: a slow answer can hold an older map.
  const reloadMap = useCallback(async () => {
    const request = ++mapRequestCount.current;
    const map = await fetchMap();
    if (request === mapRequestCount.current) await giveMap(map);
  }, [giveMap]);

  // Reads the status of the stored map, and keeps its changed files and the number of the features
  // that wait for a split when no newer request started.
  const readMapStatus = useCallback(async (): Promise<MapUpdateStatus> => {
    const request = ++statusRequestCount.current;
    const status = await fetchMapStatus();
    if (request === statusRequestCount.current) {
      const files = status.changedFiles ?? [];
      // The same files keep the same list: the features and the layout do not change.
      const isSameList = (previous: readonly string[] | undefined): boolean =>
        previous?.length === files.length && previous.every((file, index) => file === files[index]);
      setChangedFiles((previous) => (isSameList(previous) ? previous : files));
      setWaitingSplitCount(status.waitingSplitCount ?? 0);
    }
    return status;
  }, []);

  // The page updates an old map itself, at once: the server builds and stores the map and names
  // the new features, then the page shows the new map. A blocker (uncommitted changes, HEAD on
  // another commit) is not an error: the bar tells it quietly, and the next check tries again.
  // Gives true when the server refused the update: a blocker came after the check of the status.
  const checkAndUpdateMap = useCallback(async (): Promise<boolean> => {
    try {
      const status = await readMapStatus().catch((error: unknown) => {
        throw new Error(`Cannot read the status of the map: ${formatError(error)}`);
      });
      const decision = decideMapUpdate(status);
      // Another page or `antatlas-viz build` stored a newer map: the page shows it. After a failed
      // first load, the page has no map: it reads the map again.
      const isMapToRead = shownMap.current ? status.mapCommit !== shownMap.current.commit : hasFirstLoadFailed.current;
      if (decision !== 'start' && isMapToRead) await reloadMap();
      if (decision === 'none') {
        // A problem of the namer stays until the next update: the user must see it.
        setUpdateProgress((previous) => (previous.kind === 'updated' ? previous : { kind: 'idle' }));
        return false;
      }
      if (decision === 'wait') {
        setUpdateProgress(formatWaiting(status));
        return false;
      }
      setUpdateProgress({ kind: 'updating', branch: status.branch, commit: status.branchCommit });
      const result = await requestMapUpdate().catch((error: unknown) => {
        throw new Error(`Cannot update the map: ${formatError(error)}`);
      });
      if ('status' in result) {
        setUpdateProgress(formatWaiting(result.status));
        return true;
      }
      // The map of the update is newer than the answer of a request that started before it.
      ++mapRequestCount.current;
      await giveMap(result.map);
      setUpdateProgress({
        kind: 'updated',
        branch: result.map.branch ?? status.branch,
        commit: result.map.commit,
        namingProblem: result.namingProblem,
      });
    } catch (error) {
      setUpdateProgress({ kind: 'failed', message: formatError(error) });
    }
    return false;
  }, [giveMap, reloadMap, readMapStatus]);

  // One check at a time. A return to the page during a check (the namer can take a minute) is not
  // lost: a new commit can come with it, so one more check runs after the current one. When the
  // server refused the update (for example, a commit came during the build), one more check tells
  // whether the blocker stays: the page has no button to start the update again.
  const updateOldMap = useCallback(async () => {
    if (isCheckingUpdate.current) {
      hasSkippedCheck.current = true;
      return;
    }
    isCheckingUpdate.current = true;
    let hasCheckedAfterRefusal = false;
    try {
      do {
        hasSkippedCheck.current = false;
        const isRefused = await checkAndUpdateMap();
        if (isRefused && !hasCheckedAfterRefusal) {
          hasCheckedAfterRefusal = true;
          hasSkippedCheck.current = true;
        }
      } while (hasSkippedCheck.current);
    } finally {
      isCheckingUpdate.current = false;
    }
  }, [checkAndUpdateMap]);

  useEffect(() => {
    const firstMapCount = givenMapCount.current;
    fetchMap()
      // An update gave a newer map during the first load: the first map does not replace it. A newer
      // request of the map that fails does not stop the first map.
      .then((map) => (givenMapCount.current === firstMapCount ? giveMap(map) : undefined))
      .catch((error: unknown) => {
        hasFirstLoadFailed.current = true;
        latestDisplay.current.onLoadError(String(error));
      });
    void updateOldMap();
    // The observer of the server tells each change of the code: a save, a commit, a checkout. The
    // page checks the map at once, also when it is not visible. After a change of the stored map
    // (an update or a review on another page, `antatlas-viz build`), it reads the map again.
    // A map that cannot be read now: the check of the status tells the problem.
    // A change of the code. During an update (the namer can take a minute), the next check of the
    // map waits for its end: the marks «✎ edited now» come from a read of the status of their own.
    const onCodeChange = (): void => {
      if (isCheckingUpdate.current) readMapStatus().catch(() => undefined);
      void updateOldMap();
    };
    const onMapChange = (): void => {
      reloadMap().catch(() => undefined);
      onCodeChange();
    };
    let hasConnected = false;
    const stopListening = listenToCodeChanges({
      // After a break of the connection, the page reads the map again: a review on another page or
      // the namer can change the map at the same commit, and the page did not get that event. The
      // first connection can come after the first check: a save between them gives the marks now.
      onConnect: () => {
        if (hasConnected) onMapChange();
        else onCodeChange();
        hasConnected = true;
      },
      onCodeChange,
      onMapChange,
    });
    // A second path: the user returns to the page. The server does no periodic work (S19).
    const onPageReturn = (): void => {
      if (document.visibilityState === 'visible') void updateOldMap();
    };
    document.addEventListener('visibilitychange', onPageReturn);
    window.addEventListener('focus', onPageReturn);
    return () => {
      stopListening();
      document.removeEventListener('visibilitychange', onPageReturn);
      window.removeEventListener('focus', onPageReturn);
    };
  }, [giveMap, reloadMap, readMapStatus, updateOldMap]);

  // The message of a good update goes away after a short time. A problem of the namer stays.
  useEffect(() => {
    if (updateProgress.kind !== 'updated' || updateProgress.namingProblem !== undefined) return;
    const timer = setTimeout(
      () => setUpdateProgress((previous) => (previous === updateProgress ? { kind: 'idle' } : previous)),
      UPDATED_MESSAGE_TIME,
    );
    return () => clearTimeout(timer);
  }, [updateProgress]);

  return { updateProgress, changedFiles, waitingSplitCount };
}

/** The bar of a blocker. On a current map, the blocker tells that HEAD is not at the commit of the map. */
function formatWaiting(status: MapUpdateStatus): MapUpdateProgress {
  return {
    kind: 'waiting',
    branch: status.branch,
    blockers: status.blockers,
    isMapCurrent: status.reasons.length === 0,
  };
}

/** The error as a line of the page, without the `Error:` prefix. */
function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
