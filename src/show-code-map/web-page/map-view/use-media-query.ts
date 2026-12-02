import { useEffect, useState } from 'react';

/** Below this width, a theme of the features is an indented list: the page scrolls, and it has no zoom. */
export const NARROW_SCREEN = '(max-width: 640px)';

/** The media query of the browser matches now, and after each change of the window. */
export function useMediaQuery(query: string): boolean {
  const [isMatch, setIsMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = (): void => setIsMatch(media.matches);
    media.addEventListener('change', onChange);
    setIsMatch(media.matches);
    return () => media.removeEventListener('change', onChange);
  }, [query]);
  return isMatch;
}

/** The user asks for less motion: the view moves at once. */
export function isMotionReduced(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
