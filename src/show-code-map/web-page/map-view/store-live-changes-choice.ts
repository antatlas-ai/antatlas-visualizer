/** The part of the storage of the browser that the choice uses. A test gives a fake. */
export type LiveChangesStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** The key of the choice in the storage: one choice for each browser, host and port. */
export const LIVE_CHANGES_STORAGE_KEY = 'antatlas-viz.live-changes';

/**
 * Tells if the page shows the live changes (S30): the features with uncommitted files pulse in
 * amber. Without a stored choice, or when the storage fails, the switch is on.
 */
export function readLiveChangesChoice(storage: LiveChangesStorage | undefined): boolean {
  try {
    return storage?.getItem(LIVE_CHANGES_STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Keeps the choice of the user. A storage that fails (a private window, blocked data) keeps nothing. */
export function storeLiveChangesChoice(storage: LiveChangesStorage | undefined, isOn: boolean): void {
  try {
    storage?.setItem(LIVE_CHANGES_STORAGE_KEY, isOn ? 'on' : 'off');
  } catch {
    // The page still uses the choice; the next visit shows the live changes.
  }
}
