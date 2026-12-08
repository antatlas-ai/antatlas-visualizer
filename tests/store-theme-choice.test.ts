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
  it('shows «Feature tree» without a stored choice (S55)', () => {
    expect(readThemeChoice(createStorage())).toBe('feature-tree');
    expect(readThemeChoice(undefined)).toBe('feature-tree');
  });

  it('keeps the choice of the user for the next visit: a stored `classic` («Code calls») wins', () => {
    const storage = createStorage();
    storeThemeChoice(storage, 'classic');
    expect(storage.values.get(THEME_STORAGE_KEY)).toBe('classic');
    expect(readThemeChoice(storage)).toBe('classic');
    storeThemeChoice(storage, 'feature-tree');
    expect(readThemeChoice(storage)).toBe('feature-tree');
  });

  it('keeps the choice «Code connections» for the next visit (S74b)', () => {
    const storage = createStorage();
    storeThemeChoice(storage, 'code-connections');
    expect(storage.values.get(THEME_STORAGE_KEY)).toBe('code-connections');
    expect(readThemeChoice(storage)).toBe('code-connections');
  });

  it('shows «Feature tree» for a value from before S55 and for a value that is not a theme', () => {
    const storage = createStorage();
    storage.setItem(THEME_STORAGE_KEY, 'experimental');
    expect(readThemeChoice(storage)).toBe('feature-tree');
    storage.setItem(THEME_STORAGE_KEY, 'radial');
    expect(readThemeChoice(storage)).toBe('feature-tree');
  });

  it('shows «Feature tree» and keeps nothing when the storage fails', () => {
    expect(readThemeChoice(brokenStorage)).toBe('feature-tree');
    expect(() => storeThemeChoice(brokenStorage, 'classic')).not.toThrow();
  });
});
