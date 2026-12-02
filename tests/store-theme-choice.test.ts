import { describe, expect, it } from 'vitest';
import {
  readThemeChoice,
  storeThemeChoice,
  THEME_STORAGE_KEY,
  type ThemeStorage,
} from '../src/show-code-map/web-page/map-view/store-theme-choice.ts';

function createStorage(): ThemeStorage & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

const brokenStorage: ThemeStorage = {
  getItem: () => {
    throw new Error('The access to the storage is blocked');
  },
  setItem: () => {
    throw new Error('The storage is full');
  },
};

describe('the choice of the theme', () => {
  it('shows «Classic» without a stored choice', () => {
    expect(readThemeChoice(createStorage())).toBe('classic');
    expect(readThemeChoice(undefined)).toBe('classic');
  });

  it('keeps the choice of the user for the next visit', () => {
    const storage = createStorage();
    storeThemeChoice(storage, 'feature-tree');
    expect(storage.values.get(THEME_STORAGE_KEY)).toBe('feature-tree');
    expect(readThemeChoice(storage)).toBe('feature-tree');
    storeThemeChoice(storage, 'experimental');
    expect(readThemeChoice(storage)).toBe('experimental');
  });

  it('shows «Classic» for a stored value that is not a theme', () => {
    const storage = createStorage();
    storage.setItem(THEME_STORAGE_KEY, 'radial');
    expect(readThemeChoice(storage)).toBe('classic');
  });

  it('shows «Classic» and keeps nothing when the storage fails', () => {
    expect(readThemeChoice(brokenStorage)).toBe('classic');
    expect(() => storeThemeChoice(brokenStorage, 'feature-tree')).not.toThrow();
  });
});
