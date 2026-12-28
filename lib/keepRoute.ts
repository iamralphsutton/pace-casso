import { haversineMeters } from "./haversine";
import { cleanLine } from "./routeEdit";
import { lineLengthMeters, type LatLng } from "./tapRoute";

/**
 * "Save for later" on a route someone drew by hand (Ralph, Dec 28). It lives
 * only in the page, so it waits in this browser while they go to their
 * profile, or make one. Routes from an upload are on the server already and
 * go by their job id instead (#save=<job>-<index>).
 */
const KEY = "pacecasso:to-save";
export const SAVE_DRAWN = "/profile#save=drawn";

/** a drawn route as sent by the page: a real line, 300 m to 100 km, without jumps; else null */
export function cleanDrawn(v: unknown): LatLng[] | null {
  const line = cleanLine(v);
  if (!line) return null;
  const m = lineLengthMeters(line);
  if (m < 300 || m > 100_000) return null;
  for (let i = 1; i < line.length; i++) if (haversineMeters(line[i - 1], line[i]) > 2000) return null;
  return line;
}

export function keepDrawn(points: LatLng[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(points));
    return true;
  } catch {
    return false;
  }
}
export function keptDrawn(): LatLng[] | null {
  try {
    return cleanDrawn(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    return null;
  }
}
export function forgetDrawn(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage is off, so nothing was kept */
  }
}
