import type { CuratedRun } from "./curatedManhattanRuns";
import { cityAt, type CityId } from "./cities";
import { KM_PER_MI } from "./distance";
import type { LatLng } from "./turnCues";

/** whose likes a Gallery route's are (lib/social.ts); here because the page itself needs it too */
export const GALLERY = "gallery";

/** Sorting and searching the Gallery (Ralph, Dec 28): most liked, shortest, newest, closest, and by length. */
export const SORTS = { liked: "Most liked", short: "Shortest", new: "Newest", near: "Closest to me" } as const;
export type Sort = keyof typeof SORTS;

/** miles: from (counted in), to (not counted in) */
export const LENGTHS = {
  any: { label: "Any length", from: 0, to: Infinity },
  under5: { label: "Under 5 mi", from: 0, to: 5 },
  mid: { label: "5 to 10 mi", from: 5, to: 10 },
  over10: { label: "10+ mi", from: 10, to: Infinity },
} as const;
export type Length = keyof typeof LENGTHS;

/** for whoever would rather not share where they are */
export const AREAS: { name: string; at: LatLng }[] = [
  { name: "Lower Manhattan", at: [40.7205, -73.9975] },
  { name: "Midtown", at: [40.7549, -73.984] },
  { name: "Upper West Side", at: [40.787, -73.9754] },
  { name: "Upper East Side", at: [40.7736, -73.9566] },
  { name: "Harlem", at: [40.8116, -73.9465] },
  { name: "Washington Heights", at: [40.8417, -73.9394] },
  { name: "Williamsburg", at: [40.7081, -73.9571] },
  { name: "Downtown Brooklyn", at: [40.6922, -73.9862] },
  { name: "Park Slope", at: [40.671, -73.9814] },
  { name: "Bushwick", at: [40.6944, -73.9213] },
  { name: "Flatbush", at: [40.6414, -73.9594] },
  { name: "Bay Ridge", at: [40.6262, -74.0299] },
  { name: "Astoria", at: [40.7644, -73.9235] },
  { name: "Jackson Heights", at: [40.7557, -73.8831] },
  { name: "Flushing", at: [40.7675, -73.8331] },
  { name: "South Bronx", at: [40.8163, -73.918] },
  { name: "Fordham, Bronx", at: [40.8615, -73.8905] },
  { name: "Staten Island", at: [40.6437, -74.0765] },
  { name: "Chicago", at: [41.8837, -87.6324] },
  { name: "San Francisco", at: [37.7793, -122.4193] },
  { name: "Washington, DC", at: [38.9047, -77.0365] },
];

export type Item = Pick<CuratedRun, "id" | "title" | "distanceKm" | "coords" | "added"> & { likes: number };

const meters = (a: LatLng, b: LatLng) => {
  const lat = ((a[0] + b[0]) / 2) * (Math.PI / 180);
  return Math.hypot((a[0] - b[0]) * 110_540, (a[1] - b[1]) * 111_320 * Math.cos(lat));
};
export const isLoop = (line: LatLng[]) => line.length > 2 && meters(line[0], line[line.length - 1]) < 150;

/** straight-line km to where you can start: anywhere on a loop, either end of the others */
export function kmAway(line: LatLng[], from: LatLng): number {
  const spots = isLoop(line) ? line : [line[0], line[line.length - 1]];
  return Math.min(...spots.map((p) => meters(p, from))) / 1000;
}

export function browse<T extends Item>(runs: T[], { sort, length, from, city = null }: { sort: Sort; length: Length; from: LatLng | null; city?: CityId | null }): (T & { away?: number })[] {
  const { from: lo, to } = LENGTHS[length];
  const found = runs
    .filter((r) => !city || cityAt(r.coords[0]) === city)
    .filter((r) => r.distanceKm / KM_PER_MI >= lo && r.distanceKm / KM_PER_MI < to)
    .map((r) => (from ? { ...r, away: kmAway(r.coords, from) } : { ...r }) as T & { away?: number });
  const short = (a: T, b: T) => a.distanceKm - b.distanceKm;
  const by = {
    // equal likes: the shorter one first, so a long run never opens the page by accident
    liked: (a: T, b: T) => b.likes - a.likes || short(a, b),
    short,
    new: (a: T, b: T) => (b.added ?? 0) - (a.added ?? 0) || short(a, b),
    near: (a: T & { away?: number }, b: T & { away?: number }) => (a.away ?? 0) - (b.away ?? 0) || short(a, b),
  }[sort === "near" && !from ? "liked" : sort];
  return found.sort(by);
}

/** further than this from every route, "closest" means nothing: they are not in one of our cities */
export const TOO_FAR_KM = 40;
