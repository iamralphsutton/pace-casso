import { alongMeters, turnCues, type LatLng } from "./turnCues";

/** the map service takes this many points at a time */
const PER_REQUEST = 25;

type Step = { name?: string; distance?: number; maneuver?: { type?: string } };
type Directions = { routes?: { legs?: { steps?: Step[]; distance?: number }[] }[] };
/** one per turn, in the order of turnCues() */
export type StreetNames = (string | null)[];
export type AskDirections = (coordinates: LatLng[]) => Promise<unknown>;

/** a crossing or a footpath is not a street to look for a sign of */
const NOT_A_STREET = /^(crosswalk|sidewalk|walkway|footway|path|unnamed.*)$/i;

/** a name for less of the stretch than this is the street before it, or one it crosses */
const ENOUGH = 0.3;

/**
 * The points to ask about: the middle of every stretch between two turns, the
 * first and last stretch included. Walking from one to the next takes exactly
 * one turn. `m`: metres along the line; `ends`: where its stretch ends.
 */
export function stretchMiddles(line: LatLng[]): { at: LatLng; m: number; ends: number }[] {
  const cues = turnCues(line);
  const d = alongMeters(line);
  const total = d[d.length - 1] ?? 0;
  if (!cues.length) return [];
  const spots: number[] = [];
  let from = 0;
  for (const c of cues) {
    // the cues measure a straightened line, a little shorter than this one: go by the point they are at
    const i = line.findIndex((p, k) => k >= from && p[0] === c.lat && p[1] === c.lng);
    if (i >= 0) from = i;
    spots.push(d[from]);
  }
  const stops = [0, ...spots, total];
  let i = 0;
  return stops.slice(1).map((ends, k) => {
    const m = (stops[k] + ends) / 2;
    while (i < line.length - 2 && d[i + 1] < m) i++;
    const t = d[i + 1] > d[i] ? Math.max(0, Math.min(1, (m - d[i]) / (d[i + 1] - d[i]))) : 0;
    const at: LatLng = [line[i][0] + t * (line[i + 1][0] - line[i][0]), line[i][1] + t * (line[i + 1][1] - line[i][1])];
    return { at, m, ends };
  });
}

/**
 * The street each turn of the route leads into, in the order of turnCues();
 * null where the map has no name for it. Never throws: a route without
 * street names is still a route.
 */
export async function streetNames(line: LatLng[], ask: AskDirections): Promise<StreetNames> {
  const mids = stretchMiddles(line);
  /** per stretch: metres walked on each street */
  const walked = mids.map(() => new Map<string, number>());
  const starts: number[] = [];
  for (let a = 0; a < mids.length - 1; a += PER_REQUEST - 1) starts.push(a);
  await Promise.all(
    starts.map(async (a) => {
      const part = mids.slice(a, a + PER_REQUEST);
      const got = (await ask(part.map((p) => p.at)).catch(() => null)) as Directions | null;
      got?.routes?.[0]?.legs?.forEach((leg, k) => {
        if (!part[k + 1]) return;
        // it went another way than the route does, so its streets may not be ours
        const ours = part[k + 1].m - part[k].m;
        if (Math.abs((leg.distance ?? Infinity) - ours) > Math.max(25, ours * 0.25)) return;
        const turn = part[k].ends - part[k].m;
        let at = 0;
        for (const s of leg.steps ?? []) {
          const end = at + (s.distance ?? 0);
          const name = s.name?.split(/[;,]/)[0].trim();
          if (name && !NOT_A_STREET.test(name)) {
            const before = Math.min(end, turn) - Math.min(at, turn);
            for (const [stretch, m] of [[a + k, before], [a + k + 1, end - at - before]]) if (m > 0) walked[stretch].set(name, (walked[stretch].get(name) ?? 0) + m);
          }
          at = end;
        }
      });
    }),
  );
  return mids.slice(1).map((mid, k) => {
    const long = mid.ends - mids[k].ends;
    const [name, m] = [...walked[k + 1]].sort((x, y) => y[1] - x[1])[0] ?? [null, 0];
    return m >= long * ENOUGH ? name : null;
  });
}
