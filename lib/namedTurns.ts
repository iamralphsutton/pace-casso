import { turnCues, type LatLng } from "./turnCues";
import type { ExportWalkingCue } from "./routeExport";

/** a street name this close to a turn, for a turn the same way, is that turn's */
const SAME_TURN_M = 25;

/**
 * The turns of a route, with a street name where the map service has one.
 *
 * The map service walks its own way between the route's points, so its list
 * is not the route's: a 12 km heart with 57 turns came back as 179 cues, most
 * of them "Continue on 5th Avenue", some for side trips nobody makes, and 10
 * real turns were missing (Ralph, Dec 27: "more than there are turns"). So the
 * line says where the turns are, and the service only names the street.
 */
export function namedTurns(line: LatLng[], fromMaps: ExportWalkingCue[]): ExportWalkingCue[] {
  const named = fromMaps.flatMap((c) => {
    // "(short out-and-back, then return to ...)" is one of those side trips
    const m = /^(?:turn|bear)(?: (?:slight|sharp))? (left|right) onto ([^(]+)$/i.exec(c.instruction.trim());
    return m ? [{ lat: c.lat, lng: c.lng, way: m[1].toLowerCase(), street: m[2].trim().replace(/\.$/, "") }] : [];
  });
  return turnCues(line).map((t) => {
    const kx = 111320 * Math.cos((t.lat * Math.PI) / 180);
    let best: { street: string; m: number } | null = null;
    for (const n of named) {
      if (!t.kind.endsWith(n.way)) continue;
      const m = Math.hypot((n.lat - t.lat) * 110540, (n.lng - t.lng) * kx);
      if (m <= SAME_TURN_M && (!best || m < best.m)) best = { street: n.street, m };
    }
    return { lat: t.lat, lng: t.lng, instruction: best ? `${t.text} onto ${best.street}` : t.text, street: best?.street ?? null };
  });
}
