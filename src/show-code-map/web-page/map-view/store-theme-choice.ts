/**
 * A theme of the map: «Classic» shows the code, «Feature tree» shows only the features (S29b), and
 * «Experimental» shows the features as a metro map (S37a).
 */
export type MapTheme = 'classic' | 'feature-tree' | 'experimental';

/** A theme that shows only the features, with its own open groups. */
export type FeatureTheme = Exclude<MapTheme, 'classic'>;

/** The part of the storage of the browser that the choice uses. A test gives a fake. */
export type ThemeStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** The key of the choice in the storage: one choice for each browser, host and port. */
export const THEME_STORAGE_KEY = 'antatlas-viz.theme';

const THEMES: readonly MapTheme[] = ['classic', 'feature-tree', 'experimental'];

/** The theme that the user selected last. Without a stored choice, or when the storage fails: «Classic». */
export function readThemeChoice(storage: ThemeStorage | undefined): MapTheme {
  try {
    const stored = storage?.getItem(THEME_STORAGE_KEY);
    return THEMES.find((theme) => theme === stored) ?? 'classic';
  } catch {
    return 'classic';
  }
}

/** Keeps the choice of the user. A storage that fails (a private window, blocked data) keeps nothing. */
export function storeThemeChoice(storage: ThemeStorage | undefined, theme: MapTheme): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The page still shows the theme; the next visit shows «Classic».
  }
}

/** The storage of the browser, or nothing when the browser refuses access to it. */
export function findBrowserStorage(): ThemeStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
