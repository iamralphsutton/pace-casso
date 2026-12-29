import type { LatLng } from "./turnCues";

/**
 * The cities pictures are drawn in (Dec 29). An upload needs the city's street
 * map on the drawing helper: scripts/geometry/cities/<id>.json, and the same id
 * in scripts/geometry/city.py. "nyc" was the only one until then, so a job or a
 * run without a city is in New York.
 */
export const CITIES = {
  nyc: { name: "New York City", short: "New York", tab: "NYC", center: [40.7128, -73.95] },
  chicago: { name: "Chicago", short: "Chicago", tab: "Chicago", center: [41.88, -87.65] },
  sf: { name: "San Francisco", short: "San Francisco", tab: "SF", center: [37.77, -122.44] },
  dc: { name: "Washington, DC", short: "Washington, DC", tab: "DC", center: [38.91, -77.02] },
} as const satisfies Record<string, { name: string; short: string; /** small, on a card's tab */ tab: string; center: LatLng }>;
export type CityId = keyof typeof CITIES;
export const CITY_IDS = Object.keys(CITIES) as CityId[];

export const cleanCity = (v: unknown): CityId | null => CITY_IDS.find((c) => c === v) ?? null;

/** the city a point is in or near (about 60 km), or null */
export function cityAt([lat, lng]: LatLng): CityId | null {
  return (
    CITY_IDS.find((id) => {
      const [a, b] = CITIES[id].center;
      return Math.hypot((lat - a) * 111, (lng - b) * 111 * Math.cos((a * Math.PI) / 180)) < 60;
    }) ?? null
  );
}

const ALSO: Record<string, CityId> = { "new york": "nyc", manhattan: "nyc", brooklyn: "nyc", queens: "nyc", bronx: "nyc", "the bronx": "nyc", "staten island": "nyc", washington: "dc", "san fran": "sf" };
/** one of our cities out of what someone typed as their home city, or null */
export function cityNamed(typed: string | undefined): CityId | null {
  const t = (typed ?? "").toLowerCase().replace(/\./g, "").replace(/[^a-z]+/g, " ").trim();
  const is = (s: string): CityId | null => CITY_IDS.find((id) => id === s || CITIES[id].name.toLowerCase().replace(",", "") === s) ?? (Object.hasOwn(ALSO, s) ? ALSO[s] : null);
  return is(t) ?? is(t.replace(/ (ny|new york|il|illinois|ca|california|dc|usa)$/, ""));
}
