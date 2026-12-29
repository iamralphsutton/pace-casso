"use client";

import { useEffect, useState } from "react";
import { fetchMapboxWalkingDirectionsJson } from "./mapboxClient";
import { streetNames, type StreetNames } from "./streetNames";
import type { LatLng } from "./turnCues";

/** a file must not wait longer than this for its street names */
const WAIT_MS = 6000;
const known = new Map<string, Promise<StreetNames>>();

/** the street each turn of a route leads into; null while they are on their way */
export function useStreetNames(line: LatLng[]): StreetNames | null {
  const key = JSON.stringify(line);
  const [got, setGot] = useState<{ key: string; names: StreetNames } | null>(null);
  useEffect(() => {
    let on = true;
    const set = (names: StreetNames) => on && setGot((was) => (was?.key === key && was.names.length ? was : { key, names }));
    let asked = known.get(key);
    if (!asked) {
      asked = streetNames(JSON.parse(key) as LatLng[], (coordinates) => fetchMapboxWalkingDirectionsJson({ coordinates, steps: true, overview: "false", language: "en" }));
      known.set(key, asked);
      // none at all is more likely a bad connection than a route without streets: ask again next time
      void asked.then((names) => names.some(Boolean) || known.delete(key));
    }
    void asked.then(set);
    const t = window.setTimeout(() => set([]), WAIT_MS);
    return () => {
      on = false;
      window.clearTimeout(t);
    };
  }, [key]);
  return got?.key === key ? got.names : null;
}
