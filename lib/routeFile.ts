import { gpxWithCues, tcxCourse, type LatLng } from "./turnCues";
import type { StreetNames } from "./streetNames";

export type RouteFileKind = "gpx" | "tcx";

/** a title as part of a file name: "Match #3" -> "match-3" */
export const fileSlug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * The file of a route, with every turn marked. "tcx" is the same route as a
 * Garmin course, whose turn points a Garmin watch alerts on; its times are
 * made up from the runner's pace.
 */
export function routeFile(points: LatLng[], title: string, km: number, kind: RouteFileKind = "gpx", paceSecPerKm = 360, name = title, streets: StreetNames = []): File {
  return new File(
    [kind === "tcx" ? tcxCourse(points, name, paceSecPerKm, streets) : gpxWithCues(points, name, streets)],
    `pacecasso-${fileSlug(title) || "route"}-${km.toFixed(1)}km.${kind}`,
    { type: kind === "tcx" ? "application/vnd.garmin.tcx+xml" : "application/gpx+xml" },
  );
}
