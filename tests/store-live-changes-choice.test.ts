import { describe, expect, it } from 'vitest';
import {
  LIVE_CHANGES_STORAGE_KEY,
  type LiveChangesStorage,
  readLiveChangesChoice,
  storeLiveChangesChoice,
} from '../src/show-code-map/web-page/map-view/store-live-changes-choice.ts';

function createStorage(): LiveChangesStorage & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

const brokenStorage: LiveChangesStorage = {
  getItem: () => {
    throw new Error('The access to the storage is blocked');
  },
  setItem: () => {
    throw new Error('The storage is full');
  },
};

describe('the choice of the switch «Live changes»', () => {
  it('is on without a stored choice', () => {
    expect(readLiveChangesChoice(createStorage())).toBe(true);
    expect(readLiveChangesChoice(undefined)).toBe(true);
  });

  it('keeps the choice of the user for the next visit', () => {
    const storage = createStorage();
    storeLiveChangesChoice(storage, false);
    expect(storage.values.get(LIVE_CHANGES_STORAGE_KEY)).toBe('off');
    expect(readLiveChangesChoice(storage)).toBe(false);
    storeLiveChangesChoice(storage, true);
    expect(readLiveChangesChoice(storage)).toBe(true);
  });

  it('is on and keeps nothing when the storage fails', () => {
    expect(readLiveChangesChoice(brokenStorage)).toBe(true);
    expect(() => storeLiveChangesChoice(brokenStorage, false)).not.toThrow();
  });
});
