import { useEffect, useState } from "react";

/**
 * Subscribes to a CSS media query so components can branch on viewport size in
 * JS (e.g. render a desktop panel vs. a mobile drawer). SSR-safe default.
 */
export const useMediaQuery = (query: string): boolean => {
  const [matches, setMatches] = useState(
    () => typeof window !== "undefined" && window.matchMedia(query).matches
  );

  useEffect(() => {
    const mql = window.matchMedia(query);
    const handler = () => setMatches(mql.matches);
    handler();
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, [query]);

  return matches;
};
