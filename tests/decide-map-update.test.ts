import { describe, expect, it } from 'vitest';
import type { MapUpdateStatus } from '../src/code-map-contract/map-update-status-schema.ts';
import { decideMapUpdate } from '../src/show-code-map/web-page/map-view/decide-map-update.ts';

const CURRENT_STATUS: MapUpdateStatus = {
  branch: 'main',
  mapCommit: 'a1',
  branchCommit: 'a1',
  reasons: [],
  blockers: [],
};

describe('decideMapUpdate', () => {
  it('starts the update of an old map that nothing stops', () => {
    const status = { ...CURRENT_STATUS, branchCommit: 'b2', reasons: ['The map is at a1, and "main" is at b2.'] };
    expect(decideMapUpdate(status)).toBe('start');
  });

  it('starts the update when the repo has no stored map', () => {
    const { mapCommit: _noCommit, ...status } = CURRENT_STATUS;
    expect(decideMapUpdate({ ...status, reasons: ['The map is not stored in .antatlas/map.json.'] })).toBe('start');
  });

  it('waits when a blocker stops the update of an old map', () => {
    const status = {
      ...CURRENT_STATUS,
      reasons: ['1 project file with uncommitted changes: a.ts.'],
      blockers: ['Commit the changes in the project files first.'],
    };
    expect(decideMapUpdate(status)).toBe('wait');
  });

  it('starts when the server runs an update: the stored map can be before the namer', () => {
    expect(decideMapUpdate({ ...CURRENT_STATUS, isUpdating: true })).toBe('start');
  });

  it('does nothing when the map is current and nothing blocks it', () => {
    expect(decideMapUpdate(CURRENT_STATUS)).toBe('none');
  });

  it('waits on a current map when HEAD is on another commit: the page tells it', () => {
    const status = {
      ...CURRENT_STATUS,
      blockers: ['HEAD is not at the last commit of "main". Switch to "main" first.'],
    };
    expect(decideMapUpdate(status)).toBe('wait');
  });
});
