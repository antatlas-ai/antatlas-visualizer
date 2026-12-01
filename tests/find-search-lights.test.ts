import { describe, expect, it } from 'vitest';
import type { AgentSearchEvent } from '../src/code-map-contract/agent-search-event-schema.ts';
import {
  addAgentSearchEvent,
  describeSearchResult,
  findFileLight,
  findNextLightChange,
  findSearchLights,
  type ShownSearch,
} from '../src/show-code-map/web-page/map-view/find-search-lights.ts';

/** The start of a search of Claude Code in the folder `src/store`, at the time of the log 1000. */
const START: AgentSearchEvent = {
  id: 'claude-code:call-1',
  agent: 'claude-code',
  phase: 'start',
  startedAt: 1_000,
  summary: 'rg save',
  files: ['src/log.ts'],
  folders: ['src/store'],
};
/** The end of the same search: it took 840 ms in the log. */
const END: AgentSearchEvent = {
  ...START,
  phase: 'end',
  endedAt: 1_840,
  files: ['src/store/save.ts', 'src/log.ts'],
  folders: [],
};

/** The searches after the events, each with the time when the page got it. */
function receive(...events: [AgentSearchEvent, number][]): readonly ShownSearch[] {
  return events.reduce<readonly ShownSearch[]>(
    (searches, [event, receivedAt]) => addAgentSearchEvent(searches, event, receivedAt),
    [],
  );
}

describe('findSearchLights', () => {
  it('pulses only the named files while the search runs: a named folder does not light each of its files', () => {
    // `grep -r save src/` reads each file of `src/`, but only its matches tell where the agent looks.
    // A pulse on each file of the folder lights the full map (the remark of the owner during S33).
    const lights = findSearchLights(receive([START, 50_000]), 50_300);
    expect(findFileLight(lights, 'src/log.ts')).toEqual({ kind: 'searching' });
    expect(findFileLight(lights, 'src/store/save.ts')).toBeUndefined();
    expect(findFileLight(lights, 'src/storehouse.ts')).toBeUndefined();
    expect(lights.lastSearch?.end).toBeUndefined();
  });

  it('keeps a trace of the files with a match after the end, in 5 steps of 2 s, then no light', () => {
    const searches = receive([START, 50_000], [END, 50_900]);
    const traceAt = (now: number) => findFileLight(findSearchLights(searches, now), 'src/store/save.ts');
    expect(traceAt(50_900)).toEqual({ kind: 'trace', step: 1 });
    expect(traceAt(52_899)).toEqual({ kind: 'trace', step: 1 });
    expect(traceAt(52_900)).toEqual({ kind: 'trace', step: 2 });
    expect(traceAt(60_899)).toEqual({ kind: 'trace', step: 5 });
    expect(traceAt(60_900)).toBeUndefined();
    // The folder does not pulse after the end: only the files with a match keep the trace.
    expect(findFileLight(findSearchLights(searches, 51_000), 'src/store/other.ts')).toBeUndefined();
  });

  it('pulses a search of Codex for its real time after the page gets the start and the end together', () => {
    const codexStart = { ...START, id: 'codex:exec-1', agent: 'codex' as const };
    const codexEnd = { ...END, id: 'codex:exec-1', agent: 'codex' as const };
    const searches = receive([codexStart, 70_000], [codexEnd, 70_000]);
    expect(findFileLight(findSearchLights(searches, 70_839), 'src/store/save.ts')).toEqual({ kind: 'searching' });
    expect(findFileLight(findSearchLights(searches, 70_840), 'src/store/save.ts')).toEqual({ kind: 'trace', step: 1 });
  });

  it('gives a file the brightest light of its searches, and a new search lights it again at once', () => {
    const second: AgentSearchEvent = { ...START, id: 'claude-code:call-2', files: [], folders: [] };
    const secondEnd: AgentSearchEvent = { ...second, phase: 'end', endedAt: 1_100, files: ['src/store/save.ts'] };
    const searches = receive([START, 50_000], [END, 50_900], [second, 57_000], [secondEnd, 57_100]);
    expect(findFileLight(findSearchLights(searches, 57_050), 'src/store/save.ts')).toEqual({ kind: 'searching' });
    expect(findFileLight(findSearchLights(searches, 57_200), 'src/store/save.ts')).toEqual({ kind: 'trace', step: 1 });
    expect(findSearchLights(searches, 57_200).lastSearch?.id).toBe('claude-code:call-2');
  });

  it('stops a search without its end after 2 minutes', () => {
    const searches = receive([START, 50_000]);
    expect(findFileLight(findSearchLights(searches, 169_999), 'src/log.ts')).toEqual({ kind: 'searching' });
    expect(findSearchLights(searches, 170_000).files.size).toBe(0);
  });
});

describe('findNextLightChange', () => {
  it('gives the end of the pulse, then each step of the trace, then nothing', () => {
    const searches = receive([START, 50_000], [END, 50_000]);
    expect(findNextLightChange(searches, 50_000)).toBe(50_840);
    expect(findNextLightChange(searches, 50_840)).toBe(52_840);
    expect(findNextLightChange(searches, 58_840)).toBe(60_840);
    expect(findNextLightChange(searches, 60_840)).toBeUndefined();
  });
});

describe('describeSearchResult', () => {
  it('tells the number of the files and the real time, or that the search runs', () => {
    expect(describeSearchResult(receive([START, 1])[0] as ShownSearch)).toBe('searching…');
    expect(describeSearchResult(receive([START, 1], [END, 2])[0] as ShownSearch)).toBe('→ 2 files · 0.84 s');
  });
});
