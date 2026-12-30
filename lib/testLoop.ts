import { haversineMeters } from "./haversine";
import { streetNames, type StreetNames } from "./streetNames";
import { alongMeters, turnCues, type LatLng } from "./turnCues";

/**
 * A short loop from wherever the runner is standing, for the voice test
 * (Ralph, Dec 29: he is in Fort Lauderdale tomorrow, not at Tompkins Square).
 * A few circles through the start are walked by the map service, and the one
 * that is most like a lap around some blocks is kept.
 */
export type Loop = { line: LatLng[]; meters: number; streets: StreetNames };
export type AskRoute = (coordinates: LatLng[]) => Promise<unknown>;

const SIDES = 8;
const RADII_M = [130, 190];
/** points this close are the same place on the way out and back */
const SAME_M = 2;
/** hearing the street names is the test: this many of the best loops are asked for theirs */
const NAMED = 5;

/** start, three points around a circle that passes through it, and the start again */
export function circleStops(start: LatLng, bearingDeg: number, radiusM: number): LatLng[] {
  const kx = 111320 * Math.cos((start[0] * Math.PI) / 180);
  const b = (bearingDeg * Math.PI) / 180;
  const cx = Math.sin(b) * radiusM;
  const cy = Math.cos(b) * radiusM;
  const at = (turn: number): LatLng => {
    const a = b + Math.PI + (turn * Math.PI) / 180;
    return [start[0] + (cy + Math.cos(a) * radiusM) / 110540, start[1] + (cx + Math.sin(a) * radiusM) / kx];
  };
  return [start, at(90), at(180), at(270), start];
}

/** a stop in the middle of a block is walked to and back: take those side trips out */
export function dropSideTrips(line: LatLng[]): LatLng[] {
  const out: LatLng[] = [];
  for (const p of line) {
    if (out.length && haversineMeters(out[out.length - 1], p) < 0.5) continue;
    out.push(p);
    while (out.length >= 3 && haversineMeters(out[out.length - 1], out[out.length - 3]) < SAME_M) out.splice(-2);
  }
  return out;
}

/** lower is better; Infinity is no use at all */
export function loopCost(line: LatLng[]): number {
  if (line.length < 4) return Infinity;
  const meters = alongMeters(line)[line.length - 1];
  const cues = turnCues(line);
  if (meters < 400 || meters > 2200 || cues.length < 3) return Infinity;
  const backs = cues.filter((c) => c.kind === "u-turn").length;
  const cramped = cues.filter((c) => c.nextM < 50).length;
  return backs * 5 + cramped * 2 + Math.max(0, cues.length - 6) + Math.abs(meters - 900) / 300;
}

/** the best loop from here, or null where the streets do not make one */
export async function findLoop(start: LatLng, ask: AskRoute): Promise<Loop | null> {
  const tries = RADII_M.flatMap((r) => Array.from({ length: SIDES }, (_, i) => circleStops(start, (i * 360) / SIDES, r)));
  const answers = await Promise.allSettled(tries.map(ask));
  if (answers.every((a) => a.status === "rejected")) throw new Error("The map did not answer. Check your signal and try again.");
  const good: { line: LatLng[]; cost: number }[] = [];
  for (const a of answers) {
    if (a.status !== "fulfilled") continue;
    const coords = (a.value as { routes?: { geometry?: { coordinates?: [number, number][] } }[] })?.routes?.[0]?.geometry?.coordinates;
    if (!Array.isArray(coords)) continue;
    const line = dropSideTrips(coords.map(([lng, lat]) => [lat, lng]));
    // a start inside a driveway or a beach path can leave the loop far from the runner
    if (!line.length || haversineMeters(line[0], start) > 120) continue;
    const cost = loopCost(line);
    if (cost < Infinity) good.push({ line, cost });
  }
  good.sort((a, b) => a.cost - b.cost);
  const named = await Promise.all(
    good.slice(0, NAMED).map(async (c) => {
      const streets = await streetNames(c.line, ask);
      const missing = turnCues(c.line).filter((_, k) => !streets[k]).length;
      return { ...c, streets, cost: c.cost + missing * 1.5 };
    }),
  );
  named.sort((a, b) => a.cost - b.cost);
  const best = named[0];
  return best ? { line: best.line, meters: alongMeters(best.line)[best.line.length - 1], streets: best.streets } : null;
}
