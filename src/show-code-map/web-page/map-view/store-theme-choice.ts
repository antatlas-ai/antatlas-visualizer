/**
 * A theme of the map: «Feature tree» shows the features as a metro map (S37a, S55), «Code calls» shows the code, and
 * «Code connections» shows the calls between the modules (S74b). The id `classic` of «Code calls» is the old name
 * (S70): it is the data of the users, thus it does not change.
 */
export type MapTheme = 'feature-tree' | 'classic' | 'code-connections';

const STORED_THEMES: readonly string[] = ['classic', 'code-connections'] satisfies MapTheme[];

/** The theme without a stored choice (S55). */
export const DEFAULT_THEME: MapTheme = 'feature-tree';

/** The part of the storage of the browser that the choice uses. A test gives a fake. */
export type ThemeStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** The key of the choice in the storage: one choice for each browser, host and port. */
export const THEME_STORAGE_KEY = 'antatlas-viz.theme';

/**
 * The theme that the user selected last: «Code calls» or «Code connections». Without a stored choice, for another
 * value (also `experimental`, the name of the metro map before S55, and `feature-tree`, the cards of S29b before S55),
 * or when the storage fails: «Feature tree».
 */
export function readThemeChoice(storage: ThemeStorage | undefined): MapTheme {
  try {
    const value = storage?.getItem(THEME_STORAGE_KEY);
    return value && STORED_THEMES.includes(value) ? (value as MapTheme) : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

/** Keeps the choice of the user. A storage that fails (a private window, blocked data) keeps nothing. */
export function storeThemeChoice(storage: ThemeStorage | undefined, theme: MapTheme): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The page still shows the theme; the next visit shows «Feature tree».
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
