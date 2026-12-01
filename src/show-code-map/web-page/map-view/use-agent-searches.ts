import { useEffect, useMemo, useState } from 'react';
import {
  addAgentSearchEvent,
  findNextLightChange,
  findSearchLights,
  type SearchLights,
  type ShownSearch,
} from './find-search-lights.ts';
import { listenToAgentSearches } from './listen-to-agent-searches.ts';

/** The clock of the page. The logic of the lights takes the time as an argument: its tests give it. */
const readTime = (): number => Date.now();

/**
 * The violet lights of the searches of the agents (S31b). The page listens to the searches only
 * while `isOn` (the switch «Live changes»). The lights change at each event, at the end of a pulse,
 * and at each step of a trace.
 */
export function useAgentSearches(isOn: boolean): SearchLights {
  const [searches, setSearches] = useState<readonly ShownSearch[]>([]);
  const [now, setNow] = useState(readTime);

  useEffect(() => {
    if (!isOn) return;
    const stopListening = listenToAgentSearches((event) => {
      const receivedAt = readTime();
      setSearches((previous) => addAgentSearchEvent(previous, event, receivedAt));
      setNow(receivedAt);
    });
    return () => {
      stopListening();
      setSearches([]);
    };
  }, [isOn]);

  useEffect(() => {
    const nextChange = findNextLightChange(searches, now);
    if (nextChange === undefined) return;
    const timer = setTimeout(() => setNow(readTime()), Math.max(0, nextChange - readTime()));
    return () => clearTimeout(timer);
  }, [searches, now]);

  return useMemo(() => findSearchLights(searches, now), [searches, now]);
}
